"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import {
  fetchAttendance,
  fetchClassSession,
  markAttendance,
  type AttendanceStatus,
} from "@/lib/roster-operations";
import { queryKeys } from "@/lib/query-keys";

type AttendanceDraft = {
  status: AttendanceStatus | "";
  note: string;
};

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
        queryClient.invalidateQueries({ queryKey: queryKeys.attendance(token ?? "", params.sessionId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.classSessionDetail(token ?? "", params.sessionId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.classSessions(token ?? "", params.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
      ]);
    },
    onError: (error) => {
      setSaved(false);
      setSaveError(
        error instanceof Error
          ? error.message
          : t("attendanceSaveError"),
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
    setDraft((current) => ({
      ...current,
      [studentId]: { status: current[studentId]?.status ?? "", note },
    }));
  }

  return (
    <RequireAuth>
      <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 lg:px-10">
        <Link
          href={`/${locale}/home/classes/${params.id}`}
          className="text-sm font-medium text-indigo-700"
        >
          {t("backToClasses")}
        </Link>

        {session.isLoading || attendance.isLoading ? (
          <p className="mt-6 text-sm text-[#64748b]">{t("loading")}</p>
        ) : null}
        {session.isError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
            <FormError message={session.error instanceof Error ? session.error.message : t("loadError")} />
            <button type="button" onClick={() => session.refetch()} className="mt-3 text-sm font-medium underline">
              {t("retry")}
            </button>
          </section>
        ) : null}
        {attendance.isError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
            <FormError message={attendance.error instanceof Error ? attendance.error.message : t("attendanceLoadError")} />
            <button type="button" onClick={() => attendance.refetch()} className="mt-3 text-sm font-medium underline">
              {t("retry")}
            </button>
          </section>
        ) : null}

        {session.data ? (
          <div className="mt-4">
            <p className="text-sm font-medium text-[#64748b]">{t("attendanceTitle")}</p>
            <h1 className="mt-1 text-3xl font-semibold">
              {session.data.topic || t("session")}
            </h1>
            <time className="mt-2 block text-sm text-[#64748b]" dateTime={session.data.startsAt}>
              {formatSessionDate(session.data.startsAt, locale)}
              {session.data.endsAt ? ` – ${formatSessionDate(session.data.endsAt, locale)}` : ""}
            </time>
            <span className="mt-3 inline-block rounded-full bg-[#f1f5f9] px-3 py-1 text-xs font-medium">
              {session.data.status === "HELD"
                ? t("held")
                : session.data.status === "CANCELLED"
                  ? t("cancelled")
                  : t("scheduled")}
            </span>
          </div>
        ) : null}

        {attendance.data ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold">{t("enrolledStudents")}</h2>
            {attendance.data.length === 0 ? (
              <div className="mt-4 rounded-xl border border-[#e2e8f0] bg-white p-6">
                <p className="font-medium">{t("noEnrolledStudents")}</p>
              </div>
            ) : (
              <div className="mt-4 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
                {attendance.data.map((record) => (
                  <article
                    key={record.studentId}
                    className="grid gap-3 border-b border-[#e2e8f0] p-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_180px_minmax(0,1fr)]"
                  >
                    <div>
                      <p className="font-semibold">{record.studentName}</p>
                      {record.markedAt ? (
                        <p className="mt-1 text-xs text-[#64748b]">
                          {record.status ? t(record.status.toLowerCase()) : t("notMarked")}
                        </p>
                      ) : null}
                    </div>
                    <label className="text-sm font-medium">
                      {t("status")}
                      <select
                        value={draft[record.studentId]?.status ?? record.status ?? ""}
                        onChange={(event) =>
                          setStatus(record.studentId, event.target.value as AttendanceStatus | "")
                        }
                        className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
                      >
                        <option value="">{t("notMarked")}</option>
                        <option value="PRESENT">{t("present")}</option>
                        <option value="LATE">{t("late")}</option>
                        <option value="ABSENT">{t("absent")}</option>
                        <option value="EXCUSED">{t("excused")}</option>
                      </select>
                    </label>
                    <label className="text-sm font-medium">
                      {t("note")}
                      <input
                        value={draft[record.studentId]?.note ?? record.note ?? ""}
                        maxLength={201}
                        onChange={(event) => setNote(record.studentId, event.target.value)}
                        placeholder={t("notePlaceholder")}
                        className="mt-1 block w-full rounded-lg border border-[#cbd5e1] px-3 py-2"
                      />
                    </label>
                  </article>
                ))}
              </div>
            )}

            {attendance.data.length > 0 ? (
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={() => {
                    setSaveError("");
                    setSaved(false);
                    saveMutation.mutate();
                  }}
                  className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                >
                  {saveMutation.isPending ? t("saving") : t("saveAttendance")}
                </button>
                {saved ? <p className="text-sm text-[#166534]" role="status">{t("attendanceSaved")}</p> : null}
              </div>
            ) : null}
            <FormError message={saveError} />
          </section>
        ) : null}
      </main>
    </RequireAuth>
  );
}
