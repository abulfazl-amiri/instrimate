"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  createClass,
  deleteClass,
  fetchClasses,
  updateClass,
  type ClassRecord,
} from "@/lib/roster-operations";
import { queryKeys } from "@/lib/query-keys";

const LIMIT = 10;

export default function ClassesPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"" | "ACTIVE" | "ARCHIVED">("");
  const [editing, setEditing] = useState<ClassRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const classes = useQuery({
    queryKey: queryKeys.classes(token ?? "", page, status),
    queryFn: () =>
      fetchClasses(context!, {
        page,
        limit: LIMIT,
        ...(status ? { status } : {}),
        sort: "name",
      }),
    enabled: Boolean(context),
  });

  const refreshRoster = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.classes(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
    ]);
  };

  const save = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      if (!name.trim()) throw new Error(t("nameRequired"));
      if (name.trim().length > 100) throw new Error(t("nameTooLong"));
      if (description.trim().length > 500) throw new Error(t("descriptionTooLong"));
      const input = {
        name: name.trim(),
        description: description.trim() || null,
      };
      return editing
        ? updateClass(context, editing.id, input)
        : createClass(context, input);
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
      return deleteClass(context, id);
    },
    onSuccess: refreshRoster,
  });

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setFormError("");
    setCreating(true);
  }

  function openEdit(record: ClassRecord) {
    setCreating(false);
    setEditing(record);
    setName(record.name);
    setDescription(record.description ?? "");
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
            <Link href={`/${locale}/home`} className="text-sm font-medium text-indigo-700">
              {t("backToWorkspace")}
            </Link>
            <h1 className="mt-2 text-3xl font-semibold">{t("classesTitle")}</h1>
          </div>
          <button type="button" onClick={openCreate} className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white">
            {t("createClass")}
          </button>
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
            <h2 className="text-lg font-semibold">{editing ? t("editClass") : t("createClass")}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                {t("name")}
                <input value={name} maxLength={101} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2" />
              </label>
              <label className="text-sm font-medium">
                {t("description")}
                <textarea value={description} maxLength={501} onChange={(event) => setDescription(event.target.value)} className="mt-1 block min-h-20 w-full rounded-lg border border-[#cbd5e1] px-3 py-2" />
              </label>
            </div>
            <FormError message={formError} />
            <div className="mt-4 flex gap-2">
              <button type="submit" disabled={save.isPending} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                {save.isPending ? t("saving") : t("save")}
              </button>
              <button type="button" onClick={closeForm} className="rounded-lg border border-[#cbd5e1] px-4 py-2 text-sm font-medium">
                {t("cancel")}
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-6 flex items-center gap-3">
          <label className="text-sm font-medium">
            {t("status")}
            <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value as "" | "ACTIVE" | "ARCHIVED"); }} className="ms-2 rounded-lg border border-[#cbd5e1] px-3 py-2">
              <option value="">{t("allStatuses")}</option>
              <option value="ACTIVE">{t("active")}</option>
              <option value="ARCHIVED">{t("archived")}</option>
            </select>
          </label>
        </div>

        {classes.isLoading ? <p className="mt-6 text-sm text-[#64748b]">{t("loading")}</p> : null}
        {classes.isError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
            <FormError message={classes.error instanceof Error ? classes.error.message : t("loadError")} />
            <button type="button" onClick={() => classes.refetch()} className="mt-3 text-sm font-medium underline">{t("retry")}</button>
          </section>
        ) : null}

        {classes.data ? (
          <>
            {classes.data.items.length === 0 ? (
              <div className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-6">
                <p className="font-medium">{t("noClasses")}</p>
                <p className="mt-1 text-sm text-[#64748b]">{t("noClassesDescription")}</p>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
                {classes.data.items.map((record) => (
                  <article key={record.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e2e8f0] p-5 last:border-b-0">
                    <div>
                      <Link href={`/${locale}/home/classes/${record.id}`} className="font-semibold text-indigo-700">{record.name}</Link>
                      {record.description ? <p className="mt-1 max-w-xl text-sm text-[#64748b]">{record.description}</p> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#f1f5f9] px-2.5 py-1 text-xs font-medium">{record.status === "ACTIVE" ? t("active") : t("archived")}</span>
                      <button type="button" onClick={() => openEdit(record)} className="rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm">{t("edit")}</button>
                      <button type="button" onClick={() => {
                        if (window.confirm(t("deleteClassConfirm"))) remove.mutate(record.id);
                      }} className="rounded-lg border border-[#fecdd3] px-3 py-2 text-sm text-[#be123c]">{t("delete")}</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="mt-5 flex items-center justify-between text-sm">
              <span>{t("totalCount", { count: classes.data.totalCount })}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t("previous")}</button>
                <button type="button" disabled={page * LIMIT >= classes.data.totalCount} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t("next")}</button>
              </div>
            </div>
          </>
        ) : null}
        <FormError message={remove.error instanceof Error ? remove.error.message : null} />
      </main>
    </RequireAuth>
  );
}
