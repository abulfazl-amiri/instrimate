"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  ArrowBackIcon,
  ArrowForwardIcon,
  CheckIcon,
  PlayCircleIcon,
  SchoolIcon,
  ShieldCheckIcon,
} from "@/components/icons";

type AttendanceStatus = "present" | "late" | "absent";
type SaveState = "ready" | "unsaved" | "saved";

type DemoStudent = {
  id: string;
  nameKey: "s1Name" | "s2Name" | "s3Name" | "s4Name" | "s5Name";
  initialsKey: "s1Initials" | "s2Initials" | "s3Initials" | "s4Initials" | "s5Initials";
  metaKey: "s1Meta" | "s2Meta" | "s3Meta" | "s4Meta" | "s5Meta";
};

const DEMO_STUDENTS: DemoStudent[] = [
  { id: "s1", nameKey: "s1Name", initialsKey: "s1Initials", metaKey: "s1Meta" },
  { id: "s2", nameKey: "s2Name", initialsKey: "s2Initials", metaKey: "s2Meta" },
  { id: "s3", nameKey: "s3Name", initialsKey: "s3Initials", metaKey: "s3Meta" },
  { id: "s4", nameKey: "s4Name", initialsKey: "s4Initials", metaKey: "s4Meta" },
  { id: "s5", nameKey: "s5Name", initialsKey: "s5Initials", metaKey: "s5Meta" },
];

const INITIAL_ROLL_CALL: Record<string, AttendanceStatus> = {
  s1: "present",
  s2: "present",
  s3: "late",
  s4: "present",
  s5: "absent",
};

