"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { ArrowBackIcon, CloseIcon, EditIcon } from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  deleteStudent,
  enrollStudent,
  fetchClasses,
  fetchStudent,
  unenrollStudent,
  updateStudent,
} from "@/lib/roster-operations";

const phonePattern = /^\+?\d{7,15}$/;

export default function StudentDetailPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [formError, setFormError] = useState("");

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const detail = useQuery({
    queryKey: queryKeys.studentDetail(token ?? "", params.id),
    queryFn: () => fetchStudent(context!, params.id),
    enabled: Boolean(context),
  });
  const classes = useQuery({
    queryKey: [...queryKeys.classes(token ?? ""), "all"],
    queryFn: () => fetchClasses(context!, { page: 1, limit: 100, sort: "name" }),
    enabled: Boolean(context),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.studentDetail(token ?? "", params.id),
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.students(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classes(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
    ]);
  };

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      if (!name.trim()) throw new Error(t("nameRequired"));
      if (name.trim().length > 100) throw new Error(t("nameTooLong"));
      if (guardianName.trim() && guardianName.trim().length > 100) {
        throw new Error(t("guardianNameTooLong"));
      }
      if (phone.trim() && !phonePattern.test(phone.trim())) {
        throw new Error(t("invalidPhone"));
      }
      if (guardianPhone.trim() && !phonePattern.test(guardianPhone.trim())) {
        throw new Error(t("invalidGuardianPhone"));
      }
      return updateStudent(context, params.id, {
        name: name.trim(),
        phone: phone.trim() || null,
        guardianName: guardianName.trim() || null,
        guardianPhone: guardianPhone.trim() || null,
      });
    },
    onSuccess: async () => {
      setEditing(false);
      setFormError("");
      await invalidate();
    },
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const enrollmentMutation = useMutation({
    mutationFn: ({ classId, enrolled }: { classId: string; enrolled: boolean }) => {
      if (!context) throw new Error(t("sessionEnded"));
      return enrolled
        ? unenrollStudent(context, classId, params.id)
        : enrollStudent(context, classId, params.id);
    },
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteStudent(context, params.id);
    },
    onSuccess: async () => {
      await invalidate();
      router.replace(`/${locale}/home/students`);
    },
  });

  function openEditModal() {
    if (!detail.data) return;
    setName(detail.data.name);
    setPhone(detail.data.phone ?? "");
    setGuardianName(detail.data.guardianName ?? "");
    setGuardianPhone(detail.data.guardianPhone ?? "");
    setFormError("");
    setEditing(true);
  }

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="mx-auto max-w-5xl px-6 py-8 sm:px-10 lg:py-10">
          <Link
            href={`/${locale}/home/students`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-on-secondary-fixed-variant"
          >
            <ArrowBackIcon className="h-4 w-4 rtl:rotate-180" />
            <span>{t("backToStudents")}</span>
          </Link>

          {detail.isLoading ? (
            <p className="mt-6 text-sm text-on-surface-variant">{t("loading")}</p>
          ) : null}

          {detail.isError ? (
            <section
              role="alert"
              className="mt-6 rounded-xl border border-error/25 bg-error-container/50 p-5"
            >
              <p className="text-sm text-on-error-container">
                {detail.error instanceof Error ? detail.error.message : t("loadError")}
              </p>
              <button
                type="button"
                onClick={() => detail.refetch()}
                className="mt-3 text-sm font-medium underline"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {detail.data ? (
            <>
              <header className="mt-4 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-outline-variant/80 bg-surface-container-lowest p-6 shadow-xs">
                <div>
                  <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                    {detail.data.name}
                  </h1>
                  <div className="mt-3 space-y-1 text-sm text-on-surface-variant">
                    {detail.data.phone ? (
                      <p dir="ltr" className="tabular-nums">
                        {detail.data.phone}
                      </p>
                    ) : null}
                    {detail.data.guardianName ? (
                      <p>
                        {t("guardian")}: {detail.data.guardianName}
                      </p>
                    ) : null}
                    {detail.data.guardianPhone ? (
                      <p dir="ltr" className="tabular-nums">
                        {detail.data.guardianPhone}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-low"
                  >
                    <EditIcon className="h-4 w-4" />
                    <span>{t("edit")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => {
                      if (window.confirm(t("deleteStudentConfirm"))) {
                        deleteMutation.mutate();
                      }
                    }}
                    className="rounded-lg border border-error/30 bg-surface-container-lowest px-3.5 py-2 text-sm font-medium text-error hover:bg-error-container/40"
                  >
                    {t("delete")}
                  </button>
                </div>
              </header>

              <section className="mt-8">
                <h2 className="font-headline text-xl font-semibold text-on-surface">
                  {t("enrolledClasses")}
                </h2>
                {classes.isLoading ? (
                  <p className="mt-4 text-sm text-on-surface-variant">{t("loading")}</p>
                ) : null}
                {classes.isError ? (
                  <FormError
                    message={
                      classes.error instanceof Error ? classes.error.message : t("loadError")
                    }
                  />
                ) : null}
                {classes.data ? (
                  <div className="mt-4 divide-y divide-outline-variant/50 overflow-hidden rounded-xl border border-outline-variant/80 bg-surface-container-lowest">
                    {classes.data.items.length === 0 ? (
                      <p className="p-5 text-sm text-on-surface-variant">
                        {t("noClassesAvailable")}
                      </p>
                    ) : (
                      classes.data.items.map((classRecord) => {
                        const enrolled = detail.data.classes.some(
                          ({ id }) => id === classRecord.id,
                        );
                        return (
                          <article
                            key={classRecord.id}
                            className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-surface-container-low/40"
                          >
                            <Link
                              href={`/${locale}/home/classes/${classRecord.id}`}
                              className="font-medium text-on-surface hover:text-secondary"
                            >
                              {classRecord.name}
                            </Link>
                            <button
                              type="button"
                              disabled={enrollmentMutation.isPending}
                              onClick={() =>
                                enrollmentMutation.mutate({
                                  classId: classRecord.id,
                                  enrolled,
                                })
                              }
                              className={
                                enrolled
                                  ? "rounded-lg border border-error/30 px-3 py-1.5 text-xs font-medium text-error hover:bg-error-container/40"
                                  : "rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-on-secondary hover:bg-on-secondary-fixed-variant"
                              }
                            >
                              {enrolled ? t("unenroll") : t("enroll")}
                            </button>
                          </article>
                        );
                      })
                    )}
                  </div>
                ) : null}
              </section>

              <FormError
                message={
                  enrollmentMutation.error instanceof Error
                    ? enrollmentMutation.error.message
                    : null
                }
              />
              <FormError
                message={
                  deleteMutation.error instanceof Error
                    ? deleteMutation.error.message
                    : null
                }
              />
            </>
          ) : null}
        </div>

        {/* Tier 3 Edit Student Modal */}
        {editing ? (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/20 p-4 backdrop-blur-sm"
            onClick={(event) => {
              if (event.target === event.currentTarget) setEditing(false);
            }}
          >
            <div className="w-full max-w-md space-y-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {t("editStudent")}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label={t("cancel")}
                  className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setFormError("");
                  updateMutation.mutate();
                }}
              >
                <FormError message={formError} />
                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("fullName")}</span>
                  <input
                    value={name}
                    maxLength={101}
                    required
                    onChange={(event) => setName(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>
                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("phone")}</span>
                  <input
                    value={phone}
                    dir="ltr"
                    onChange={(event) => setPhone(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                    <span>{t("guardianName")}</span>
                    <input
                      value={guardianName}
                      maxLength={101}
                      onChange={(event) => setGuardianName(event.target.value)}
                      className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                    />
                  </label>
                  <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                    <span>{t("guardianPhone")}</span>
                    <input
                      value={guardianPhone}
                      dir="ltr"
                      onChange={(event) => setGuardianPhone(event.target.value)}
                      className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                    />
                  </label>
                </div>
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="h-10 rounded-lg border border-outline-variant px-4 text-sm font-medium text-on-surface-variant hover:bg-surface-container-low"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={updateMutation.isPending}
                    className="h-10 rounded-lg bg-secondary px-5 text-sm font-medium text-on-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-60"
                  >
                    {updateMutation.isPending ? t("saving") : t("save")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </WorkspaceShell>
    </RequireAuth>
  );
}
