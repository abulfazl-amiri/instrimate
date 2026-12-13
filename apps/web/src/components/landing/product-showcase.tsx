"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { CalendarIcon, CheckCircleIcon, PlayCircleIcon } from "@/components/icons";

type ShowcaseTab = "matrix" | "student" | "syllabus";
type CellStatus = "P" | "L" | "A";
type MilestoneStatus = "done" | "inProgress" | "scheduled";

type MatrixRow = {
  id: string;
  nameKey: "s1Name" | "s2Name" | "s3Name" | "s4Name";
  initialsKey: "s1Initials" | "s2Initials" | "s3Initials" | "s4Initials";
  statuses: CellStatus[];
};

const INITIAL_MATRIX: MatrixRow[] = [
  { id: "m1", nameKey: "s1Name", initialsKey: "s1Initials", statuses: ["P", "P", "P", "P", "P"] },
  { id: "m2", nameKey: "s2Name", initialsKey: "s2Initials", statuses: ["P", "P", "L", "P", "P"] },
  { id: "m3", nameKey: "s3Name", initialsKey: "s3Initials", statuses: ["P", "L", "P", "P", "P"] },
  { id: "m4", nameKey: "s4Name", initialsKey: "s4Initials", statuses: ["P", "P", "P", "A", "P"] },
];

const WEEK_RATES = [100, 100, 100, 80, 100, 100, 65, 100];

const INITIAL_MILESTONES: Array<{
  id: string;
  labelKey: "u1" | "u2" | "u3" | "u4" | "u5";
  status: MilestoneStatus;
}> = [
  { id: "u1", labelKey: "u1", status: "done" },
  { id: "u2", labelKey: "u2", status: "done" },
  { id: "u3", labelKey: "u3", status: "inProgress" },
  { id: "u4", labelKey: "u4", status: "scheduled" },
  { id: "u5", labelKey: "u5", status: "scheduled" },
];

function nextCellStatus(current: CellStatus): CellStatus {
  if (current === "P") return "L";
  if (current === "L") return "A";
  return "P";
}

function nextMilestoneStatus(current: MilestoneStatus): MilestoneStatus {
  if (current === "done") return "inProgress";
  if (current === "inProgress") return "scheduled";
  return "done";
}