export function HeroAttendanceDemo() {
  const locale = useLocale();
  const t = useTranslations("Landing");
  const isRtl = locale === "fa";

  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>(INITIAL_ROLL_CALL);
  const [saveState, setSaveState] = useState<SaveState>("ready");

  const presentRate = useMemo(() => {
    const total = DEMO_STUDENTS.length;
    const presentCount = DEMO_STUDENTS.filter((student) => attendance[student.id] === "present").length;
    return Math.round((presentCount / total) * 100);
  }, [attendance]);

  const handleStatusChange = (studentId: string, nextStatus: AttendanceStatus) => {
    setAttendance((prev) => ({ ...prev, [studentId]: nextStatus }));
    setSaveState("unsaved");
  };

  const handleMarkAllPresent = () => {
    const nextState: Record<string, AttendanceStatus> = {};
    for (const student of DEMO_STUDENTS) {
      nextState[student.id] = "present";
    }
    setAttendance(nextState);
    setSaveState("unsaved");
  };

  const handleSaveSession = () => {
    setSaveState("saved");
  };

  const DirectionArrow = isRtl ? ArrowBackIcon : ArrowForwardIcon;

  return (
    <section className="relative mx-auto flex w-full max-w-7xl flex-col items-center px-4 pt-10 pb-14 sm:px-8 sm:pt-14 sm:pb-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-6 -z-10 h-80 w-80 max-w-full rounded-full bg-secondary-container/25 blur-3xl sm:h-96 sm:w-96"
      />

      <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-secondary/15 bg-surface-container-low px-4 py-1.5 text-xs font-semibold text-on-surface-variant shadow-xs sm:text-sm">
        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-secondary" />
        <span>{t("eyebrow")}</span>
      </p>

      <h1 className="max-w-4xl text-center font-headline text-[clamp(2.15rem,4.5vw,3.35rem)] leading-[1.14] font-bold tracking-tight text-balance text-on-surface">
        {t("heroTitle")}
      </h1>

      <p className="mt-5 max-w-2xl text-center text-base leading-relaxed text-on-surface-variant sm:text-lg">
        {t("heroDescription")}
      </p>

      <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
        <Link
          href={`/${locale}/signup`}
          className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-container px-6 text-sm font-semibold whitespace-nowrap text-on-primary shadow-sm transition-colors hover:bg-inverse-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:w-auto"
        >
          <span>{t("primaryAction")}</span>
          <DirectionArrow className="h-4 w-4" />
        </Link>
        <a
          href="#interactive-showcase"
          className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-outline-variant/35 bg-surface-container-lowest px-6 text-sm font-semibold whitespace-nowrap text-on-surface shadow-xs transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:w-auto"
        >
          <PlayCircleIcon className="h-4 w-4 text-secondary" />
          <span>{t("secondaryAction")}</span>
        </a>
      </div>

      <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-center text-xs font-medium text-on-surface-variant sm:text-sm">
        <ShieldCheckIcon className="h-4 w-4 shrink-0 text-secondary" />
        <span>{t("heroNote")}</span>
      </p>

      <div
        id="interactive-demo"
        aria-label={t("previewDescription")}
        className="mt-10 w-full max-w-5xl rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-[0_20px_50px_-28px_rgba(11,28,48,0.18)] sm:p-6"
      >
        {/* Workspace Header Strip */}
        <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/20 pb-5 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-container-high font-headline text-sm font-bold text-on-surface">
              {t("demoTeacherInitials")}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-headline text-base font-semibold text-on-surface">
                  {t("demoTeacherName")}
                </span>
                <span className="rounded-full bg-secondary-container/60 px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container">
                  {t("demoActiveSession")}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-on-surface-variant sm:text-sm">
                {t("demoTermMeta")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container-low px-3 py-2 text-center sm:px-4">
              <span className="font-headline text-lg font-bold tabular-nums text-on-surface">
                {t("demoActiveBatchesCount")}
              </span>
              <span className="text-[11px] font-medium text-on-surface-variant sm:text-xs">
                {t("demoActiveBatchesLabel")}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container-low px-3 py-2 text-center sm:px-4">
              <span className="font-headline text-lg font-bold tabular-nums text-on-surface">
                {t("demoTotalLearnersCount")}
              </span>
              <span className="text-[11px] font-medium text-on-surface-variant sm:text-xs">
                {t("demoTotalLearnersLabel")}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl bg-secondary-container/35 px-3 py-2 text-center sm:px-4">
              <span className="font-headline text-lg font-bold tabular-nums text-secondary">
                {presentRate}%
              </span>
              <span className="text-[11px] font-medium text-on-secondary-container sm:text-xs">
                {t("demoTodaysRateLabel")}
              </span>
            </div>
          </div>
        </div>

        {/* Active Batches Row */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-secondary/20 bg-surface-container-low p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold tracking-wider text-secondary uppercase">
                  {t("demoBatch1Badge")}
                </span>
                <h2 className="mt-0.5 truncate font-headline text-base font-semibold text-on-surface">
                  {t("demoBatch1Title")}
                </h2>
                <p className="mt-0.5 text-xs text-on-surface-variant">{t("demoBatch1Schedule")}</p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-lowest text-secondary shadow-xs">
                <SchoolIcon className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-on-surface-variant">{t("demoBatchProgressLabel")}</span>
                <span className="font-semibold tabular-nums text-on-surface">
                  {t("demoBatch1Progress")}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div className="h-full w-[68%] rounded-full bg-secondary" />
              </div>
            </div>
          </div>

          <div className="hidden flex-col justify-between gap-3 rounded-xl border border-outline-variant/25 bg-surface-container-lowest p-4 md:flex">
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                {t("demoBatch2Badge")}
              </span>
              <h2 className="mt-0.5 truncate font-headline text-base font-semibold text-on-surface">
                {t("demoBatch2Title")}
              </h2>
              <p className="mt-0.5 text-xs text-on-surface-variant">{t("demoBatch2Schedule")}</p>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-on-surface-variant">{t("demoBatchProgressLabel")}</span>
                <span className="font-semibold tabular-nums text-on-surface">
                  {t("demoBatch2Progress")}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div className="h-full w-[45%] rounded-full bg-on-surface-variant/75" />
              </div>
            </div>
          </div>

          <div className="hidden flex-col justify-between gap-3 rounded-xl border border-outline-variant/25 bg-surface-container-lowest p-4 md:flex">
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                {t("demoBatch3Badge")}
              </span>
              <h2 className="mt-0.5 truncate font-headline text-base font-semibold text-on-surface">
                {t("demoBatch3Title")}
              </h2>
              <p className="mt-0.5 text-xs text-on-surface-variant">{t("demoBatch3Schedule")}</p>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-on-surface-variant">{t("demoBatchProgressLabel")}</span>
                <span className="font-semibold tabular-nums text-on-surface">
                  {t("demoBatch3Progress")}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div className="h-full w-[82%] rounded-full bg-secondary-fixed-dim" />
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Roll Call Matrix */}
        <div className="mt-4 rounded-xl border border-outline-variant/20 bg-surface-container-low p-3.5 sm:p-5">
          <div className="flex flex-col justify-between gap-3 pb-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-headline text-base font-semibold text-on-surface">
                {t("demoAttendanceHeading")}
              </h3>
              <p className="text-xs text-on-surface-variant sm:text-sm">
                {t("demoAttendanceSubheading")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-3 text-xs font-semibold whitespace-nowrap text-on-surface shadow-xs transition-colors hover:bg-surface-container-high"
              >
                {t("demoMarkAllPresent")}
              </button>
              <button
                type="button"
                onClick={handleSaveSession}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-secondary px-3.5 text-xs font-semibold whitespace-nowrap text-on-secondary shadow-xs transition-colors hover:bg-on-secondary-container"
              >
                <CheckIcon className="h-3.5 w-3.5" />
                <span>{t("demoSaveSession")}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {DEMO_STUDENTS.map((student) => {
              const current = attendance[student.id];
              return (
                <div
                  key={student.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant/15 bg-surface-container-lowest px-3 py-2.5 transition-colors hover:border-outline-variant/35"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-xs font-bold text-on-surface">
                      {t(`demoStudents.${student.initialsKey}`)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-on-surface">
                        {t(`demoStudents.${student.nameKey}`)}
                      </p>
                      <p className="truncate text-xs text-on-surface-variant">
                        {t(`demoStudents.${student.metaKey}`)}
                      </p>
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label={t(`demoStudents.${student.nameKey}`)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-container-low p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={current === "present"}
                      onClick={() => handleStatusChange(student.id, "present")}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 ${
                        current === "present"
                          ? "bg-tertiary-fixed text-on-tertiary-fixed shadow-xs"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className="sm:hidden">{t("demoShortPresent")}</span>
                      <span className="hidden sm:inline">{t("demoStatusPresent")}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={current === "late"}
                      onClick={() => handleStatusChange(student.id, "late")}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 ${
                        current === "late"
                          ? "bg-amber-100 text-amber-900 shadow-xs"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className="sm:hidden">{t("demoShortLate")}</span>
                      <span className="hidden sm:inline">{t("demoStatusLate")}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={current === "absent"}
                      onClick={() => handleStatusChange(student.id, "absent")}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 ${
                        current === "absent"
                          ? "bg-error-container text-on-error-container shadow-xs"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className="sm:hidden">{t("demoShortAbsent")}</span>
                      <span className="hidden sm:inline">{t("demoStatusAbsent")}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <span
              className={`font-medium ${
                saveState === "saved" ? "text-secondary" : "text-on-surface-variant"
              }`}
            >
              {saveState === "ready"
                ? t("demoReadyToSave")
                : saveState === "unsaved"
                  ? t("demoUnsavedChanges")
                  : t("demoSavedJustNow")}
            </span>
            <span className="font-semibold tabular-nums text-secondary">{presentRate}%</span>
          </div>
        </div>
      </div>
    </section>
  );
}
