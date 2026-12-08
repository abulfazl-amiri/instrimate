"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import {
  AnalyticsIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DescriptionIcon,
  TableViewIcon,
} from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import {
  addDays,
  formatPeriodLabel,
  getPeriodRange,
  startOfDay,
  type ReportPeriod,
} from "@/lib/date";
import { queryKeys } from "@/lib/query-keys";
import {
  exportReportCsv,
  exportReportTxt,
  exportReportXlsx,
  type ReportHeaders,
  type ReportRow,
} from "@/lib/report-export";
import {
  fetchAttendance,
  fetchClasses,
  fetchClassSessions,
  type AttendanceRecord,
  type ClassRecord,
  type ClassSessionRecord,
} from "@/lib/roster-operations";

type ReportType = "classes" | "students";

type SessionWithAttendance = {
  classRecord: ClassRecord;
  session: ClassSessionRecord;
  attendance: AttendanceRecord[];
};

export default function ReportsPage() {
  const { token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Reports");

  const [reportType, setReportType] = useState<ReportType>("classes");
  const [period, setPeriod] = useState<ReportPeriod>("weekly");
  const [targetClassId, setTargetClassId] = useState<string>("all");
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const periodRange = useMemo(
    () => getPeriodRange(anchorDate, period, locale),
    [anchorDate, period, locale],
  );

  const periodLabel = useMemo(
    () =>
      formatPeriodLabel(
        periodRange.start,
        periodRange.endInclusive,
        period,
        locale,
      ),
    [periodRange.start, periodRange.endInclusive, period, locale],
  );

  const classesQuery = useQuery({
    queryKey: [...queryKeys.classes(token ?? ""), "reports-classes"],
    queryFn: () => fetchClasses(context!, { page: 1, limit: 100, sort: "name" }),
    enabled: Boolean(context),
  });

  const reportQuery = useQuery({
    queryKey: [
      "reports-data",
      token ?? "",
      periodRange.from,
      periodRange.to,
      targetClassId,
    ],
    queryFn: async (): Promise<SessionWithAttendance[]> => {
      const allClasses = classesQuery.data?.items ?? [];
      const selectedClasses =
        targetClassId === "all"
          ? allClasses
          : allClasses.filter((cls) => cls.id === targetClassId);

      const sessionsByClass = await Promise.all(
        selectedClasses.map(async (cls) => {
          const response = await fetchClassSessions(context!, cls.id, {
            page: 1,
            limit: 100,
            from: periodRange.from,
            to: periodRange.to,
          });
          return response.items
            .filter((session) => session.status !== "CANCELLED")
            .map((session) => ({ classRecord: cls, session }));
        }),
      );

      const flatSessions = sessionsByClass.flat();
      return Promise.all(
        flatSessions.map(async ({ classRecord, session }) => {
          const attendance = await fetchAttendance(context!, session.id);
          return { classRecord, session, attendance };
        }),
      );
    },
    enabled: Boolean(context) && Boolean(classesQuery.data),
  });

  const { rows, avgRate, completedSessions, activeStudentCount } = useMemo(() => {
    const items = reportQuery.data ?? [];
    const uniqueStudents = new Set<string>();
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        sessionIds: Set<string>;
        present: number;
        late: number;
        absent: number;
        excused: number;
      }
    >();

    for (const entry of items) {
      for (const rec of entry.attendance) {
        uniqueStudents.add(rec.studentId);
        const key =
          reportType === "classes" ? entry.classRecord.id : rec.studentId;
        const label =
          reportType === "classes" ? entry.classRecord.name : rec.studentName;

        let agg = map.get(key);
        if (!agg) {
          agg = {
            id: key,
            name: label,
            sessionIds: new Set<string>(),
            present: 0,
            late: 0,
            absent: 0,
            excused: 0,
          };
          map.set(key, agg);
        }
        agg.sessionIds.add(entry.session.id);
        if (rec.status === "PRESENT") agg.present += 1;
        else if (rec.status === "LATE") agg.late += 1;
        else if (rec.status === "ABSENT") agg.absent += 1;
        else if (rec.status === "EXCUSED") agg.excused += 1;
      }

      if (reportType === "classes" && entry.attendance.length === 0) {
        let agg = map.get(entry.classRecord.id);
        if (!agg) {
          agg = {
            id: entry.classRecord.id,
            name: entry.classRecord.name,
            sessionIds: new Set<string>(),
            present: 0,
            late: 0,
            absent: 0,
            excused: 0,
          };
          map.set(entry.classRecord.id, agg);
        }
        agg.sessionIds.add(entry.session.id);
      }
    }

    const builtRows: ReportRow[] = Array.from(map.values())
      .map((agg) => {
        const marked = agg.present + agg.late + agg.absent + agg.excused;
        const rate =
          marked > 0
            ? Math.round(((agg.present + agg.late) / marked) * 100)
            : 0;
        return {
          id: agg.id,
          name: agg.name,
          sessions: agg.sessionIds.size,
          present: agg.present,
          late: agg.late,
          absent: agg.absent,
          excused: agg.excused,
          rate,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const totals = builtRows.reduce(
      (acc, row) => ({
        present: acc.present + row.present,
        late: acc.late + row.late,
        absent: acc.absent + row.absent,
        excused: acc.excused + row.excused,
      }),
      { present: 0, late: 0, absent: 0, excused: 0 },
    );
    const totalMarked =
      totals.present + totals.late + totals.absent + totals.excused;
    const computedAvg =
      totalMarked > 0
        ? Math.round(((totals.present + totals.late) / totalMarked) * 100)
        : 0;

    return {
      rows: builtRows,
      avgRate: computedAvg,
      completedSessions: items.length,
      activeStudentCount: uniqueStudents.size,
    };
  }, [reportQuery.data, reportType]);

  function shiftPeriod(direction: -1 | 1) {
    setAnchorDate((current) => {
      if (period === "daily") return addDays(current, direction);
      if (period === "weekly") return addDays(current, direction * 7);
      if (period === "monthly") {
        return new Date(current.getFullYear(), current.getMonth() + direction, 1);
      }
      return new Date(current.getFullYear() + direction, 0, 1);
    });
  }

  const targetLabel =
    targetClassId === "all"
      ? t("allClasses")
      : classesQuery.data?.items.find((c) => c.id === targetClassId)?.name ??
        t("allClasses");

  const previewSubtitle =
    reportType === "classes"
      ? t("previewSubtitleClasses", { period: t(period), target: targetLabel })
      : t("previewSubtitleStudents", { period: t(period), target: targetLabel });

  const exportMeta: ReportHeaders = {
    title: t("exportTitle"),
    subtitle: previewSubtitle,
    periodLabel,
    columns: {
      name: t("nameColumn"),
      sessions: t("sessionsColumn"),
      present: t("presentColumn"),
      late: t("lateColumn"),
      absent: t("absentColumn"),
      excused: t("excusedColumn"),
      rate: t("rateColumn"),
    },
  };

  const fileSlug = `instrimate-${reportType}-${period}`;

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="mx-auto max-w-5xl px-6 py-8 sm:px-10 lg:py-12">
          {/* Page Header */}
          <header className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                {t("title")}
              </h1>
              <p className="mt-2 font-body text-base text-on-surface-variant">
                {t("subtitle")}
              </p>
            </div>
            <div className="shrink-0">
              <button
                type="button"
                disabled={reportQuery.isFetching}
                onClick={() => reportQuery.refetch()}
                className="inline-flex items-center gap-2 rounded-lg bg-secondary px-5 py-2.5 text-sm font-medium text-on-secondary transition-colors duration-200 hover:bg-on-secondary-fixed-variant disabled:opacity-60"
              >
                <AnalyticsIcon className="h-4 w-4" />
                <span>
                  {reportQuery.isFetching ? t("generating") : t("generateReport")}
                </span>
              </button>
            </div>
          </header>

          {/* Filter Bar Card */}
          <section
            aria-label={t("title")}
            className="mb-10 rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                {/* Report Type Segmented Control */}
                <div
                  role="group"
                  aria-label={t("title")}
                  className="inline-flex items-center rounded-lg border border-outline-variant/50 bg-surface-container-low p-1"
                >
                  {(["classes", "students"] as const).map((typeOption) => {
                    const active = reportType === typeOption;
                    return (
                      <button
                        key={typeOption}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setReportType(typeOption)}
                        className={
                          active
                            ? "rounded-md bg-surface-container-lowest px-3.5 py-1.5 text-xs font-medium text-on-surface shadow-xs transition-all"
                            : "rounded-md px-3.5 py-1.5 text-xs font-medium text-on-surface-variant transition-all hover:text-on-surface"
                        }
                      >
                        {t(typeOption)}
                      </button>
                    );
                  })}
                </div>

                {/* Period Selector Pills */}
                <div
                  role="group"
                  aria-label={t("daily")}
                  className="inline-flex flex-wrap items-center gap-1.5"
                >
                  {(["daily", "weekly", "monthly", "yearly"] as const).map(
                    (periodOption) => {
                      const active = period === periodOption;
                      return (
                        <button
                          key={periodOption}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setPeriod(periodOption)}
                          className={
                            active
                              ? "rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1.5 text-xs font-medium text-secondary transition-colors"
                              : "rounded-full px-3 py-1.5 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                          }
                        >
                          {t(periodOption)}
                        </button>
                      );
                    },
                  )}
                </div>

                {/* Target Class Dropdown */}
                <select
                  aria-label={t("targetLabel")}
                  value={targetClassId}
                  onChange={(event) => setTargetClassId(event.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest py-1.5 pe-8 ps-3 text-xs font-medium text-on-surface outline-none transition-all focus:border-secondary focus:ring-2 focus:ring-secondary/15"
                >
                  <option value="all">{t("allClasses")}</option>
                  {(classesQuery.data?.items ?? []).map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Range Navigator */}
              <div className="inline-flex items-center gap-1 rounded-lg bg-surface-container-low/70 px-2 py-1 text-xs font-medium text-on-surface-variant tabular-nums">
                <button
                  type="button"
                  aria-label={t("previousPeriod")}
                  onClick={() => shiftPeriod(-1)}
                  className="rounded p-1 hover:bg-surface-container-lowest hover:text-on-surface"
                >
                  <ChevronLeftIcon className="h-4 w-4 rtl:rotate-180" />
                </button>
                <CalendarIcon className="h-4 w-4 text-secondary" />
                <span className="px-1">{periodLabel}</span>
                <button
                  type="button"
                  aria-label={t("nextPeriod")}
                  onClick={() => shiftPeriod(1)}
                  className="rounded p-1 hover:bg-surface-container-lowest hover:text-on-surface"
                >
                  <ChevronRightIcon className="h-4 w-4 rtl:rotate-180" />
                </button>
              </div>
            </div>
          </section>

          {classesQuery.isError || reportQuery.isError ? (
            <section
              role="alert"
              className="mb-8 rounded-xl border border-error/25 bg-error-container/50 p-5"
            >
              <FormError
                message={
                  (classesQuery.error instanceof Error
                    ? classesQuery.error.message
                    : null) ??
                  (reportQuery.error instanceof Error
                    ? reportQuery.error.message
                    : t("loadError"))
                }
              />
              <button
                type="button"
                onClick={() => {
                  classesQuery.refetch();
                  reportQuery.refetch();
                }}
                className="mt-3 text-sm font-medium underline"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {/* Report Preview */}
          <section aria-label={t("reportPreview")}>
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-headline text-lg font-semibold tracking-tight text-on-surface">
                  {t("reportPreview")}
                </h2>
                <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                  {previewSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={rows.length === 0}
                  onClick={() => exportReportTxt(rows, exportMeta, `${fileSlug}.txt`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-40"
                >
                  <DescriptionIcon className="h-4 w-4 text-on-surface-variant" />
                  <span>{t("exportTxt")}</span>
                </button>
                <button
                  type="button"
                  disabled={rows.length === 0}
                  onClick={() => exportReportXlsx(rows, exportMeta, `${fileSlug}.xlsx`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-40"
                >
                  <TableViewIcon className="h-4 w-4 text-secondary" />
                  <span>{t("exportXlsx")}</span>
                </button>
                <button
                  type="button"
                  disabled={rows.length === 0}
                  onClick={() => exportReportCsv(rows, exportMeta, `${fileSlug}.csv`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-40"
                >
                  <DescriptionIcon className="h-4 w-4 text-on-surface-variant" />
                  <span>{t("exportCsv")}</span>
                </button>
              </div>
            </div>

            {/* 3 Minimal KPI Summary Cards */}
            <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-5">
                <p className="font-body text-xs font-medium text-on-surface-variant">
                  {t("averageAttendance")}
                </p>
                <p className="mt-2 font-headline text-2xl font-bold text-on-surface tabular-nums">
                  {avgRate}%
                </p>
              </div>
              <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-5">
                <p className="font-body text-xs font-medium text-on-surface-variant">
                  {t("sessionsCompleted")}
                </p>
                <p className="mt-2 font-headline text-2xl font-bold text-on-surface tabular-nums">
                  {completedSessions}
                </p>
              </div>
              <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-5">
                <p className="font-body text-xs font-medium text-on-surface-variant">
                  {t("activeStudents")}
                </p>
                <p className="mt-2 font-headline text-2xl font-bold text-on-surface tabular-nums">
                  {activeStudentCount}
                </p>
              </div>
            </div>

            {/* Scannable Data Table */}
            <div className="overflow-hidden rounded-xl border border-outline-variant/70 bg-surface-container-lowest">
              {classesQuery.isLoading || reportQuery.isLoading ? (
                <p className="p-8 text-sm text-on-surface-variant">{t("loading")}</p>
              ) : rows.length === 0 ? (
                <div className="space-y-1.5 px-6 py-14 text-center">
                  <p className="font-headline text-base font-semibold text-on-surface">
                    {t("noReportData")}
                  </p>
                  <p className="text-sm text-on-surface-variant">
                    {t("noReportDataHint")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-start">
                    <thead>
                      <tr className="border-b border-outline-variant/60 bg-surface-container-low/50">
                        <th className="px-6 py-3.5 text-start text-xs font-medium text-on-surface-variant">
                          {t("nameColumn")}
                        </th>
                        <th className="px-4 py-3.5 text-end text-xs font-medium text-on-surface-variant">
                          {t("sessionsColumn")}
                        </th>
                        <th className="px-4 py-3.5 text-end text-xs font-medium text-on-surface-variant">
                          {t("presentColumn")}
                        </th>
                        <th className="px-4 py-3.5 text-end text-xs font-medium text-on-surface-variant">
                          {t("lateColumn")}
                        </th>
                        <th className="px-4 py-3.5 text-end text-xs font-medium text-on-surface-variant">
                          {t("absentColumn")}
                        </th>
                        <th className="px-4 py-3.5 text-end text-xs font-medium text-on-surface-variant">
                          {t("excusedColumn")}
                        </th>
                        <th className="px-6 py-3.5 text-end text-xs font-medium text-on-surface-variant">
                          {t("rateColumn")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/50 text-sm tabular-nums">
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className="transition-colors duration-150 hover:bg-surface-container-low/40"
                        >
                          <td className="px-6 py-4 font-medium text-on-surface">
                            {row.name}
                          </td>
                          <td className="px-4 py-4 text-end text-on-surface-variant">
                            {row.sessions}
                          </td>
                          <td className="px-4 py-4 text-end text-on-surface-variant">
                            {row.present}
                          </td>
                          <td className="px-4 py-4 text-end text-on-surface-variant">
                            {row.late}
                          </td>
                          <td className="px-4 py-4 text-end text-on-surface-variant">
                            {row.absent}
                          </td>
                          <td className="px-4 py-4 text-end text-on-surface-variant">
                            {row.excused}
                          </td>
                          <td className="px-6 py-4 text-end">
                            <span
                              className={
                                row.rate >= 85
                                  ? "inline-flex items-center rounded-full bg-secondary/10 px-2.5 py-0.5 text-xs font-medium text-secondary"
                                  : "inline-flex items-center rounded-full bg-error-container/60 px-2.5 py-0.5 text-xs font-medium text-on-error-container"
                              }
                            >
                              {row.rate}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </WorkspaceShell>
    </RequireAuth>
  );
}
