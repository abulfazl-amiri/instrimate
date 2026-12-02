"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  deleteClass,
  enrollStudent,
  fetchClass,
  fetchStudents,
  unenrollStudent,
  updateClass,
} from "@/lib/roster-operations";
import { queryKeys } from "@/lib/query-keys";

export default function ClassDetailPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const detail = useQuery({
    queryKey: queryKeys.classDetail(token ?? "", params.id),
    queryFn: () => fetchClass(context!, params.id),
    enabled: Boolean(context),
  });
  const students = useQuery({
    queryKey: [...queryKeys.students(token ?? ""), "all"],
    queryFn: () => fetchStudents(context!, { page: 1, limit: 100, sort: "name" }),
    enabled: Boolean(context),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.classDetail(token ?? "", params.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classes(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.students(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
    ]);
  };

  const statusMutation = useMutation({
    mutationFn: (status: "ACTIVE" | "ARCHIVED") => {
      if (!context) throw new Error(t("sessionEnded"));
      return updateClass(context, params.id, { status });
    },
    onSuccess: invalidate,
  });
  const enrollmentMutation = useMutation({
    mutationFn: ({ studentId, enrolled }: { studentId: string; enrolled: boolean }) => {
      if (!context) throw new Error(t("sessionEnded"));
      return enrolled
        ? unenrollStudent(context, params.id, studentId)
        : enrollStudent(context, params.id, studentId);
    },
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteClass(context, params.id);
    },
    onSuccess: async () => {
      await invalidate();
      router.replace(`/${locale}/home/classes`);
    },
  });

  return (
    <RequireAuth>
      <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
        <Link href={`/${locale}/home/classes`} className="text-sm font-medium text-indigo-700">
          {t("backToClasses")}
        </Link>
        {detail.isLoading ? <p className="mt-6 text-sm text-[#64748b]">{t("loading")}</p> : null}
        {detail.isError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
            <p>{detail.error instanceof Error ? detail.error.message : t("loadError")}</p>
            <button type="button" onClick={() => detail.refetch()} className="mt-3 underline">{t("retry")}</button>
          </section>
        ) : null}
        {detail.data ? (
          <>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold">{detail.data.name}</h1>
                {detail.data.description ? <p className="mt-2 max-w-2xl text-sm text-[#64748b]">{detail.data.description}</p> : null}
                <span className="mt-3 inline-block rounded-full bg-[#f1f5f9] px-3 py-1 text-xs font-medium">
                  {detail.data.status === "ACTIVE" ? t("active") : t("archived")}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate(detail.data.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE")}
                  className="rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm"
                >
                  {detail.data.status === "ACTIVE" ? t("archive") : t("reactivate")}
                </button>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm(t("deleteClassConfirm"))) deleteMutation.mutate();
                  }}
                  className="rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]"
                >
                  {t("delete")}
                </button>
              </div>
            </div>

            <section className="mt-8">
              <h2 className="text-xl font-semibold">{t("enrolledStudents")}</h2>
              {students.isLoading ? <p className="mt-4 text-sm text-[#64748b]">{t("loading")}</p> : null}
              {students.isError ? <FormError message={students.error instanceof Error ? students.error.message : t("loadError")} /> : null}
              {students.data ? (
                <div className="mt-4 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
                  {students.data.items.length === 0 ? (
                    <p className="p-5 text-sm text-[#64748b]">{t("noStudentsAvailable")}</p>
                  ) : students.data.items.map((student) => {
                    const enrolled = detail.data.students.some(({ id }) => id === student.id);
                    return (
                      <article key={student.id} className="flex items-center justify-between gap-4 border-b border-[#e2e8f0] p-4 last:border-b-0">
                        <Link href={`/${locale}/home/students/${student.id}`} className="font-medium text-indigo-700">{student.name}</Link>
                        <button
                          type="button"
                          disabled={enrollmentMutation.isPending}
                          onClick={() => enrollmentMutation.mutate({ studentId: student.id, enrolled })}
                          className={enrolled ? "rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]" : "rounded-lg bg-indigo-700 px-3 py-2 text-sm text-white"}
                        >
                          {enrolled ? t("unenroll") : t("enroll")}
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </section>
            <FormError message={statusMutation.error instanceof Error ? statusMutation.error.message : null} />
            <FormError message={enrollmentMutation.error instanceof Error ? enrollmentMutation.error.message : null} />
            <FormError message={deleteMutation.error instanceof Error ? deleteMutation.error.message : null} />
          </>
        ) : null}
      </main>
    </RequireAuth>
  );
}
