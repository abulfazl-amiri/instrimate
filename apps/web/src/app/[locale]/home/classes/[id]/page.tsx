"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { ClassSchedulesPanel } from "@/components/class-schedules-panel";
import { AddIcon, ArrowBackIcon } from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  createClassSession,
  deleteClass,
  deleteClassSession,
  enrollStudent,
  fetchClass,
  fetchClassSessions,
  fetchStudents,
  unenrollStudent,
  updateClass,
  updateClassSession,
  type ClassSessionRecord,
  type ClassSessionStatus,
} from "@/lib/roster-operations";
import { readTeacherPreferences } from "@/lib/teacher-preferences";

const SESSION_LIMIT = 10;

function formatSessionDate(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function toDateTimeLocal(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function ClassDetailPage() {
  const { user, token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [sessionPage, setSessionPage] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [creatingSession, setCreatingSession] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSessionRecord | null>(null);
  const [sessionStartsAt, setSessionStartsAt] = useState("");
  const [sessionEndsAt, setSessionEndsAt] = useState("");
  const [sessionEndsTouched, setSessionEndsTouched] = useState(false);
  const [sessionTopic, setSessionTopic] = useState("");
  const [sessionStatus, setSessionStatus] = useState<ClassSessionStatus>("SCHEDULED");
  const [sessionFormError, setSessionFormError] = useState("");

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
  const sessions = useQuery({
    queryKey: queryKeys.classSessions(
      token ?? "",
      params.id,
      sessionPage,
      from,
      to,
    ),
    queryFn: () =>
      fetchClassSessions(context!, params.id, {
        page: sessionPage,
        limit: SESSION_LIMIT,
        ...(from ? { from: new Date(`${from}T00:00:00`).toISOString() } : {}),
        ...(to ? { to: new Date(`${to}T23:59:59`).toISOString() } : {}),
      }),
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

  const refreshSessions = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.classSessions(token ?? "", params.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
      queryClient.invalidateQueries({ queryKey: ["class-next-session"] }),
    ]);
  };

  const saveSessionMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      if (!sessionStartsAt) throw new Error(t("startsAtRequired"));
      if (sessionTopic.trim().length > 200) throw new Error(t("topicTooLong"));
      const startsAt = new Date(sessionStartsAt).toISOString();
      const endsAt = sessionEndsAt ? new Date(sessionEndsAt).toISOString() : null;
      if (endsAt && new Date(endsAt) <= new Date(startsAt)) {
        throw new Error(t("endsAtInvalid"));
      }
      if (editingSession) {
        return updateClassSession(context, editingSession.id, {
          startsAt,
          endsAt,
          topic: sessionTopic.trim() || null,
          status: sessionStatus,
        });
      }
      return createClassSession(context, {
        classId: params.id,
        startsAt,
        endsAt,
        topic: sessionTopic.trim() || null,
        status: sessionStatus,
      });
    },
    onSuccess: async () => {
      closeSessionForm();
      await refreshSessions();
    },
    onError: (error) =>
      setSessionFormError(error instanceof Error ? error.message : t("unexpectedError")),
  });

  const cancelSessionMutation = useMutation({
    mutationFn: (session: ClassSessionRecord) => {
      if (!context) throw new Error(t("sessionEnded"));
      return updateClassSession(context, session.id, { status: "CANCELLED" });
    },
    onSuccess: refreshSessions,
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (id: string) => {
      if (!context) throw new Error(t("sessionEnded"));
      return deleteClassSession(context, id);
    },
    onSuccess: refreshSessions,
  });

  function openCreateSession() {
    setEditingSession(null);
    setSessionStartsAt("");
    setSessionEndsAt("");
    setSessionEndsTouched(false);
    setSessionTopic("");
    setSessionStatus("SCHEDULED");
    setSessionFormError("");
    setCreatingSession(true);
  }

  function openEditSession(record: ClassSessionRecord) {
    setCreatingSession(false);
    setEditingSession(record);
    setSessionStartsAt(toDateTimeLocal(record.startsAt));
    setSessionEndsAt(record.endsAt ? toDateTimeLocal(record.endsAt) : "");
    setSessionEndsTouched(true);
    setSessionTopic(record.topic ?? "");
    setSessionStatus(record.status);
    setSessionFormError("");
  }

  function closeSessionForm() {
    setCreatingSession(false);
    setEditingSession(null);
    setSessionFormError("");
  }

  function handleStartsAtChange(value: string) {
    setSessionStartsAt(value);
    if (!sessionEndsTouched && value) {
      const start = new Date(value);
      if (Number.isFinite(start.getTime())) {
        const { defaultSessionDurationMinutes } = readTeacherPreferences(user?.id);
        const end = new Date(start.getTime() + defaultSessionDurationMinutes * 60_000);
        setSessionEndsAt(toDateTimeLocal(end));
      }
    }
  }

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="mx-auto max-w-6xl px-6 py-8 sm:px-10 lg:py-10">
          <Link
            href={`/${locale}/home/classes`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-on-secondary-fixed-variant"
          >
            <ArrowBackIcon className="h-4 w-4 rtl:rotate-180" />
            <span>{t("backToClasses")}</span>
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
              <header className="mt-4 flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant/60 pb-6">
                <div>
                  <span
                    className={
                      detail.data.status === "ACTIVE"
                        ? "inline-flex rounded-full bg-secondary-container/60 px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container"
                        : "inline-flex rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant"
                    }
                  >
                    {detail.data.status === "ACTIVE" ? t("active") : t("archived")}
                  </span>
                  <h1 className="mt-2 font-headline text-3xl font-bold tracking-tight text-on-surface">
                    {detail.data.name}
                  </h1>
                  {detail.data.description ? (
                    <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">
                      {detail.data.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate(
                        detail.data.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE",
                      )
                    }
                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low"
                  >
                    {detail.data.status === "ACTIVE" ? t("archive") : t("reactivate")}
                  </button>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => {
                      if (window.confirm(t("deleteClassConfirm"))) deleteMutation.mutate();
                    }}
                    className="rounded-lg border border-error/30 bg-surface-container-lowest px-3.5 py-2 text-sm font-medium text-error transition-colors hover:bg-error-container/40"
                  >
                    {t("delete")}
                  </button>
                </div>
              </header>

              <ClassSchedulesPanel classId={params.id} />

              <section className="mt-10" id="sessions">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <h2 className="font-headline text-xl font-semibold text-on-surface">
                    {t("sessions")}
                  </h2>
                  <button
                    type="button"
                    onClick={openCreateSession}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary-container px-4 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-on-primary-fixed-variant"
                  >
                    <AddIcon className="h-4 w-4" />
                    <span>{t("createSession")}</span>
                  </button>
                </div>

                {creatingSession || editingSession ? (
                  <form
                    className="mt-4 rounded-xl border border-outline-variant/80 bg-surface-container-lowest p-6 shadow-sm"
                    onSubmit={(event) => {
                      event.preventDefault();
                      setSessionFormError("");
                      saveSessionMutation.mutate();
                    }}
                  >
                    <h3 className="font-headline text-base font-semibold text-on-surface">
                      {editingSession ? t("editSession") : t("createSession")}
                    </h3>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="text-xs font-medium text-on-surface-variant">
                        {t("startsAt")}
                        <input
                          type="datetime-local"
                          value={sessionStartsAt}
                          onChange={(event) => handleStartsAtChange(event.target.value)}
                          className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                        />
                      </label>
                      <label className="text-xs font-medium text-on-surface-variant">
                        {t("endsAt")}
                        <input
                          type="datetime-local"
                          value={sessionEndsAt}
                          onChange={(event) => {
                            setSessionEndsTouched(true);
                            setSessionEndsAt(event.target.value);
                          }}
                          className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                        />
                      </label>
                      <label className="text-xs font-medium text-on-surface-variant">
                        {t("status")}
                        <select
                          value={sessionStatus}
                          onChange={(event) =>
                            setSessionStatus(event.target.value as ClassSessionStatus)
                          }
                          className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                        >
                          <option value="SCHEDULED">{t("scheduled")}</option>
                          <option value="HELD">{t("held")}</option>
                          <option value="CANCELLED">{t("cancelled")}</option>
                        </select>
                      </label>
                      <label className="text-xs font-medium text-on-surface-variant">
                        {t("topic")}
                        <input
                          value={sessionTopic}
                          maxLength={201}
                          onChange={(event) => setSessionTopic(event.target.value)}
                          className="mt-1.5 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                        />
                      </label>
                    </div>
                    <FormError message={sessionFormError} />
                    <div className="mt-4 flex gap-2">
                      <button
                        type="submit"
                        disabled={saveSessionMutation.isPending}
                        className="rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-on-secondary transition-colors hover:bg-on-secondary-fixed-variant disabled:opacity-60"
                      >
                        {saveSessionMutation.isPending ? t("saving") : t("save")}
                      </button>
                      <button
                        type="button"
                        onClick={closeSessionForm}
                        className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-low"
                      >
                        {t("cancel")}
                      </button>
                    </div>
                  </form>
                ) : null}

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-on-surface-variant">
                    {t("from")}
                    <input
                      type="date"
                      value={from}
                      onChange={(event) => {
                        setSessionPage(1);
                        setFrom(event.target.value);
                      }}
                      className="mt-1 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                    />
                  </label>
                  <label className="text-xs font-medium text-on-surface-variant">
                    {t("to")}
                    <input
                      type="date"
                      value={to}
                      onChange={(event) => {
                        setSessionPage(1);
                        setTo(event.target.value);
                      }}
                      className="mt-1 block h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                    />
                  </label>
                </div>

                {sessions.isLoading ? (
                  <p className="mt-4 text-sm text-on-surface-variant">{t("loading")}</p>
                ) : null}
                {sessions.isError ? (
                  <section
                    role="alert"
                    className="mt-4 rounded-xl border border-error/25 bg-error-container/50 p-5"
                  >
                    <FormError
                      message={
                        sessions.error instanceof Error
                          ? sessions.error.message
                          : t("loadError")
                      }
                    />
                    <button
                      type="button"
                      onClick={() => sessions.refetch()}
                      className="mt-3 text-sm font-medium underline"
                    >
                      {t("retry")}
                    </button>
                  </section>
                ) : null}

                {sessions.data ? (
                  <>
                    {sessions.data.items.length === 0 ? (
                      <div className="mt-4 rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6">
                        <p className="font-medium text-on-surface">{t("noSessions")}</p>
                        <p className="mt-1 text-sm text-on-surface-variant">
                          {t("noSessionsDescription")}
                        </p>
                      </div>
                    ) : (
                      <div className="mt-4 divide-y divide-outline-variant/50 overflow-hidden rounded-xl border border-outline-variant/80 bg-surface-container-lowest">
                        {sessions.data.items.map((record) => (
                          <article
                            key={record.id}
                            className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-surface-container-low/40"
                          >
                            <div>
                              <Link
                                href={`/${locale}/home/classes/${params.id}/sessions/${record.id}`}
                                className="font-headline font-semibold text-on-surface hover:text-secondary"
                              >
                                {record.topic || t("session")}
                              </Link>
                              <time
                                className="mt-1 block text-sm tabular-nums text-on-surface-variant"
                                dateTime={record.startsAt}
                              >
                                {formatSessionDate(record.startsAt, locale)}
                                {record.endsAt
                                  ? ` – ${formatSessionDate(record.endsAt, locale)}`
                                  : ""}
                              </time>
                              <span
                                className={
                                  record.status === "HELD"
                                    ? "mt-2 inline-block rounded-full bg-tertiary-fixed/40 px-2.5 py-0.5 text-xs font-semibold text-on-tertiary-fixed-variant"
                                    : record.status === "CANCELLED"
                                      ? "mt-2 inline-block rounded-full bg-error-container/60 px-2.5 py-0.5 text-xs font-semibold text-on-error-container"
                                      : "mt-2 inline-block rounded-full bg-secondary-container/60 px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container"
                                }
                              >
                                {record.status === "HELD"
                                  ? t("held")
                                  : record.status === "CANCELLED"
                                    ? t("cancelled")
                                    : t("scheduled")}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Link
                                href={`/${locale}/home/classes/${params.id}/sessions/${record.id}`}
                                className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold text-on-secondary hover:bg-on-secondary-fixed-variant"
                              >
                                {t("viewAttendance")}
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEditSession(record)}
                                className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                {t("edit")}
                              </button>
                              {record.status !== "CANCELLED" ? (
                                <button
                                  type="button"
                                  disabled={cancelSessionMutation.isPending}
                                  onClick={() => {
                                    if (window.confirm(t("cancelSessionConfirm")))
                                      cancelSessionMutation.mutate(record);
                                  }}
                                  className="rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-medium text-on-surface-variant hover:bg-surface-container-low"
                                >
                                  {t("cancelSession")}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={deleteSessionMutation.isPending}
                                onClick={() => {
                                  if (window.confirm(t("deleteSessionConfirm")))
                                    deleteSessionMutation.mutate(record.id);
                                }}
                                className="rounded-lg border border-error/30 px-3 py-1.5 text-xs font-medium text-error hover:bg-error-container/40"
                              >
                                {t("delete")}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 flex items-center justify-between text-xs text-on-surface-variant">
                      <span className="tabular-nums">
                        {t("totalCount", { count: sessions.data.totalCount })}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={sessionPage <= 1}
                          onClick={() => setSessionPage((value) => value - 1)}
                          className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                        >
                          {t("previous")}
                        </button>
                        <button
                          type="button"
                          disabled={sessionPage * SESSION_LIMIT >= sessions.data.totalCount}
                          onClick={() => setSessionPage((value) => value + 1)}
                          className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-40"
                        >
                          {t("next")}
                        </button>
                      </div>
                    </div>
                  </>
                ) : null}

                <FormError
                  message={
                    cancelSessionMutation.error instanceof Error
                      ? cancelSessionMutation.error.message
                      : null
                  }
                />
                <FormError
                  message={
                    deleteSessionMutation.error instanceof Error
                      ? deleteSessionMutation.error.message
                      : null
                  }
                />
              </section>

              <section className="mt-10">
                <h2 className="font-headline text-xl font-semibold text-on-surface">
                  {t("enrolledStudents")}
                </h2>
                {students.isLoading ? (
                  <p className="mt-4 text-sm text-on-surface-variant">{t("loading")}</p>
                ) : null}
                {students.isError ? (
                  <FormError
                    message={
                      students.error instanceof Error
                        ? students.error.message
                        : t("loadError")
                    }
                  />
                ) : null}
                {students.data ? (
                  <div className="mt-4 divide-y divide-outline-variant/50 overflow-hidden rounded-xl border border-outline-variant/80 bg-surface-container-lowest">
                    {students.data.items.length === 0 ? (
                      <p className="p-5 text-sm text-on-surface-variant">
                        {t("noStudentsAvailable")}
                      </p>
                    ) : (
                      students.data.items.map((student) => {
                        const enrolled = detail.data.students.some(
                          ({ id }) => id === student.id,
                        );
                        return (
                          <article
                            key={student.id}
                            className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-surface-container-low/40"
                          >
                            <Link
                              href={`/${locale}/home/students/${student.id}`}
                              className="font-medium text-on-surface hover:text-secondary"
                            >
                              {student.name}
                            </Link>
                            <button
                              type="button"
                              disabled={enrollmentMutation.isPending}
                              onClick={() =>
                                enrollmentMutation.mutate({
                                  studentId: student.id,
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
                  statusMutation.error instanceof Error
                    ? statusMutation.error.message
                    : null
                }
              />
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
      </WorkspaceShell>
    </RequireAuth>
  );
}
