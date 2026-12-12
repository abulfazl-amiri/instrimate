"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { ArrowBackIcon, CheckCircleIcon } from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  fetchAttendance,
  fetchClassSession,
  markAttendance,
  type AttendanceStatus,
} from "@/lib/roster-operations";

type AttendanceDraft = {
  status: AttendanceStatus | "";
  note: string;
};

const ATTENDANCE_OPTIONS: Array<{
  value: AttendanceStatus;
  key: "present" | "late" | "absent" | "excused";
  activeClass: string;
}> = [
  {
    value: "PRESENT",
    key: "present",
    activeClass:
      "bg-tertiary-fixed/50 text-on-tertiary-fixed-variant border-tertiary-fixed-dim",
  },
  {
    value: "LATE",
    key: "late",
    activeClass: "bg-secondary-container/70 text-on-secondary-container border-secondary/30",
  },
  {
    value: "ABSENT",
    key: "absent",
    activeClass: "bg-error-container text-on-error-container border-error/30",
  },
  {
    value: "EXCUSED",
    key: "excused",
    activeClass: "bg-primary-fixed text-on-primary-fixed border-outline-variant",
  },
];

function formatSessionDate(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function SessionAttendancePage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const params = useParams<{ id: string; sessionId: string }>();
  const t = useTranslations("Roster");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, AttendanceDraft>>({});
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const session = useQuery({
    queryKey: queryKeys.classSessionDetail(token ?? "", params.sessionId),
    queryFn: () => fetchClassSession(context!, params.sessionId),
    enabled: Boolean(context),
  });
  const attendance = useQuery({
    queryKey: queryKeys.attendance(token ?? "", params.sessionId),
    queryFn: () => fetchAttendance(context!, params.sessionId),
    enabled: Boolean(context),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("sessionEnded"));
      if (!attendance.data) throw new Error(t("attendanceLoadError"));
      const missingStatus = attendance.data.find(
        (record) => !(draft[record.studentId]?.status ?? record.status),
      );
      if (missingStatus) throw new Error(t("attendanceStatusRequired"));
      const invalid = attendance.data.find((record) => {
        const note = draft[record.studentId]?.note ?? record.note ?? "";
        return note.length > 200;
      });
      if (invalid) {
        throw new Error(t("noteTooLong"));
      }
      return markAttendance(
        context,
        params.sessionId,
        attendance.data
          .map((record) => ({
            studentId: record.studentId,
            status: (draft[record.studentId]?.status ?? record.status) as AttendanceStatus | null,
            note: (draft[record.studentId]?.note ?? record.note ?? "").trim() || null,
          }))
          .filter(
            (record): record is { studentId: string; status: AttendanceStatus; note: string | null } =>
              record.status !== null,
          ),
      );
    },
    onSuccess: async () => {
      setSaveError("");
      setSaved(true);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.attendance(token ?? "", params.sessionId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.classSessionDetail(token ?? "", params.sessionId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.classSessions(token ?? "", params.id),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
      ]);
    },
    onError: (error) => {
      setSaved(false);
      setSaveError(
        error instanceof Error ? error.message : t("attendanceSaveError"),
      );
    },
  });

  function setStatus(studentId: string, status: AttendanceStatus | "") {
    setSaved(false);
    setDraft((current) => ({
      ...current,
      [studentId]: { status, note: current[studentId]?.note ?? "" },
    }));
  }

  function setNote(studentId: string, note: string) {
    setSaved(false);
    const existing = attendance.data?.find((item) => item.studentId === studentId);
    setDraft((current) => ({
      ...current,
      [studentId]: {
        status: current[studentId]?.status ?? existing?.status ?? "",
        note,
      },
    }));
  }

  function markAllPresent() {
    if (!attendance.data) return;
    setSaved(false);
    setSaveError("");
    const nextDraft: Record<string, AttendanceDraft> = {};
    for (const record of attendance.data) {
      nextDraft[record.studentId] = {
        status: "PRESENT",
        note: draft[record.studentId]?.note ?? record.note ?? "",
      };
    }
    setDraft(nextDraft);
  }

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="mx-auto max-w-5xl px-6 py-8 sm:px-10 lg:py-10">
          <Link
            href={`/${locale}/home/classes/${params.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-on-secondary-fixed-variant"
          >
            <ArrowBackIcon className="h-4 w-4 rtl:rotate-180" />
            <span>{t("backToClasses")}</span>
          </Link>

          {session.isLoading || attendance.isLoading ? (
            <p className="mt-6 text-sm text-on-surface-variant">{t("loading")}</p>
          ) : null}

          {session.isError ? (
            <section
              role="alert"
              className="mt-6 rounded-xl border border-error/25 bg-error-container/50 p-5"
            >
              <FormError
                message={
                  session.error instanceof Error ? session.error.message : t("loadError")
                }
              />
              <button
                type="button"
                onClick={() => session.refetch()}
                className="mt-3 text-sm font-medium underline"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {attendance.isError ? (
            <section
              role="alert"
              className="mt-6 rounded-xl border border-error/25 bg-error-container/50 p-5"
            >
              <FormError
                message={
                  attendance.error instanceof Error
                    ? attendance.error.message
                    : t("attendanceLoadError")
                }
              />
              <button
                type="button"
                onClick={() => attendance.refetch()}
                className="mt-3 text-sm font-medium underline"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {session.data ? (
            <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant/60 pb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  {t("attendanceTitle")}
                </p>
                <h1 className="mt-1 font-headline text-3xl font-bold tracking-tight text-on-surface">
                  {session.data.topic || t("session")}
                </h1>
                <time
                  className="mt-2 block text-sm tabular-nums text-on-surface-variant"
                  dateTime={session.data.startsAt}
                >
                  {formatSessionDate(session.data.startsAt, locale)}
                  {session.data.endsAt
                    ? ` – ${formatSessionDate(session.data.endsAt, locale)}`
                    : ""}
                </time>
              </div>
              <span
                className={
                  session.data.status === "HELD"
                    ? "inline-flex rounded-full bg-tertiary-fixed/40 px-3 py-1 text-xs font-semibold text-on-tertiary-fixed-variant"
                    : session.data.status === "CANCELLED"
                      ? "inline-flex rounded-full bg-error-container/60 px-3 py-1 text-xs font-semibold text-on-error-container"
                      : "inline-flex rounded-full bg-secondary-container/60 px-3 py-1 text-xs font-semibold text-on-secondary-container"
                }
              >
                {session.data.status === "HELD"
                  ? t("held")
                  : session.data.status === "CANCELLED"
                    ? t("cancelled")
                    : t("scheduled")}
              </span>
            </header>
          ) : null}

          {attendance.data ? (
            <section className="mt-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-headline text-xl font-semibold text-on-surface">
                    {t("enrolledStudents")}
                  </h2>
                  <p className="mt-0.5 text-xs text-on-surface-variant">
                    {t("quickAttendanceHint")}
                  </p>
                </div>
                {attendance.data.length > 0 ? (
                  <button
                    type="button"
                    onClick={markAllPresent}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-low"
                  >
                    <CheckCircleIcon className="h-4 w-4 text-secondary" />
                    <span>{t("markAllPresent")}</span>
                  </button>
                ) : null}
              </div>

              {attendance.data.length === 0 ? (
                <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6">
                  <p className="font-medium text-on-surface">{t("noEnrolledStudents")}</p>
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/50 overflow-hidden rounded-xl border border-outline-variant/80 bg-surface-container-lowest shadow-[0_1px_3px_0_rgba(15,23,42,0.03)]">
                  {attendance.data.map((record) => {
                    const currentStatus =
                      draft[record.studentId]?.status ?? record.status ?? "";
                    const currentNote =
                      draft[record.studentId]?.note ?? record.note ?? "";

                    return (
                      <article
                        key={record.studentId}
                        className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="min-w-0 lg:w-56">
                          <p className="truncate font-headline text-sm font-semibold text-on-surface">
                            {record.studentName}
                          </p>
                          <p className="mt-0.5 text-xs text-on-surface-variant">
                            {currentStatus
                              ? t(currentStatus.toLowerCase())
                              : t("notMarked")}
                          </p>
                        </div>

                        {/* Quick Attendance Matrix Segmented Control */}
                        <div
                          role="group"
                          aria-label={`${record.studentName} ${t("status")}`}
                          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-outline-variant/60 bg-surface-container-low/60 p-1"
                        >
                          {ATTENDANCE_OPTIONS.map((option) => {
                            const selected = currentStatus === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setStatus(record.studentId, option.value)}
                                className={
                                  selected
                                    ? `rounded-md border px-3 py-1.5 text-xs font-semibold shadow-xs transition-all ${option.activeClass}`
                                    : "rounded-md border border-transparent px-3 py-1.5 text-xs font-medium text-on-surface-variant transition-all hover:text-on-surface"
                                }
                              >
                                {t(option.key)}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex-1 lg:max-w-xs">
                          <input
                            aria-label={`${record.studentName} ${t("note")}`}
                            value={currentNote}
                            maxLength={201}
                            onChange={(event) => setNote(record.studentId, event.target.value)}
                            placeholder={t("notePlaceholder")}
                            className="h-9 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {attendance.data.length > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {t("enrolledStudentsCount", { count: attendance.data.length })}
                  </span>
                  <div className="flex items-center gap-3">
                    {saved ? (
                      <p
                        className="text-xs font-semibold text-on-tertiary-fixed-variant"
                        role="status"
                      >
                        {t("attendanceSaved")}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      disabled={saveMutation.isPending}
                      onClick={() => {
                        setSaveError("");
                        setSaved(false);
                        saveMutation.mutate();
                      }}
                      className="rounded-lg bg-secondary px-5 py-2.5 text-sm font-semibold text-on-secondary transition-colors hover:bg-on-secondary-fixed-variant disabled:opacity-60"
                    >
                      {saveMutation.isPending ? t("saving") : t("saveAttendance")}
                    </button>
                  </div>
                </div>
              ) : null}

              <FormError message={saveError} />
            </section>
          ) : null}
        </div>
      </WorkspaceShell>
    </RequireAuth>
  );
}
