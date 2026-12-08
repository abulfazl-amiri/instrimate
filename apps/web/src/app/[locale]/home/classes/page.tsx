"use client";

import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import {
  AddIcon,
  CloseIcon,
  DescriptionIcon,
  GroupIcon,
  MoreHorizIcon,
  ScheduleIcon,
} from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  createClass,
  deleteClass,
  fetchClasses,
  fetchClassSessions,
  updateClass,
  type ClassRecord,
} from "@/lib/roster-operations";

const LIMIT = 10;

function formatShortSessionTime(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function ClassesPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"" | "ACTIVE" | "ARCHIVED">("");
  const [editing, setEditing] = useState<ClassRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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

  const visibleItems = classes.data?.items ?? [];
  const upcomingSessionQueries = useQueries({
    queries: visibleItems.map((record) => ({
      queryKey: ["class-next-session", token ?? "", record.id],
      queryFn: async () => {
        const nowIso = new Date().toISOString();
        const result = await fetchClassSessions(context!, record.id, {
          page: 1,
          limit: 5,
          from: nowIso,
        });
        return (
          result.items.find((session) => session.status !== "CANCELLED") ?? null
        );
      },
      enabled: Boolean(context),
    })),
  });

  const refreshRoster = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.classes(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: ["class-next-session"] }),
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
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const toggleStatus = useMutation({
    mutationFn: (record: ClassRecord) => {
      if (!context) throw new Error(t("sessionEnded"));
      return updateClass(context, record.id, {
        status: record.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE",
      });
    },
    onSuccess: async () => {
      setOpenMenuId(null);
      await refreshRoster();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteClass(context, id);
    },
    onSuccess: async () => {
      setOpenMenuId(null);
      await refreshRoster();
    },
  });

  function openCreate() {
    setOpenMenuId(null);
    setEditing(null);
    setName("");
    setDescription("");
    setFormError("");
    setCreating(true);
  }

  function openEdit(record: ClassRecord) {
    setOpenMenuId(null);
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
      <WorkspaceShell>
        <div className="mx-auto max-w-[1200px] px-6 py-8 sm:px-10 lg:py-10">
          {/* Page Header */}
          <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                {t("classesTitle")}
              </h1>
              <p className="mt-1 text-sm text-on-surface-variant">{t("classesSubtitle")}</p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-container px-5 py-2.5 text-sm font-medium text-on-primary shadow-sm transition-all duration-150 hover:bg-on-primary-fixed-variant"
            >
              <AddIcon className="h-4 w-4" />
              <span>{t("newClass")}</span>
            </button>
          </header>

          {/* Filter Pills */}
          <div
            role="tablist"
            aria-label={t("status")}
            className="mb-8 flex flex-wrap items-center gap-2"
          >
            {(
              [
                { value: "", label: t("allClasses") },
                { value: "ACTIVE", label: t("active") },
                { value: "ARCHIVED", label: t("archived") },
              ] as const
            ).map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setPage(1);
                    setStatus(tab.value);
                  }}
                  className={
                    active
                      ? "rounded-full bg-primary-container px-4 py-1.5 text-sm font-medium text-on-primary transition-colors"
                      : "rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-1.5 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {classes.isLoading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-56 animate-pulse rounded-xl border border-outline-variant/60 bg-surface-container-lowest"
                />
              ))}
            </div>
          ) : null}

          {classes.isError ? (
            <section
              role="alert"
              className="rounded-xl border border-error/25 bg-error-container/50 p-6"
            >
              <FormError
                message={
                  classes.error instanceof Error ? classes.error.message : t("loadError")
                }
              />
              <button
                type="button"
                onClick={() => classes.refetch()}
                className="mt-3 text-sm font-medium underline"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {classes.data ? (
            <>
              {classes.data.items.length === 0 ? (
                <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-10 text-center">
                  <p className="font-headline text-base font-semibold text-on-surface">
                    {t("noClasses")}
                  </p>
                  <p className="mt-1 text-sm text-on-surface-variant">
                    {t("noClassesDescription")}
                  </p>
                  <button
                    type="button"
                    onClick={openCreate}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-on-secondary hover:bg-on-secondary-fixed-variant"
                  >
                    <AddIcon className="h-4 w-4" />
                    <span>{t("newClass")}</span>
                  </button>
                </div>
              ) : (
                <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {classes.data.items.map((record, index) => {
                    const nextSession = upcomingSessionQueries[index]?.data ?? null;
                    const studentCount = record.students?.length ?? 0;
                    const menuOpen = openMenuId === record.id;

                    return (
                      <article
                        key={record.id}
                        className="relative flex flex-col justify-between rounded-xl border border-outline-variant/80 bg-surface-container-lowest p-6 shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] transition-colors duration-200 hover:border-outline"
                      >
                        <div>
                          <div className="mb-4 flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <span
                                className={
                                  record.status === "ACTIVE"
                                    ? "mb-2.5 inline-flex items-center rounded-full bg-secondary-container/60 px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container"
                                    : "mb-2.5 inline-flex items-center rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant"
                                }
                              >
                                {record.status === "ACTIVE" ? t("active") : t("archived")}
                              </span>
                              <h2 className="truncate font-headline text-lg font-semibold tracking-tight text-on-surface">
                                <Link
                                  href={`/${locale}/home/classes/${record.id}`}
                                  className="hover:text-secondary"
                                >
                                  {record.name}
                                </Link>
                              </h2>
                            </div>

                            <div className="relative">
                              <button
                                type="button"
                                aria-label={t("classOptions")}
                                aria-expanded={menuOpen}
                                onClick={() =>
                                  setOpenMenuId(menuOpen ? null : record.id)
                                }
                                className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                              >
                                <MoreHorizIcon className="h-5 w-5" />
                              </button>

                              {menuOpen ? (
                                <div className="absolute end-0 z-20 mt-1 w-44 rounded-lg border border-outline-variant bg-surface-container-lowest py-1 shadow-lg">
                                  <button
                                    type="button"
                                    onClick={() => openEdit(record)}
                                    className="block w-full px-3.5 py-2 text-start text-xs font-medium text-on-surface hover:bg-surface-container-low"
                                  >
                                    {t("edit")}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={toggleStatus.isPending}
                                    onClick={() => toggleStatus.mutate(record)}
                                    className="block w-full px-3.5 py-2 text-start text-xs font-medium text-on-surface hover:bg-surface-container-low"
                                  >
                                    {record.status === "ACTIVE"
                                      ? t("archive")
                                      : t("reactivate")}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={remove.isPending}
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      if (window.confirm(t("deleteClassConfirm"))) {
                                        remove.mutate(record.id);
                                      }
                                    }}
                                    className="block w-full px-3.5 py-2 text-start text-xs font-medium text-error hover:bg-error-container/40"
                                  >
                                    {t("delete")}
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>

                          <div className="space-y-2.5 border-t border-surface-container-low pt-3 text-sm text-on-surface-variant">
                            {record.description ? (
                              <div className="flex items-start gap-2.5">
                                <DescriptionIcon className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant/80" />
                                <p className="line-clamp-2">{record.description}</p>
                              </div>
                            ) : null}
                            <div className="flex items-center gap-2.5">
                              <GroupIcon className="h-4 w-4 shrink-0 text-on-surface-variant/80" />
                              <span className="tabular-nums">
                                {t("studentsCountLabel", { count: studentCount })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <ScheduleIcon className="h-4 w-4 shrink-0 text-on-surface-variant/80" />
                              <span className="tabular-nums">
                                {nextSession
                                  ? t("nextSessionLabel", {
                                      date: formatShortSessionTime(
                                        nextSession.startsAt,
                                        locale,
                                      ),
                                    })
                                  : t("noUpcomingSession")}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-surface-container-low pt-5">
                          <Link
                            href={`/${locale}/home/classes/${record.id}`}
                            className="rounded-lg px-3 py-1.5 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                          >
                            {t("viewRoster")}
                          </Link>
                          <Link
                            href={
                              nextSession
                                ? `/${locale}/home/classes/${record.id}/sessions/${nextSession.id}`
                                : `/${locale}/home/classes/${record.id}`
                            }
                            className="rounded-lg bg-secondary px-3.5 py-1.5 text-xs font-semibold text-on-secondary transition-colors hover:bg-on-secondary-fixed-variant"
                          >
                            {t("takeRollCall")}
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}

              <div className="mt-6 flex items-center justify-between text-sm text-on-surface-variant">
                <span className="tabular-nums">
                  {t("totalCount", { count: classes.data.totalCount })}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                  >
                    {t("previous")}
                  </button>
                  <button
                    type="button"
                    disabled={page * LIMIT >= classes.data.totalCount}
                    onClick={() => setPage((value) => value + 1)}
                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                  >
                    {t("next")}
                  </button>
                </div>
              </div>
            </>
          ) : null}

          <FormError message={remove.error instanceof Error ? remove.error.message : null} />
          <FormError
            message={
              toggleStatus.error instanceof Error ? toggleStatus.error.message : null
            }
          />
        </div>

        {/* Tier 3 Create / Edit Class Modal */}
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
                  {editing ? t("editClass") : t("createClass")}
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
                  <span>{t("name")}</span>
                  <input
                    value={name}
                    maxLength={101}
                    required
                    onChange={(event) => setName(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>
                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("description")}</span>
                  <textarea
                    value={description}
                    maxLength={501}
                    rows={3}
                    onChange={(event) => setDescription(event.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>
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
                    {save.isPending ? t("saving") : t("save")}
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
