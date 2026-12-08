"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { ArrowForwardIcon, CalendarIcon } from "@/components/icons";
import { WorkspaceShell } from "@/components/workspace-shell";
import { useAuth } from "@/lib/auth-context";
import { fetchTeacherDashboard, type DashboardSession } from "@/lib/dashboard-operations";
import { formatTimeOnly, getLocalDayRange } from "@/lib/date";
import { queryKeys } from "@/lib/query-keys";

function formatHeaderDate(locale: string): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

function getGreetingKey(): "greetingMorning" | "greetingAfternoon" | "greetingEvening" {
  const hour = new Date().getHours();
  if (hour < 12) return "greetingMorning";
  if (hour < 17) return "greetingAfternoon";
  return "greetingEvening";
}

function sessionTimeRange(session: DashboardSession, locale: string): string {
  const start = formatTimeOnly(session.startsAt, locale);
  if (!session.endsAt) return start;
  return `${start} – ${formatTimeOnly(session.endsAt, locale)}`;
}

export default function HomePage() {
  const { user, token, refreshAccessToken, handleUnauthorized } = useAuth();
  const locale = useLocale();
  const todayRange = getLocalDayRange();
  const t = useTranslations("Dashboard");

  const dashboard = useQuery({
    queryKey: queryKeys.teacherDashboard(token ?? "", todayRange.from, todayRange.to),
    queryFn: () =>
      fetchTeacherDashboard(
        token!,
        todayRange,
        refreshAccessToken,
        handleUnauthorized,
      ),
    enabled: Boolean(token),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const data = dashboard.data;
  const todaySessions = data?.todaySessions ?? [];
  const completedCount = todaySessions.filter((s) => s.status === "HELD").length;
  const upcomingCount = todaySessions.filter((s) => s.status === "SCHEDULED").length;
  const pendingRollCalls = todaySessions
    .filter((s) => s.status !== "CANCELLED")
    .reduce((sum, s) => sum + s.attendance.unmarked, 0);

  const nextActionSession =
    data?.nextSession ??
    todaySessions.find((s) => s.status !== "CANCELLED" && s.attendance.unmarked > 0) ??
    todaySessions.find((s) => s.status !== "CANCELLED") ??
    null;

  const rollCallHref = nextActionSession
    ? `/${locale}/home/classes/${nextActionSession.classId}/sessions/${nextActionSession.id}`
    : `/${locale}/home/classes`;

  const greetingKey = getGreetingKey();

  return (
    <RequireAuth>
      <WorkspaceShell>
        <div className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-8 sm:px-10 lg:px-12 lg:py-12">
          {/* Greeting Header & Primary CTA */}
          <header className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-2">
              <span className="font-label text-sm font-medium text-on-surface-variant">
                {formatHeaderDate(locale)}
              </span>
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                {t(greetingKey, { name: user?.name ?? "" })}
              </h1>
              <p className="font-body text-base text-on-surface-variant">
                {todaySessions.length === 0
                  ? t("todaySummaryEmpty")
                  : data?.nextSession
                    ? t("todaySummaryWithNext", {
                        count: todaySessions.length,
                        time: formatTimeOnly(data.nextSession.startsAt, locale),
                      })
                    : t("todaySummary", { count: todaySessions.length })}
              </p>
            </div>
            <div className="shrink-0">
              <Link
                href={rollCallHref}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-inverse-surface"
              >
                <span>{t("takeRollCall")}</span>
                <ArrowForwardIcon className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </div>
          </header>

          {dashboard.isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3" aria-label={t("loading")}>
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-32 animate-pulse rounded-xl border border-outline-variant/60 bg-surface-container-lowest"
                />
              ))}
            </div>
          ) : null}

          {dashboard.isError ? (
            <section
              role="alert"
              className="rounded-xl border border-error/25 bg-error-container/50 p-6"
            >
              <h2 className="font-headline text-base font-semibold text-on-error-container">
                {t("loadErrorTitle")}
              </h2>
              <FormError
                message={
                  dashboard.error instanceof Error ? dashboard.error.message : t("loadError")
                }
              />
              <button
                type="button"
                onClick={() => dashboard.refetch()}
                className="mt-4 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-low"
              >
                {t("retry")}
              </button>
            </section>
          ) : null}

          {data ? (
            <>
              {/* 3 Minimal Summary Stat Cards */}
              <section className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <article className="flex flex-col gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-[0_1px_4px_rgba(11,28,48,0.04)]">
                  <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    {t("lessonsToday")}
                  </span>
                  <span className="font-headline text-4xl font-bold leading-tight text-on-surface tabular-nums">
                    {todaySessions.length}
                  </span>
                  <span className="font-body text-sm text-on-surface-variant tabular-nums">
                    {t("lessonsBreakdown", {
                      completed: completedCount,
                      upcoming: upcomingCount,
                    })}
                  </span>
                </article>

                <article className="flex flex-col gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-[0_1px_4px_rgba(11,28,48,0.04)]">
                  <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    {t("enrolledStudentCount")}
                  </span>
                  <span className="font-headline text-4xl font-bold leading-tight text-on-surface tabular-nums">
                    {data.enrolledStudentCount}
                  </span>
                  <span className="font-body text-sm text-on-surface-variant tabular-nums">
                    {t("activeClassesSummary", { count: data.activeClassCount })}
                  </span>
                </article>

                <article className="flex flex-col gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-[0_1px_4px_rgba(11,28,48,0.04)]">
                  <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    {t("pendingRollCalls")}
                  </span>
                  <span className="font-headline text-4xl font-bold leading-tight text-on-surface tabular-nums">
                    {pendingRollCalls}
                  </span>
                  <span className="font-body text-sm text-on-surface-variant">
                    {t("pendingRollCallsHint")}
                  </span>
                </article>
              </section>

              {data.activeClassCount === 0 ? (
                <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-outline-variant/70 bg-surface-container-low/70 p-6 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-headline text-lg font-semibold text-on-surface">
                      {t("getStartedTitle")}
                    </h2>
                    <p className="mt-1 max-w-xl text-sm leading-6 text-on-surface-variant">
                      {t("getStartedDescription")}
                    </p>
                  </div>
                  <Link
                    href={`/${locale}/home/classes`}
                    className="shrink-0 rounded-lg bg-secondary px-4 py-2.5 text-sm font-medium text-on-secondary transition-colors hover:bg-on-secondary-fixed-variant"
                  >
                    {t("classes")}
                  </Link>
                </section>
              ) : null}

              {/* Focused Today's Schedule List */}
              <section className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-xl font-bold tracking-tight text-on-surface">
                    {t("todaySessionsTitle")}
                  </h2>
                  <Link
                    href={`/${locale}/home/schedule`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-on-secondary-fixed-variant"
                  >
                    <CalendarIcon className="h-4 w-4" />
                    <span>{t("schedule")}</span>
                  </Link>
                </div>

                {todaySessions.length === 0 ? (
                  <div className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-8 shadow-[0_1px_4px_rgba(11,28,48,0.04)]">
                    <p className="font-headline text-base font-semibold text-on-surface">
                      {t("noTodaySessions")}
                    </p>
                    {data.activeClassCount > 0 ? (
                      <p className="mt-1 text-sm text-on-surface-variant">
                        {t("noSessionsDescription")}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="divide-y divide-surface-container-low overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_1px_4px_rgba(11,28,48,0.04)]">
                    {todaySessions.map((session) => {
                      const isNext = data.nextSession?.id === session.id;
                      const isHeld = session.status === "HELD";
                      const isCancelled = session.status === "CANCELLED";
                      const href = isCancelled
                        ? `/${locale}/home/classes/${session.classId}`
                        : `/${locale}/home/classes/${session.classId}/sessions/${session.id}`;

                      return (
                        <Link
                          key={session.id}
                          href={href}
                          className={
                            isNext
                              ? "flex flex-col justify-between gap-3 bg-surface-container-low/50 px-6 py-5 transition-colors hover:bg-surface-container-low sm:flex-row sm:items-center sm:gap-6 sm:px-7"
                              : "flex flex-col justify-between gap-3 px-6 py-5 transition-colors hover:bg-surface-container-low/40 sm:flex-row sm:items-center sm:gap-6 sm:px-7"
                          }
                        >
                          <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-8">
                            <time
                              dateTime={session.startsAt}
                              className={`shrink-0 font-label text-sm tabular-nums sm:w-40 ${
                                isNext
                                  ? "font-semibold text-on-surface"
                                  : "font-medium text-on-surface-variant"
                              }`}
                            >
                              {sessionTimeRange(session, locale)}
                            </time>
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate font-headline text-base font-semibold text-on-surface">
                                {session.className}
                              </span>
                              <span className="truncate font-body text-sm text-on-surface-variant">
                                {session.topic ? `${session.topic} · ` : ""}
                                {t("studentsCount", {
                                  count: session.attendance.enrolled,
                                })}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={
                                isNext
                                  ? "h-2 w-2 rounded-full bg-secondary"
                                  : isHeld
                                    ? "h-2 w-2 rounded-full bg-on-tertiary-container"
                                    : isCancelled
                                      ? "h-2 w-2 rounded-full bg-error"
                                      : "h-2 w-2 rounded-full bg-primary-fixed-dim"
                              }
                            />
                            <span
                              className={
                                isNext
                                  ? "font-label text-sm font-semibold text-secondary"
                                  : isCancelled
                                    ? "font-label text-sm font-medium text-error"
                                    : "font-label text-sm font-medium text-on-surface-variant"
                              }
                            >
                              {isNext
                                ? t("nextUp")
                                : isHeld
                                  ? t("held")
                                  : isCancelled
                                    ? t("cancelled")
                                    : t("scheduled")}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </WorkspaceShell>
    </RequireAuth>
  );
}