export function ProductShowcase() {
  const t = useTranslations("Landing");
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("student");
  const [matrix, setMatrix] = useState<MatrixRow[]>(INITIAL_MATRIX);
  const [selectedWeek, setSelectedWeek] = useState<number>(7);
  const [milestones, setMilestones] = useState(INITIAL_MILESTONES);

  const days = t.raw("showcaseMatrix.days") as string[];

  const toggleMatrixCell = (rowIndex: number, dayIndex: number) => {
    setMatrix((prev) =>
      prev.map((row, rIdx) => {
        if (rIdx !== rowIndex) return row;
        const nextStatuses = row.statuses.map((cell, dIdx) =>
          dIdx === dayIndex ? nextCellStatus(cell) : cell,
        );
        return { ...row, statuses: nextStatuses };
      }),
    );
  };

  const toggleMilestone = (id: string) => {
    setMilestones((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: nextMilestoneStatus(item.status) } : item,
      ),
    );
  };

  const statusText = (code: CellStatus) => {
    if (code === "P") return t("demoShortPresent");
    if (code === "L") return t("demoShortLate");
    return t("demoShortAbsent");
  };

  return (
    <section id="interactive-showcase" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <span className="text-xs font-semibold tracking-wider text-secondary uppercase sm:text-sm">
          {t("showcaseEyebrow")}
        </span>
        <h2 className="mt-2 font-headline text-2xl font-bold tracking-tight text-balance text-on-surface sm:text-3xl lg:text-4xl">
          {t("showcaseTitle")}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant sm:text-base">
          {t("showcaseDescription")}
        </p>
      </div>

      <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm sm:p-8">
        {/* Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label={t("showcaseEyebrow")}
          className="mx-auto mb-8 flex w-full max-w-fit flex-wrap items-center justify-center gap-1 rounded-2xl bg-surface-container-low p-1.5 sm:rounded-full"
        >
          {(
            [
              { id: "matrix", label: t("showcaseTabs.matrix") },
              { id: "student", label: t("showcaseTabs.student") },
              { id: "syllabus", label: t("showcaseTabs.syllabus") },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all sm:text-sm ${
                  selected
                    ? "bg-surface-container-lowest text-on-surface shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Primary Left Panel (switches based on active tab) */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {activeTab === "matrix" ? (
              <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-4 sm:p-6">
                <div className="mb-4">
                  <h3 className="font-headline text-lg font-semibold text-on-surface">
                    {t("showcaseMatrix.title")}
                  </h3>
                  <p className="mt-1 text-xs text-on-surface-variant sm:text-sm">
                    {t("showcaseMatrix.subtitle")}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] border-separate border-spacing-y-2 text-sm">
                    <thead>
                      <tr className="text-xs font-semibold text-on-surface-variant">
                        <th className="px-2 pb-1 text-start">{t("showcaseMatrix.studentCol")}</th>
                        {days.map((day) => (
                          <th key={day} className="px-1.5 pb-1 text-center">
                            {day}
                          </th>
                        ))}
                        <th className="px-2 pb-1 text-end">{t("showcaseMatrix.rateCol")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.map((row, rIdx) => {
                        const presentCount = row.statuses.filter((s) => s === "P").length;
                        const rate = Math.round((presentCount / row.statuses.length) * 100);
                        return (
                          <tr
                            key={row.id}
                            className="rounded-xl bg-surface-container-lowest shadow-xs"
                          >
                            <td className="rounded-s-xl px-3 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-xs font-bold text-on-surface">
                                  {t(`demoStudents.${row.initialsKey}`)}
                                </span>
                                <span className="truncate font-medium text-on-surface">
                                  {t(`demoStudents.${row.nameKey}`)}
                                </span>
                              </div>
                            </td>
                            {row.statuses.map((cell, dIdx) => (
                              <td key={dIdx} className="px-1 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => toggleMatrixCell(rIdx, dIdx)}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                                    cell === "P"
                                      ? "bg-tertiary-fixed text-on-tertiary-fixed"
                                      : cell === "L"
                                        ? "bg-amber-100 text-amber-900"
                                        : "bg-error-container text-on-error-container"
                                  }`}
                                >
                                  {statusText(cell)}
                                </button>
                              </td>
                            ))}
                            <td className="rounded-e-xl px-3 py-2.5 text-end font-semibold tabular-nums text-secondary">
                              {rate}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {activeTab === "student" ? (
              <>
                <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-5 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-secondary sm:text-sm">
                      {t("showcaseStudent.badgeLabel")}
                    </span>
                    <span className="rounded-full bg-secondary-container/50 px-3 py-0.5 text-xs font-semibold text-on-secondary-container">
                      {t("showcaseStudent.statusBadge")}
                    </span>
                  </div>

                  <div className="mb-5 flex items-start gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-container font-headline text-xl font-bold text-on-primary">
                      {t("showcaseStudent.initials")}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-headline text-xl font-semibold text-on-surface">
                        {t("showcaseStudent.name")}
                      </h3>
                      <p className="mt-0.5 text-xs text-on-surface-variant sm:text-sm">
                        {t("showcaseStudent.meta")}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm">
                        <span className="tabular-nums text-on-surface-variant" dir="ltr">
                          {t("showcaseStudent.phone")}
                        </span>
                        <span className="font-semibold tabular-nums text-secondary">
                          {t("showcaseStudent.attendanceRate")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-outline-variant/15 bg-surface-container-lowest p-4">
                    <span className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      {t("showcaseStudent.noteLabel")}
                    </span>
                    <p className="mt-1.5 text-sm leading-relaxed text-on-surface">
                      &ldquo;{t("showcaseStudent.noteBody")}&rdquo;
                    </p>
                    <span className="mt-2 block text-xs text-on-surface-variant">
                      {t("showcaseStudent.noteTime")}
                    </span>
                  </div>
                </div>

                {/* 8-Week Interactive Attendance Trend */}
                <div className="rounded-xl border border-outline-variant/25 bg-surface-container-lowest p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-on-surface">
                      {t("showcaseStudent.trendTitle")}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-secondary">
                      {t("showcaseStudent.weekSelectedHint")} {WEEK_RATES[selectedWeek]}%
                    </span>
                  </div>
                  <div className="mt-4 flex h-20 items-end gap-2">
                    {WEEK_RATES.map((rate, idx) => {
                      const isSelected = selectedWeek === idx;
                      const isLow = rate < 75;
                      return (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`${t("showcaseStudent.weekLabelPrefix")} ${idx + 1}: ${rate}%`}
                          onClick={() => setSelectedWeek(idx)}
                          style={{ height: `${rate}%` }}
                          className={`flex-1 rounded-t-md transition-all ${
                            isLow
                              ? "bg-amber-200 hover:bg-amber-300"
                              : isSelected
                                ? "bg-secondary"
                                : "bg-secondary-container hover:bg-secondary/60"
                          } ${isSelected ? "ring-2 ring-primary-container ring-offset-1" : ""}`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-2 flex justify-between text-xs font-medium text-on-surface-variant">
                    <span>{t("showcaseStudent.weekLabelPrefix")} 1</span>
                    <span>{t("showcaseStudent.weekLabelPrefix")} 4</span>
                    <span>{t("showcaseStudent.weekCurrent")}</span>
                  </div>
                </div>
              </>
            ) : null}

            {activeTab === "syllabus" ? (
              <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-5 sm:p-6">
                <div className="mb-4">
                  <h3 className="font-headline text-lg font-semibold text-on-surface">
                    {t("showcaseSyllabus.title")}
                  </h3>
                  <p className="mt-1 text-xs text-on-surface-variant sm:text-sm">
                    {t("showcaseSyllabus.subtitle")}
                  </p>
                </div>
                <div className="flex flex-col gap-2.5">
                  {milestones.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleMilestone(item.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border border-outline-variant/15 bg-surface-container-lowest p-3.5 text-start transition-all hover:border-secondary/40 ${
                        item.status === "scheduled" ? "opacity-75" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.status === "done" ? (
                          <CheckCircleIcon className="h-5 w-5 shrink-0 text-secondary" />
                        ) : item.status === "inProgress" ? (
                          <PlayCircleIcon className="h-5 w-5 shrink-0 text-primary-container" />
                        ) : (
                          <CalendarIcon className="h-5 w-5 shrink-0 text-on-surface-variant" />
                        )}
                        <span className="truncate text-sm font-medium text-on-surface">
                          {t(`showcaseSyllabus.${item.labelKey}`)}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.status === "done"
                            ? "bg-tertiary-fixed/70 text-on-tertiary-fixed"
                            : item.status === "inProgress"
                              ? "bg-secondary-container/50 text-on-secondary-container"
                              : "bg-surface-container-high text-on-surface-variant"
                        }`}
                      >
                        {t(`showcaseSyllabus.${item.status}`)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Companion Panel: Live Syllabus Timeline */}
          <div className="flex flex-col gap-4 rounded-xl border border-outline-variant/20 bg-surface-container-low p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-base font-semibold text-on-surface">
                {t("showcaseSyllabus.title")}
              </h3>
              <span className="text-xs font-semibold tabular-nums text-on-surface-variant">
                {milestones.filter((m) => m.status === "done").length} / {milestones.length}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {milestones.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleMilestone(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border border-outline-variant/15 bg-surface-container-lowest p-3 text-start transition-colors hover:border-secondary/35 ${
                    item.status === "scheduled" ? "opacity-70" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {item.status === "done" ? (
                      <CheckCircleIcon className="h-4 w-4 shrink-0 text-secondary" />
                    ) : item.status === "inProgress" ? (
                      <PlayCircleIcon className="h-4 w-4 shrink-0 text-primary-container" />
                    ) : (
                      <CalendarIcon className="h-4 w-4 shrink-0 text-on-surface-variant" />
                    )}
                    <span className="truncate text-xs font-medium text-on-surface sm:text-sm">
                      {t(`showcaseSyllabus.${item.labelKey}`)}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.status === "done"
                        ? "text-secondary"
                        : item.status === "inProgress"
                          ? "bg-secondary-container/40 text-on-secondary-container"
                          : "text-on-surface-variant"
                    }`}
                  >
                    {t(`showcaseSyllabus.${item.status}`)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
