"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { useAuth } from "@/lib/auth-context";
import { fetchTeacherDashboard, type DashboardSession } from "@/lib/dashboard-operations";
import { getLocalDayRange } from "@/lib/date";
import { queryKeys } from "@/lib/query-keys";

function formatSessionDate(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusTranslationKey(
  session: DashboardSession,
): "held" | "cancelled" | "scheduled" {
  switch (session.status) {
    case "HELD":
      return "held";
    case "CANCELLED":
      return "cancelled";
    default:
      return "scheduled";
  }
}

export default function HomePage() {
  const {
    user,
    token,
    signOut,
    refreshAccessToken,
    handleUnauthorized,
  } = useAuth();
  const locale = useLocale();
  const router = useRouter();
  const todayRange = getLocalDayRange();
  const authT = useTranslations("Auth");
  const t = useTranslations("Dashboard");
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => router.replace(`/${locale}/signin`),
  });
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

  return (
    <RequireAuth>
      <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
        <aside className="fixed inset-y-0 start-0 z-20 hidden w-64 border-e border-[#e2e8f0] bg-white px-5 py-6 lg:flex lg:flex-col">
          <Link
            href={`/${locale}/home`}
            aria-label="Instrimate"
            className="inline-flex"
          >
            <Image
              src="/brand/logo-primary-transparent.png"
              alt="Instrimate"
              width={672}
              height={116}
              priority
              className="h-auto w-48"
            />
          </Link>
          <nav aria-label={t("navigation")} className="mt-10 space-y-1">
            {[
              ["overview", "/home#overview"],
              ["classes", "/home/classes"],
              ["students", "/home/students"],
              ["sessions", "/home#sessions"],
              ["account", "/home/account"],
              ...(user?.role === "ADMIN" ? [["admin", "/home/admin/users"] as [string, string]] : []),
            ].map(([label, path]) => (
              <Link
                key={label}
                href={`/${locale}${path}`}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                {t(label)}
              </Link>
            ))}
          </nav>
          <div id="account" className="mt-auto border-t border-[#e2e8f0] pt-5">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="mt-1 truncate text-xs text-[#64748b]">{user?.email}</p>
            <button
              type="button"
              disabled={logout.isPending}
              className="mt-4 rounded-lg border border-[#e2e8f0] px-3 py-2 text-sm font-medium hover:bg-[#f8fafc] disabled:opacity-60"
              onClick={() => logout.mutate()}
            >
              {logout.isPending ? "…" : authT("signoutAction")}
            </button>
          </div>
        </aside>

        <main className="lg:ms-64">
          <header className="border-b border-[#e2e8f0] bg-white px-4 py-4 sm:px-6 lg:px-10">
            <div className="mx-auto flex max-w-6xl items-center justify-between">
              <Link
                href={`/${locale}/home`}
                aria-label="Instrimate"
                className="inline-flex lg:hidden"
              >
                <Image
                  src="/brand/symbol-only-transparent.png"
                  alt="Instrimate"
                  width={169}
                  height={132}
                  priority
                  className="h-8 w-auto"
                />
              </Link>
              <nav aria-label={t("navigation")} className="flex gap-1 text-xs sm:text-sm lg:hidden">
                {[
                  ["overview", "/home#overview"],
                  ["classes", "/home/classes"],
                  ["students", "/home/students"],
                  ["sessions", "/home#sessions"],
                ].map(([label, path]) => (
                  <Link
                    key={label}
                    href={`/${locale}${path}`}
                    className="rounded-md px-2 py-2 text-[#475569]"
                  >
                    {t(label)}
                  </Link>
                ))}
              </nav>
              <p className="hidden text-sm text-[#64748b] lg:block">
                {authT("welcome", { name: user?.name ?? "" })}
              </p>
            </div>
          </header>

          <div id="overview" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
            <div>
              <p className="text-sm font-medium text-[#64748b]">{t("eyebrow")}</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                {authT("welcome", { name: user?.name ?? "" })}
              </h1>
            </div>

            {dashboard.isLoading ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-3" aria-label={t("loading")}>
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-32 animate-pulse rounded-xl border border-[#e2e8f0] bg-white" />
                ))}
              </div>
            ) : null}

            {dashboard.isError ? (
              <section role="alert" className="mt-8 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-5">
                <h2 className="font-semibold text-[#9f1239]">{t("loadErrorTitle")}</h2>
                <p className="mt-1 text-sm text-[#9f1239]">
                  {dashboard.error instanceof Error ? dashboard.error.message : t("loadError")}
                </p>
                <button
                  type="button"
                  className="mt-4 rounded-lg border border-[#fecdd3] bg-white px-4 py-2 text-sm font-medium"
                  onClick={() => dashboard.refetch()}
                >
                  {t("retry")}
                </button>
              </section>
            ) : null}

            {dashboard.data ? (
              <>
                <section id="classes" className="mt-8 grid gap-4 sm:grid-cols-3">
                  <article className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
                    <p className="text-sm font-medium text-[#64748b]">{t("activeClassCount")}</p>
                    <p className="mt-3 text-4xl font-semibold tabular-nums">{dashboard.data.activeClassCount}</p>
                    {dashboard.data.activeClassCount === 0 ? (
                      <p className="mt-3 text-sm text-[#64748b]">{t("noClasses")}</p>
                    ) : null}
                  </article>
                  <article id="students" className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
                    <p className="text-sm font-medium text-[#64748b]">{t("enrolledStudentCount")}</p>
                    <p className="mt-3 text-4xl font-semibold tabular-nums">{dashboard.data.enrolledStudentCount}</p>
                    {dashboard.data.enrolledStudentCount === 0 ? (
                      <p className="mt-3 text-sm text-[#64748b]">{t("noStudents")}</p>
                    ) : null}
                  </article>
                  <article className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
                    <p className="text-sm font-medium text-[#64748b]">{t("todaySessionCount")}</p>
                    <p className="mt-3 text-4xl font-semibold tabular-nums">{dashboard.data.todaySessions.length}</p>
                  </article>
                </section>

                {dashboard.data.activeClassCount === 0 ? (
                  <section className="mt-6 rounded-xl border border-[#dce9ff] bg-[#eff4ff] p-6">
                    <h2 className="text-lg font-semibold">{t("getStartedTitle")}</h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-[#475569]">
                      {t("getStartedDescription")}
                    </p>
                  </section>
                ) : null}

                {dashboard.data.nextSession ? (
                  <section className="mt-6 rounded-xl border border-[#dce9ff] bg-[#eff4ff] p-5">
                    <p className="text-sm font-medium text-[#475569]">{t("nextSessionTitle")}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <Link
                          href={`/${locale}/home/classes/${dashboard.data.nextSession.classId}`}
                          className="font-semibold text-indigo-700"
                        >
                          {dashboard.data.nextSession.className}
                        </Link>
                        {dashboard.data.nextSession.topic ? (
                          <p className="mt-1 text-sm text-[#475569]">
                            {dashboard.data.nextSession.topic}
                          </p>
                        ) : null}
                        <time
                          className="mt-2 block text-sm tabular-nums text-[#475569]"
                          dateTime={dashboard.data.nextSession.startsAt}
                        >
                          {formatSessionDate(dashboard.data.nextSession.startsAt, locale)}
                        </time>
                      </div>
                      <Link
                        href={`/${locale}/home/classes/${dashboard.data.nextSession.classId}/sessions/${dashboard.data.nextSession.id}`}
                        className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white"
                      >
                        {t("takeAttendance")}
                      </Link>
                    </div>
                  </section>
                ) : null}

                <section id="sessions" className="mt-8">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[#64748b]">{t("sessionsEyebrow")}</p>
                      <h2 className="mt-1 text-xl font-semibold">{t("todaySessionsTitle")}</h2>
                    </div>
                  </div>

                  {dashboard.data.todaySessions.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-[#e2e8f0] bg-white p-6">
                      <p className="font-medium">{t("noTodaySessions")}</p>
                      {dashboard.data.activeClassCount > 0 ? (
                        <p className="mt-1 text-sm text-[#64748b]">{t("noSessionsDescription")}</p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-4 xl:grid-cols-2">
                      {dashboard.data.todaySessions.map((session) => (
                        <article
                          key={session.id}
                          className="rounded-xl border border-[#e2e8f0] bg-white p-5"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <Link
                                href={`/${locale}/home/classes/${session.classId}`}
                                className="font-semibold text-indigo-700"
                              >
                                {session.className}
                              </Link>
                              {session.topic ? (
                                <p className="mt-1 text-sm text-[#64748b]">{session.topic}</p>
                              ) : null}
                            </div>
                            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-1 text-xs font-semibold text-[#475569]">
                              {t(statusTranslationKey(session))}
                            </span>
                          </div>
                          <time
                            className="mt-4 block text-sm tabular-nums text-[#475569]"
                            dateTime={session.startsAt}
                          >
                            {formatSessionDate(session.startsAt, locale)}
                            {session.endsAt
                              ? ` – ${formatSessionDate(session.endsAt, locale)}`
                              : ""}
                          </time>
                          <p className="mt-3 text-sm text-[#475569]">
                            {t("attendanceProgress", {
                              present: session.attendance.present,
                              absent: session.attendance.absent,
                              late: session.attendance.late,
                              excused: session.attendance.excused,
                              unmarked: session.attendance.unmarked,
                            })}
                          </p>
                          {session.status === "CANCELLED" ? (
                            <Link
                              href={`/${locale}/home/classes/${session.classId}`}
                              className="mt-4 inline-flex rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm font-medium"
                            >
                              {t("openClass")}
                            </Link>
                          ) : (
                            <Link
                              href={`/${locale}/home/classes/${session.classId}/sessions/${session.id}`}
                              className="mt-4 inline-flex rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm font-medium"
                            >
                              {t("takeAttendance")}
                            </Link>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <FormError message={logout.error instanceof Error ? logout.error.message : null} />
              </>
            ) : null}
          </div>
        </main>
      </div>
    </RequireAuth>
  );
}
