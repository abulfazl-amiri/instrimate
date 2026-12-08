"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import {
  AddIcon,
  ArrowForwardIcon,
  CloseIcon,
  EditIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  createStudent,
  deleteStudent,
  enrollStudent,
  fetchClass,
  fetchClasses,
  fetchStudents,
  updateStudent,
  type StudentRecord,
} from "@/lib/roster-operations";

const LIMIT = 12;
const phonePattern = /^\+?\d{7,15}$/;

const AVATAR_TONES = [
  "bg-surface-container text-on-surface",
  "bg-primary-fixed text-on-primary-fixed",
  "bg-secondary-container/60 text-on-secondary-container",
] as const;

function getStudentInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function StudentsPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [initialClassId, setInitialClassId] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const classes = useQuery({
    queryKey: [...queryKeys.classes(token ?? ""), "filter"],
    queryFn: () => fetchClasses(context!, { page: 1, limit: 100, sort: "name" }),
    enabled: Boolean(context),
  });

  const students = useQuery({
    queryKey: queryKeys.students(token ?? "", page, debouncedSearch),
    queryFn: () =>
      fetchStudents(context!, {
        page,
        limit: LIMIT,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        sort: "name",
      }),
    enabled: Boolean(context) && selectedClassId === "all",
  });

  const classDetailFilter = useQuery({
    queryKey: queryKeys.classDetail(token ?? "", selectedClassId),
    queryFn: () => fetchClass(context!, selectedClassId),
    enabled: Boolean(context) && selectedClassId !== "all",
  });

  const filteredClassStudents = useMemo(() => {
    if (selectedClassId === "all" || !classDetailFilter.data) return [];
    const query = debouncedSearch.toLowerCase();
    return classDetailFilter.data.students.filter((student) =>
      query ? student.name.toLowerCase().includes(query) : true,
    );
  }, [classDetailFilter.data, debouncedSearch, selectedClassId]);

  const visibleStudents =
    selectedClassId === "all"
      ? (students.data?.items ?? [])
      : filteredClassStudents.slice((page - 1) * LIMIT, page * LIMIT);

  const totalCount =
    selectedClassId === "all"
      ? (students.data?.totalCount ?? 0)
      : filteredClassStudents.length;

  const isLoading =
    selectedClassId === "all" ? students.isLoading : classDetailFilter.isLoading;
  const activeError =
    selectedClassId === "all"
      ? students.isError
        ? students.error
        : null
      : classDetailFilter.isError
        ? classDetailFilter.error
        : null;

  const refreshRoster = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.students(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classes(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
      ...(selectedClassId !== "all"
        ? [
            queryClient.invalidateQueries({
              queryKey: queryKeys.classDetail(token ?? "", selectedClassId),
            }),
          ]
        : []),
    ]);
  };

  const save = useMutation({
    mutationFn: async () => {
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
      const input = {
        name: name.trim(),
        phone: phone.trim() || null,
        guardianName: guardianName.trim() || null,
        guardianPhone: guardianPhone.trim() || null,
      };
      if (editing) {
        return updateStudent(context, editing.id, input);
      }
      const created = await createStudent(context, input);
      if (initialClassId) {
        await enrollStudent(context, initialClassId, created.id);
      }
      return created;
    },
    onSuccess: async () => {
      setCreating(false);
      setEditing(null);
      setFormError("");
      await refreshRoster();
    },
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteStudent(context, id);
    },
    onSuccess: refreshRoster,
  });

  function openCreate() {
    setEditing(null);
    setName("");
    setPhone("");
    setGuardianName("");
    setGuardianPhone("");
    setInitialClassId(selectedClassId !== "all" ? selectedClassId : "");
    setFormError("");
    setCreating(true);
  }

  function openEdit(record: StudentRecord) {
    setCreating(false);
    setEditing(record);
    setName(record.name);
    setPhone(record.phone ?? "");
    setGuardianName(record.guardianName ?? "");
    setGuardianPhone(record.guardianPhone ?? "");
    setInitialClassId("");
    setFormError("");
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
    setFormError("");
  }

  const selectedClassName =
    selectedClassId !== "all"
      ? classes.data?.items.find((c) => c.id === selectedClassId)?.name ?? null
      : null;

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="mx-auto max-w-[1440px] space-y-8 px-6 py-8 sm:px-10 lg:py-10">
          {/* Calm Minimal Header */}
          <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1">
              <h1 className="font-headline text-3xl font-semibold tracking-tight text-on-surface">
                {t("studentsTitle")}
              </h1>
              <p className="font-body text-sm text-on-surface-variant tabular-nums">
                {t("studentsSubtitle", { count: totalCount })}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-container px-5 text-sm font-medium text-on-primary transition-all duration-150 hover:bg-on-primary-fixed-variant"
            >
              <AddIcon className="h-4 w-4" />
              <span>{t("addStudent")}</span>
            </button>
          </header>

          {/* Search & Class Filter Bar */}
          <section className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
            <div className="relative max-w-md flex-1">
              <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("searchStudentPlaceholder")}
                className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest ps-10 pe-4 text-sm text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
              />
            </div>

            <div className="flex items-center gap-3">
              <select
                aria-label={t("allClassesFilter")}
                value={selectedClassId}
                onChange={(event) => {
                  setPage(1);
                  setSelectedClassId(event.target.value);
                }}
                className="h-10 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
              >
                <option value="all">{t("allClassesFilter")}</option>
                {(classes.data?.items ?? []).map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {activeError ? (
            <section
              role="alert"
              className="rounded-xl border border-error/25 bg-error-container/50 p-5"
            >
              <FormError
                message={
                  activeError instanceof Error ? activeError.message : t("loadError")
                }
              />
              <button
                type="button"
                onClick={() =>
                  selectedClassId === "all"
                    ? students.refetch()
                    : classDetailFilter.refetch()
                }
                className="mt-3 text-sm font-medium underline"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {/* Spacious, Uncluttered Students Table */}
          <section className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-[0_1px_3px_0_rgba(15,23,42,0.03),0_1px_2px_-1px_rgba(15,23,42,0.02)]">
            {isLoading ? (
              <div className="p-8 text-sm text-on-surface-variant">{t("loading")}</div>
            ) : visibleStudents.length === 0 ? (
              <div className="space-y-2 px-6 py-16 text-center">
                <SearchIcon className="mx-auto h-7 w-7 text-outline" />
                <p className="font-headline text-base font-semibold text-on-surface">
                  {t("noMatchingStudents")}
                </p>
                <p className="text-sm text-on-surface-variant">
                  {t("noMatchingStudentsHint")}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-start">
                  <thead>
                    <tr className="border-b border-outline-variant/70 bg-surface-container-low/40">
                      <th
                        scope="col"
                        className="py-3.5 ps-6 pe-4 text-start font-label text-xs font-semibold tracking-wide text-on-surface-variant"
                      >
                        {t("studentColumn")}
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3.5 text-start font-label text-xs font-semibold tracking-wide text-on-surface-variant"
                      >
                        {t("enrolledClassesColumn")}
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3.5 text-start font-label text-xs font-semibold tracking-wide text-on-surface-variant"
                      >
                        {t("contactColumn")}
                      </th>
                      <th
                        scope="col"
                        className="ps-4 pe-6 py-3.5 text-end font-label text-xs font-semibold tracking-wide text-on-surface-variant"
                      >
                        {t("actionsColumn")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50 text-sm">
                    {visibleStudents.map((record, index) => {
                      const tone = AVATAR_TONES[index % AVATAR_TONES.length];
                      const enrolledClasses = record.classes ?? [];

                      return (
                        <tr
                          key={record.id}
                          className="transition-colors duration-150 hover:bg-surface-container-low/50"
                        >
                          <td className="py-4 ps-6 pe-4">
                            <div className="flex items-center gap-3.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-headline text-xs font-semibold ${tone}`}
                              >
                                {getStudentInitials(record.name)}
                              </div>
                              <div className="min-w-0">
                                <Link
                                  href={`/${locale}/home/students/${record.id}`}
                                  className="font-medium text-on-surface hover:text-secondary"
                                >
                                  {record.name}
                                </Link>
                                {record.guardianName ? (
                                  <p className="truncate text-xs text-outline">
                                    {t("guardian")}: {record.guardianName}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            {enrolledClasses.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {enrolledClasses.map((cls) => (
                                  <Link
                                    key={cls.id}
                                    href={`/${locale}/home/classes/${cls.id}`}
                                    className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-xs font-medium text-on-surface-variant hover:text-secondary"
                                  >
                                    {cls.name}
                                  </Link>
                                ))}
                              </div>
                            ) : selectedClassName ? (
                              <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-xs font-medium text-on-surface-variant">
                                {selectedClassName}
                              </span>
                            ) : (
                              <span className="text-xs text-outline">
                                {t("notEnrolledYet")}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-4 text-xs text-on-surface-variant">
                            {record.phone ? (
                              <span dir="ltr" className="block tabular-nums">
                                {record.phone}
                              </span>
                            ) : null}
                            {record.guardianPhone ? (
                              <span dir="ltr" className="mt-0.5 block text-outline tabular-nums">
                                {record.guardianPhone}
                              </span>
                            ) : null}
                            {!record.phone && !record.guardianPhone ? "—" : null}
                          </td>

                          <td className="py-4 ps-4 pe-6 text-end">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Link
                                href={`/${locale}/home/students/${record.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-on-surface-variant transition-colors hover:border-outline-variant/60 hover:bg-surface-container-low hover:text-on-surface"
                              >
                                <span>{t("view")}</span>
                                <ArrowForwardIcon className="h-3.5 w-3.5 rtl:rotate-180" />
                              </Link>
                              <button
                                type="button"
                                title={t("edit")}
                                aria-label={`${t("edit")} ${record.name}`}
                                onClick={() => openEdit(record)}
                                className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                              >
                                <EditIcon className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title={t("delete")}
                                aria-label={`${t("delete")} ${record.name}`}
                                onClick={() => {
                                  if (window.confirm(t("deleteStudentConfirm"))) {
                                    remove.mutate(record.id);
                                  }
                                }}
                                className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-error-container/50 hover:text-error"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Table Footer */}
            <div className="flex items-center justify-between border-t border-outline-variant/60 bg-surface-container-low/30 px-6 py-3.5 text-xs text-on-surface-variant tabular-nums">
              <span>
                {t("showingStudentsCount", {
                  shown: visibleStudents.length,
                  total: totalCount,
                })}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                  className="rounded border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-50"
                >
                  {t("previous")}
                </button>
                <button
                  type="button"
                  disabled={page * LIMIT >= totalCount}
                  onClick={() => setPage((value) => value + 1)}
                  className="rounded border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-50"
                >
                  {t("next")}
                </button>
              </div>
            </div>
          </section>

          <FormError message={remove.error instanceof Error ? remove.error.message : null} />
        </div>

        {/* Tier 3 Add / Edit Student Modal */}
        {creating || editing ? (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/20 p-4 backdrop-blur-sm"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeForm();
            }}
          >
            <div className="w-full max-w-md space-y-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {editing ? t("editStudent") : t("addStudent")}
                </h2>
                <button
                  type="button"
                  onClick={closeForm}
                  aria-label={t("cancel")}
                  className="rounded-lg p-1 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>

              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setFormError("");
                  save.mutate();
                }}
              >
                <FormError message={formError} />
                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("fullName")}</span>
                  <input
                    value={name}
                    maxLength={101}
                    required
                    placeholder={t("fullNamePlaceholder")}
                    onChange={(event) => setName(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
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

                {creating && (classes.data?.items.length ?? 0) > 0 ? (
                  <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                    <span>{t("enrolledClassesColumn")}</span>
                    <select
                      value={initialClassId}
                      onChange={(event) => setInitialClassId(event.target.value)}
                      className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                    >
                      <option value="">{t("notEnrolledYet")}</option>
                      {(classes.data?.items ?? [])
                        .filter((c) => c.status === "ACTIVE")
                        .map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name}
                          </option>
                        ))}
                    </select>
                  </label>
                ) : null}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="h-10 rounded-lg border border-outline-variant px-4 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={save.isPending}
                    className="h-10 rounded-lg bg-secondary px-5 text-sm font-medium text-on-secondary transition-colors hover:bg-on-secondary-fixed-variant disabled:opacity-60"
                  >
                    {save.isPending
                      ? t("saving")
                      : editing
                        ? t("save")
                        : t("saveStudent")}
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
