"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  createStudent,
  deleteStudent,
  fetchStudents,
  updateStudent,
  type StudentRecord,
} from "@/lib/roster-operations";
import { queryKeys } from "@/lib/query-keys";

const LIMIT = 10;
const phonePattern = /^\+?\d{7,15}$/;

export default function StudentsPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const students = useQuery({
    queryKey: queryKeys.students(token ?? "", page, debouncedSearch),
    queryFn: () =>
      fetchStudents(context!, {
        page,
        limit: LIMIT,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        sort: "name",
      }),
    enabled: Boolean(context),
  });

  const refreshRoster = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.students(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
    ]);
  };

  const save = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      if (!name.trim()) throw new Error(t("nameRequired"));
      if (name.trim().length > 100) throw new Error(t("nameTooLong"));
      if (guardianName.trim() && guardianName.trim().length > 100) throw new Error(t("guardianNameTooLong"));
      if (phone.trim() && !phonePattern.test(phone.trim())) throw new Error(t("invalidPhone"));
      if (guardianPhone.trim() && !phonePattern.test(guardianPhone.trim())) throw new Error(t("invalidGuardianPhone"));
      const input = {
        name: name.trim(),
        phone: phone.trim() || null,
        guardianName: guardianName.trim() || null,
        guardianPhone: guardianPhone.trim() || null,
      };
      return editing
        ? updateStudent(context, editing.id, input)
        : createStudent(context, input);
    },
    onSuccess: async () => {
      setCreating(false);
      setEditing(null);
      setFormError("");
      await refreshRoster();
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : t("unexpectedError")),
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
    setFormError("");
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
    setFormError("");
  }

  return (
    <RequireAuth>
      <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href={`/${locale}/home`} className="text-sm font-medium text-indigo-700">{t("backToWorkspace")}</Link>
            <h1 className="mt-2 text-3xl font-semibold">{t("studentsTitle")}</h1>
          </div>
          <button type="button" onClick={openCreate} className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white">{t("createStudent")}</button>
        </div>

        {creating || editing ? (
          <form
            className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-5"
            onSubmit={(event) => {
              event.preventDefault();
              setFormError("");
              save.mutate();
            }}
          >
            <h2 className="text-lg font-semibold">{editing ? t("editStudent") : t("createStudent")}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">{t("name")}<input value={name} maxLength={101} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2" /></label>
              <label className="text-sm font-medium">{t("phone")}<input value={phone} dir="ltr" onChange={(event) => setPhone(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2" /></label>
              <label className="text-sm font-medium">{t("guardianName")}<input value={guardianName} maxLength={101} onChange={(event) => setGuardianName(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2" /></label>
              <label className="text-sm font-medium">{t("guardianPhone")}<input value={guardianPhone} dir="ltr" onChange={(event) => setGuardianPhone(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2" /></label>
            </div>
            <FormError message={formError} />
            <div className="mt-4 flex gap-2">
              <button type="submit" disabled={save.isPending} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{save.isPending ? t("saving") : t("save")}</button>
              <button type="button" onClick={closeForm} className="rounded-lg border border-[#cbd5e1] px-4 py-2 text-sm font-medium">{t("cancel")}</button>
            </div>
          </form>
        ) : null}

        <label className="mt-6 block max-w-md text-sm font-medium">
          {t("search")}
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("searchPlaceholder")} className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2" />
        </label>

        {students.isLoading ? <p className="mt-6 text-sm text-[#64748b]">{t("loading")}</p> : null}
        {students.isError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
            <FormError message={students.error instanceof Error ? students.error.message : t("loadError")} />
            <button type="button" onClick={() => students.refetch()} className="mt-3 text-sm font-medium underline">{t("retry")}</button>
          </section>
        ) : null}

        {students.data ? (
          <>
            {students.data.items.length === 0 ? (
              <div className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-6">
                <p className="font-medium">{t("noStudents")}</p>
                <p className="mt-1 text-sm text-[#64748b]">{t("noStudentsDescription")}</p>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
                {students.data.items.map((record) => (
                  <article key={record.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e2e8f0] p-5 last:border-b-0">
                    <div>
                      <Link href={`/${locale}/home/students/${record.id}`} className="font-semibold text-indigo-700">{record.name}</Link>
                      {record.phone ? <p dir="ltr" className="mt-1 text-sm text-[#64748b]">{record.phone}</p> : null}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(record)} className="rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm">{t("edit")}</button>
                      <button type="button" onClick={() => {
                        if (window.confirm(t("deleteStudentConfirm"))) remove.mutate(record.id);
                      }} className="rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]">{t("delete")}</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="mt-5 flex items-center justify-between text-sm">
              <span>{t("totalCount", { count: students.data.totalCount })}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t("previous")}</button>
                <button type="button" disabled={page * LIMIT >= students.data.totalCount} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t("next")}</button>
              </div>
            </div>
          </>
        ) : null}
        <FormError message={remove.error instanceof Error ? remove.error.message : null} />
      </main>
    </RequireAuth>
  );
}
