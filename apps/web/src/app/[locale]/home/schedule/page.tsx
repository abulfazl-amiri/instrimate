"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FormError, RequireAuth } from "@/components/auth-ui";
import {
  AddIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import {
  addDays,
  formatPeriodLabel,
  formatTimeOnly,
  getWeekDays,
  getWeekRange,
  isSameLocalDay,
  startOfDay,
} from "@/lib/date";
import { queryKeys } from "@/lib/query-keys";
import {
  createClassSession,
  fetchClasses,
  fetchClassSessions,
  type ClassSessionRecord,
} from "@/lib/roster-operations";
import { readTeacherPreferences } from "@/lib/teacher-preferences";

type ViewMode = "week" | "day";

type ScheduleEvent = ClassSessionRecord & {
  className: string;
};

const ROW_HEIGHT = 76;

function toDateTimeLocal(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function getTimezoneLabel(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(
      new Date(),
    );
    return parts.find((p) => p.type === "timeZoneName")?.value ?? "Local";
  } catch {
    return "Local";
  }
}

export default function SchedulePage() {
  const { user, token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const t = useTranslations("Schedule");
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [endsTouched, setEndsTouched] = useState(false);
  const [topicInput, setTopicInput] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const context = token
    ? { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized }
    : null;

  const weekRange = useMemo(
    () => getWeekRange(anchorDate, locale),
    [anchorDate, locale],
  );
  const days = useMemo(
    () => (viewMode === "week" ? getWeekDays(anchorDate, locale) : [anchorDate]),
    [anchorDate, locale, viewMode],
  );

  const rangeFrom =
    viewMode === "week" ? weekRange.from : startOfDay(anchorDate).toISOString();
  const rangeTo =
    viewMode === "week"
      ? weekRange.to
      : addDays(startOfDay(anchorDate), 1).toISOString();

  const classesQuery = useQuery({
    queryKey: [...queryKeys.classes(token ?? ""), "schedule-classes"],
    queryFn: () => fetchClasses(context!, { page: 1, limit: 100, sort: "name" }),
    enabled: Boolean(context),
  });

  const activeClasses = useMemo(
    () => (classesQuery.data?.items ?? []).filter((c) => c.status === "ACTIVE"),
    [classesQuery.data?.items],
  );

  const sessionsQuery = useQuery({
    queryKey: ["schedule-sessions", token ?? "", rangeFrom, rangeTo],
    queryFn: async (): Promise<ScheduleEvent[]> => {
      const classList = classesQuery.data?.items ?? [];
      if (classList.length === 0) return [];
      const results = await Promise.all(
        classList.map(async (cls) => {
          const response = await fetchClassSessions(context!, cls.id, {
            page: 1,
            limit: 100,
            from: rangeFrom,
            to: rangeTo,
          });
          return response.items.map((session) => ({
            ...session,
            className: cls.name,
          }));
        }),
      );
      return results
        .flat()
        .sort(
          (a, b) =>
            new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
        );
    },
    enabled: Boolean(context) && Boolean(classesQuery.data),
  });

  const events = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);

  const { startHour, endHour } = useMemo(() => {
    let minH = 8;
    let maxH = 20;
    for (const ev of events) {
      const s = new Date(ev.startsAt);
      minH = Math.min(minH, s.getHours());
      const e = ev.endsAt ? new Date(ev.endsAt) : new Date(s.getTime() + 60 * 60_000);
      maxH = Math.max(maxH, Math.min(23, e.getHours() + (e.getMinutes() > 0 ? 1 : 0)));
    }
    return { startHour: minH, endHour: Math.max(maxH, minH + 8) };
  }, [events]);

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour + 1 }, (_, idx) => startHour + idx),
    [startHour, endHour],
  );

  const createMutation = useMutation({
    mutationFn: () => {
      if (!context) throw new Error(t("loadError"));
      const targetClassId = selectedClassId || activeClasses[0]?.id;
      if (!targetClassId) throw new Error(t("noActiveClasses"));
      if (!startsAtInput) throw new Error(t("startsAt"));
      const startsAt = new Date(startsAtInput).toISOString();
      const endsAt = endsAtInput ? new Date(endsAtInput).toISOString() : null;
      return createClassSession(context, {
        classId: targetClassId,
        startsAt,
        endsAt,
        topic: topicInput.trim() || null,
        status: "SCHEDULED",
      });
    },
    onSuccess: async () => {
      setModalOpen(false);
      setFormError("");
      setNotice(t("sessionCreated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["schedule-sessions"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.teacherDashboard(token ?? "") }),
      ]);
    },
    onError: (err) =>
      setFormError(err instanceof Error ? err.message : t("loadError")),
  });

  function openNewSessionModal() {
    const prefs = readTeacherPreferences(user?.id);
    const defaultStart = new Date();
    defaultStart.setMinutes(0, 0, 0);
    defaultStart.setHours(Math.max(9, defaultStart.getHours() + 1));
    const defaultEnd = new Date(
      defaultStart.getTime() + prefs.defaultSessionDurationMinutes * 60_000,
    );

    setSelectedClassId(activeClasses[0]?.id ?? "");
    setStartsAtInput(toDateTimeLocal(defaultStart));
    setEndsAtInput(toDateTimeLocal(defaultEnd));
    setEndsTouched(false);
    setTopicInput("");
    setFormError("");
    setModalOpen(true);
  }

  function handleStartChange(value: string) {
    setStartsAtInput(value);
    if (!endsTouched && value) {
      const start = new Date(value);
      if (Number.isFinite(start.getTime())) {
        const prefs = readTeacherPreferences(user?.id);
        const end = new Date(
          start.getTime() + prefs.defaultSessionDurationMinutes * 60_000,
        );
        setEndsAtInput(toDateTimeLocal(end));
      }
    }
  }

  function shiftPeriod(direction: -1 | 1) {
    setAnchorDate((current) =>
      addDays(current, direction * (viewMode === "week" ? 7 : 1)),
    );
  }

  const periodLabel =
    viewMode === "week"
      ? formatPeriodLabel(
          weekRange.start,
          addDays(weekRange.start, 6),
          "weekly",
          locale,
        )
      : formatPeriodLabel(anchorDate, anchorDate, "daily", locale);

  const today = new Date();
  const nowMinutesFromStart =
    (today.getHours() - startHour) * 60 + today.getMinutes();
  const totalGridMinutes = hours.length * 60;
  const nowTopPx = (nowMinutesFromStart / 60) * ROW_HEIGHT;

  const weekdayFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
        calendar: locale === "fa" ? "persian" : "gregory",
        weekday: "short",
      }),
    [locale],
  );
  const dayNumberFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
        calendar: locale === "fa" ? "persian" : "gregory",
        day: "numeric",
      }),
    [locale],
  );

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="flex min-h-screen flex-col bg-surface">
          {/* Top Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/50 bg-surface px-6 pb-6 pt-8 sm:px-10">
            <div className="flex flex-wrap items-baseline gap-4">
              <h1 className="font-headline text-3xl font-semibold tracking-tight text-on-surface">
                {t("title")}
              </h1>
              <span className="text-sm font-medium text-on-surface-variant tabular-nums">
                {periodLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Date Navigation */}
              <div className="flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest p-1">
                <button
                  type="button"
                  aria-label={t("previousPeriod")}
                  onClick={() => shiftPeriod(-1)}
                  className="rounded p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                >
                  <ChevronLeftIcon className="h-4 w-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate(startOfDay(new Date()))}
                  className="rounded px-3 py-1 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  {t("today")}
                </button>
                <button
                  type="button"
                  aria-label={t("nextPeriod")}
                  onClick={() => shiftPeriod(1)}
                  className="rounded p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                >
                  <ChevronRightIcon className="h-4 w-4 rtl:rotate-180" />
                </button>
              </div>

              {/* Week / Day Toggle */}
              <div
                role="group"
                aria-label={t("title")}
                className="inline-flex items-center rounded-lg border border-outline-variant/70 bg-surface-container-low p-1"
              >
                {(["week", "day"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={
                      viewMode === mode
                        ? "rounded bg-surface-container-lowest px-4 py-1.5 text-xs font-semibold text-on-surface shadow-xs transition-all"
                        : "rounded px-4 py-1.5 text-xs font-medium text-on-surface-variant transition-all hover:text-on-surface"
                    }
                  >
                    {t(mode)}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={activeClasses.length === 0}
                onClick={openNewSessionModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-on-primary-fixed-variant disabled:opacity-40"
              >
                <AddIcon className="h-4 w-4" />
                <span>{t("newSession")}</span>
              </button>
            </div>
          </header>

          <div className="flex-1 px-6 py-6 sm:px-10 sm:py-8">
            {notice ? (
              <p
                role="status"
                className="mb-4 rounded-lg border border-secondary/30 bg-secondary-container/40 px-4 py-2.5 text-xs font-medium text-on-secondary-container"
              >
                {notice}
              </p>
            ) : null}

            {classesQuery.isError || sessionsQuery.isError ? (
              <section
                role="alert"
                className="mb-6 rounded-xl border border-error/25 bg-error-container/50 p-5"
              >
                <FormError
                  message={
                    (classesQuery.error instanceof Error
                      ? classesQuery.error.message
                      : null) ??
                    (sessionsQuery.error instanceof Error
                      ? sessionsQuery.error.message
                      : t("loadError"))
                  }
                />
                <button
                  type="button"
                  onClick={() => {
                    classesQuery.refetch();
                    sessionsQuery.refetch();
                  }}
                  className="mt-3 text-sm font-medium underline"
                >
                  {t("retry")}
                </button>
              </section>
            ) : null}

            {classesQuery.isLoading || sessionsQuery.isLoading ? (
              <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-8 text-sm text-on-surface-variant">
                {t("loading")}
              </div>
            ) : (
              <div className="mx-auto max-w-[1440px] overflow-x-auto rounded-xl border border-outline-variant/80 bg-surface-container-lowest shadow-[0_1px_3px_0_rgba(15,23,42,0.03)]">
                <div
                  className={
                    viewMode === "week" ? "min-w-[840px]" : "min-w-[420px]"
                  }
                >
                  {/* Days Header Row */}
                  <div
                    className={
                      viewMode === "week"
                        ? "grid grid-cols-[76px_repeat(7,minmax(0,1fr))] border-b border-outline-variant/60 bg-surface-container-low/40"
                        : "grid grid-cols-[76px_minmax(0,1fr)] border-b border-outline-variant/60 bg-surface-container-low/40"
                    }
                  >
                    <div className="px-3 py-4 text-end text-[11px] font-medium uppercase tracking-wider text-on-surface-variant/70">
                      {getTimezoneLabel()}
                    </div>
                    {days.map((day) => {
                      const isToday = isSameLocalDay(day, today);
                      return (
                        <div
                          key={day.toISOString()}
                          className={`border-s border-outline-variant/50 px-3 py-3.5 text-center ${
                            isToday ? "bg-secondary-container/20" : ""
                          }`}
                        >
                          <div
                            className={`text-[11px] font-semibold uppercase tracking-wider ${
                              isToday ? "text-secondary" : "text-on-surface-variant"
                            }`}
                          >
                            {weekdayFormatter.format(day)}
                          </div>
                          {isToday ? (
                            <div className="mt-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-on-secondary tabular-nums">
                              {dayNumberFormatter.format(day)}
                            </div>
                          ) : (
                            <div className="mt-1 text-base font-semibold text-on-surface tabular-nums">
                              {dayNumberFormatter.format(day)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Time Grid Body */}
                  <div
                    className={
                      viewMode === "week"
                        ? "relative grid grid-cols-[76px_repeat(7,minmax(0,1fr))]"
                        : "relative grid grid-cols-[76px_minmax(0,1fr)]"
                    }
                  >
                    {/* Time Labels Column */}
                    <div className="flex flex-col pe-3 text-end text-xs font-medium text-on-surface-variant/80 tabular-nums">
                      {hours.map((hour) => (
                        <div key={hour} style={{ height: `${ROW_HEIGHT}px` }} className="pt-2">
                          {`${String(hour).padStart(2, "0")}:00`}
                        </div>
                      ))}
                    </div>

                    {/* Day Columns */}
                    {days.map((day) => {
                      const isToday = isSameLocalDay(day, today);
                      const dayEvents = events.filter((ev) =>
                        isSameLocalDay(new Date(ev.startsAt), day),
                      );

                      return (
                        <div
                          key={day.toISOString()}
                          className={`relative border-s border-outline-variant/50 ${
                            isToday ? "bg-secondary-container/10" : ""
                          }`}
                        >
                          {hours.map((hour, idx) => (
                            <div
                              key={hour}
                              style={{ height: `${ROW_HEIGHT}px` }}
                              className={
                                idx < hours.length - 1
                                  ? "border-b border-outline-variant/30"
                                  : ""
                              }
                            />
                          ))}

                          {/* Current Time Indicator */}
                          {isToday &&
                          nowMinutesFromStart >= 0 &&
                          nowMinutesFromStart <= totalGridMinutes ? (
                            <div
                              style={{ top: `${nowTopPx}px` }}
                              className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                            >
                              <div className="-ms-1 h-2 w-2 rounded-full bg-secondary" />
                              <div className="h-[1.5px] flex-1 bg-secondary" />
                            </div>
                          ) : null}

                          {/* Scheduled Session Blocks */}
                          {dayEvents.map((ev) => {
                            const start = new Date(ev.startsAt);
                            const end = ev.endsAt
                              ? new Date(ev.endsAt)
                              : new Date(start.getTime() + 60 * 60_000);
                            const startMin =
                              (start.getHours() - startHour) * 60 + start.getMinutes();
                            const durationMin = Math.max(
                              35,
                              Math.round((end.getTime() - start.getTime()) / 60_000),
                            );
                            const topPx = Math.max(4, (startMin / 60) * ROW_HEIGHT);
                            const heightPx = Math.max(
                              56,
                              (durationMin / 60) * ROW_HEIGHT - 6,
                            );

                            const isCancelled = ev.status === "CANCELLED";
                            const isHeld = ev.status === "HELD";
                            const href = isCancelled
                              ? `/${locale}/home/classes/${ev.classId}`
                              : `/${locale}/home/classes/${ev.classId}/sessions/${ev.id}`;

                            return (
                              <Link
                                key={ev.id}
                                href={href}
                                style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                                className={`group absolute inset-x-1.5 flex flex-col justify-between overflow-hidden rounded-lg border p-2.5 text-start transition-all ${
                                  isCancelled
                                    ? "border-error/30 bg-error-container/30 opacity-75"
                                    : isToday
                                      ? "border-secondary/45 bg-surface-container-lowest shadow-xs hover:border-secondary"
                                      : "border-outline-variant/80 bg-surface-container-low/75 hover:border-secondary/60 hover:bg-surface-container-low"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="truncate text-xs font-semibold leading-snug text-on-surface group-hover:text-secondary">
                                      {ev.className}
                                    </span>
                                    <span
                                      title={
                                        isHeld
                                          ? t("statusCompleted")
                                          : isCancelled
                                            ? t("statusCancelled")
                                            : t("statusScheduled")
                                      }
                                      className={
                                        isHeld
                                          ? "h-2 w-2 shrink-0 rounded-full bg-on-tertiary-container"
                                          : isCancelled
                                            ? "h-2 w-2 shrink-0 rounded-full bg-error"
                                            : "h-2 w-2 shrink-0 rounded-full bg-secondary"
                                      }
                                    />
                                  </div>
                                  <p className="mt-0.5 truncate text-[11px] tabular-nums text-on-surface-variant">
                                    {formatTimeOnly(ev.startsAt, locale)}
                                    {ev.endsAt
                                      ? ` – ${formatTimeOnly(ev.endsAt, locale)}`
                                      : ""}
                                  </p>
                                </div>
                                {ev.topic ? (
                                  <p className="truncate text-[11px] text-on-surface-variant">
                                    {ev.topic}
                                  </p>
                                ) : null}
                              </Link>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {!classesQuery.isLoading && !sessionsQuery.isLoading && events.length === 0 ? (
              <p className="mt-4 text-center text-xs text-on-surface-variant">
                {viewMode === "week" ? t("noSessionsWeek") : t("noSessionsDay")}
              </p>
            ) : null}
          </div>
        </div>

        {/* Tier 3 New Session Modal */}
        {modalOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/20 p-4 backdrop-blur-sm"
            onClick={(event) => {
              if (event.target === event.currentTarget) setModalOpen(false);
            }}
          >
            <div className="w-full max-w-md space-y-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {t("newSession")}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={t("cancel")}
                  className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>

              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setFormError("");
                  createMutation.mutate();
                }}
              >
                <FormError message={formError} />
                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("selectClass")}</span>
                  <select
                    value={selectedClassId}
                    onChange={(event) => setSelectedClassId(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  >
                    {activeClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("startsAt")}</span>
                  <input
                    type="datetime-local"
                    required
                    value={startsAtInput}
                    onChange={(event) => handleStartChange(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("endsAt")}</span>
                  <input
                    type="datetime-local"
                    value={endsAtInput}
                    onChange={(event) => {
                      setEndsTouched(true);
                      setEndsAtInput(event.target.value);
                    }}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-on-surface-variant">
                  <span>{t("topic")}</span>
                  <input
                    value={topicInput}
                    maxLength={200}
                    placeholder={t("topicPlaceholder")}
                    onChange={(event) => setTopicInput(event.target.value)}
                    className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </label>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-10 rounded-lg border border-outline-variant px-4 text-sm font-medium text-on-surface-variant hover:bg-surface-container-low"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="h-10 rounded-lg bg-secondary px-5 text-sm font-medium text-on-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-60"
                  >
                    {createMutation.isPending ? t("saving") : t("saveSession")}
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
