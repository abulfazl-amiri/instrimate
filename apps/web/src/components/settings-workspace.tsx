"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { WorkspaceShell } from "@/components/workspace-shell";
import {
  changeMyPassword,
  fetchMySessions,
  revokeSession,
  revokeSessions,
  type DeviceSession,
} from "@/lib/account-operations";
import { authRequest } from "@/lib/auth-api";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  getDefaultTeacherPreferences,
  readTeacherPreferences,
  writeTeacherPreferences,
  type SessionDurationMinutes,
} from "@/lib/teacher-preferences";
import { useUpdateCurrentUser } from "@/lib/user-mutations";

const TIMEZONE_OPTIONS = [
  "Asia/Tehran",
  "Asia/Kuala_Lumpur",
  "Asia/Singapore",
  "Asia/Dubai",
  "Asia/Tokyo",
  "Europe/London",
  "America/New_York",
  "UTC",
];

function getInitials(name?: string | null): string {
  if (!name) return "T";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatSessionDate(value: string | null, locale: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function SettingsWorkspace() {
  const { user } = useAuth();
  return (
    <RequireAuth>
      <WorkspaceShell>
        <SettingsWorkspaceContent key={user?.id ?? "guest"} />
      </WorkspaceShell>
    </RequireAuth>
  );
}

function SettingsWorkspaceContent() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("Settings");
  const accountT = useTranslations("Account");
  const dashboardT = useTranslations("Dashboard");
  const { user, token, signOut, refreshAccessToken, handleUnauthorized } = useAuth();
  const queryClient = useQueryClient();
  const profileMutation = useUpdateCurrentUser();

  const defaults = useMemo(() => getDefaultTeacherPreferences(), []);
  const initialPrefs = useMemo(
    () => readTeacherPreferences(user?.id),
    [user?.id],
  );

  const [displayName, setDisplayName] = useState(user?.name ?? "");
  const [roleTitle, setRoleTitle] = useState(initialPrefs.roleTitle);
  const [defaultDuration, setDefaultDuration] = useState<SessionDurationMinutes>(
    initialPrefs.defaultSessionDurationMinutes,
  );
  const [attendanceReminder, setAttendanceReminder] = useState(
    initialPrefs.attendanceReminder,
  );
  const [timezone, setTimezone] = useState(initialPrefs.timezone || defaults.timezone);
  const [sessionReminders, setSessionReminders] = useState(
    initialPrefs.sessionReminders,
  );
  const [pendingNoteAlerts, setPendingNoteAlerts] = useState(
    initialPrefs.pendingNoteAlerts,
  );
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);

  const timezoneChoices = useMemo(() => {
    const list = new Set(TIMEZONE_OPTIONS);
    if (timezone) list.add(timezone);
    return Array.from(list);
  }, [timezone]);

  const passwordSchema = useMemo(
    () =>
      z
        .object({
          oldPassword: z.string().min(1, accountT("required")),
          newPassword: z.string().min(8, accountT("passwordTooShort")),
          confirmPassword: z.string().min(1, accountT("required")),
        })
        .refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
          path: ["confirmPassword"],
          message: accountT("passwordsMatch"),
        }),
    [accountT],
  );

  const passwordForm = useForm<{
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
  }>({
    resolver: zodResolver(passwordSchema),
  });

  const passwordMutation = useMutation({
    mutationFn: (input: { oldPassword: string; newPassword: string }) => {
      if (!token) throw new Error(accountT("signedOut"));
      return changeMyPassword(
        { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized },
        input,
      );
    },
    onSuccess: async () => {
      setSecurityNotice(accountT("passwordChanged"));
      passwordForm.reset();
      await signOut();
      router.replace(`/${locale}/signin`);
    },
  });

  const sessions = useQuery({
    queryKey: queryKeys.mySessions(token ?? ""),
    queryFn: () =>
      fetchMySessions({
        accessToken: token!,
        refreshAccessToken,
        onUnauthorized: handleUnauthorized,
      }),
    enabled: Boolean(token),
  });

  const confirmPassword = useMutation({
    mutationFn: (password: string) => {
      if (!token) throw new Error(accountT("signedOut"));
      return authRequest<void>("confirm-password", { password }, token);
    },
  });

  const revokeOne = useMutation({
    mutationFn: async (session: DeviceSession) => {
      if (!token) throw new Error(accountT("signedOut"));
      const result = await revokeSession(
        { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized },
        session.sessionId,
      );
      if (result.currentSessionRevoked) await signOut();
      return result;
    },
    onSuccess: async (result) => {
      setSecurityNotice(accountT("sessionRevoked"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.mySessions(token ?? "") });
      if (result.currentSessionRevoked) router.replace(`/${locale}/signin`);
    },
  });

  const revokeOthers = useMutation({
    mutationFn: async (includeCurrent: boolean) => {
      if (!token) throw new Error(accountT("signedOut"));
      return revokeSessions(
        { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized },
        includeCurrent,
      );
    },
    onSuccess: async (result) => {
      if (result.currentSessionRevoked) {
        await signOut();
        router.replace(`/${locale}/signin`);
        return;
      }
      setSecurityNotice(accountT("otherSessionsRevoked"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.mySessions(token ?? "") });
    },
  });

  async function handleSavePreferences() {
    setPrefsError(null);
    setPrefsSaved(false);
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setPrefsError(accountT("required"));
      return;
    }
    if (trimmedName.length > 50) {
      setPrefsError(accountT("nameTooLong"));
      return;
    }

    try {
      if (user && trimmedName !== user.name) {
        await profileMutation.mutateAsync({ name: trimmedName });
      }
      if (user?.id) {
        writeTeacherPreferences(user.id, {
          roleTitle: roleTitle.trim(),
          defaultSessionDurationMinutes: defaultDuration,
          attendanceReminder,
          timezone,
          sessionReminders,
          pendingNoteAlerts,
        });
      }
      setPrefsSaved(true);
      window.setTimeout(() => setPrefsSaved(false), 2500);
    } catch (error) {
      setPrefsError(
        error instanceof Error ? error.message : accountT("unexpected"),
      );
    }
  }

  async function confirmAndRun(action: () => void, password: string) {
    await confirmPassword.mutateAsync(password);
    action();
  }

  const displayedRole =
    roleTitle.trim() ||
    (user?.role === "ADMIN"
      ? dashboardT("adminRoleLabel")
      : dashboardT("teacherRoleLabel"));

  return (
        <div className="mx-auto max-w-3xl px-6 py-8 sm:px-10 lg:py-12">
          <header className="mb-10">
            <h1 className="font-headline text-3xl font-semibold tracking-tight text-on-surface">
              {t("title")}
            </h1>
            <p className="mt-2 font-body text-sm text-on-surface-variant">
              {t("subtitle")}
            </p>
          </header>

          <div className="space-y-8">
            {/* Instructor Profile Card */}
            <section className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant/40 pb-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-outline-variant/80 bg-secondary-container/70 font-headline text-xl font-bold text-on-secondary-container">
                    {getInitials(displayName || user?.name)}
                  </div>
                  <div>
                    <h2 className="font-headline text-lg font-semibold text-on-surface">
                      {displayName || user?.name}
                    </h2>
                    <p className="font-body text-sm text-on-surface-variant">
                      {displayedRole}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full border border-secondary-fixed-dim/50 bg-secondary-container/50 px-3 py-1 text-xs font-medium text-on-secondary-container">
                  {t("activeInstructor")}
                </span>
              </div>

              <FormError message={prefsError} />

              <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="instructor-name"
                    className="mb-2 block font-label text-xs font-semibold text-on-surface-variant"
                  >
                    {t("displayName")}
                  </label>
                  <input
                    id="instructor-name"
                    type="text"
                    maxLength={50}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface transition-colors focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="instructor-role"
                    className="mb-2 block font-label text-xs font-semibold text-on-surface-variant"
                  >
                    {t("roleTitle")}
                  </label>
                  <input
                    id="instructor-role"
                    type="text"
                    maxLength={60}
                    value={roleTitle}
                    placeholder={t("roleTitlePlaceholder")}
                    onChange={(event) => setRoleTitle(event.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline transition-colors focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="instructor-email"
                    className="mb-2 block font-label text-xs font-semibold text-on-surface-variant"
                  >
                    {t("emailAddress")}
                  </label>
                  <input
                    id="instructor-email"
                    type="email"
                    readOnly
                    dir="ltr"
                    value={user?.email ?? ""}
                    className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-low/50 px-3.5 py-2.5 text-sm text-on-surface-variant"
                  />
                  <p className="mt-1.5 text-xs text-outline">{t("emailManagedNote")}</p>
                </div>
              </div>
            </section>

            {/* Teaching Preferences Card */}
            <section className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6 shadow-xs sm:p-8">
              <div className="border-b border-outline-variant/40 pb-5">
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {t("teachingPreferences")}
                </h2>
                <p className="mt-1 font-body text-sm text-on-surface-variant">
                  {t("teachingPreferencesSubtitle")}
                </p>
              </div>

              <div className="divide-y divide-outline-variant/40">
                <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
                  <div>
                    <label
                      htmlFor="session-duration"
                      className="block font-label text-sm font-medium text-on-surface"
                    >
                      {t("defaultSessionDuration")}
                    </label>
                    <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                      {t("defaultSessionDurationDesc")}
                    </p>
                  </div>
                  <select
                    id="session-duration"
                    value={defaultDuration}
                    onChange={(event) =>
                      setDefaultDuration(
                        Number(event.target.value) as SessionDurationMinutes,
                      )
                    }
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15 sm:w-48"
                  >
                    <option value={45}>{t("minutesOption", { count: 45 })}</option>
                    <option value={60}>{t("minutesOption", { count: 60 })}</option>
                    <option value={90}>{t("minutesOption", { count: 90 })}</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-4 py-5">
                  <div>
                    <span className="block font-label text-sm font-medium text-on-surface">
                      {t("attendanceReminder")}
                    </span>
                    <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                      {t("attendanceReminderDesc")}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={attendanceReminder}
                    label={t("attendanceReminder")}
                    onChange={setAttendanceReminder}
                  />
                </div>

                <div className="flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-center">
                  <div>
                    <label
                      htmlFor="timezone-select"
                      className="block font-label text-sm font-medium text-on-surface"
                    >
                      {t("timezone")}
                    </label>
                    <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                      {t("timezoneDesc")}
                    </p>
                  </div>
                  <select
                    id="timezone-select"
                    value={timezone}
                    onChange={(event) => setTimezone(event.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15 sm:w-64"
                  >
                    {timezoneChoices.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Notifications Card */}
            <section className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6 shadow-xs sm:p-8">
              <div className="border-b border-outline-variant/40 pb-5">
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {t("notifications")}
                </h2>
                <p className="mt-1 font-body text-sm text-on-surface-variant">
                  {t("notificationsSubtitle")}
                </p>
              </div>
              <div className="divide-y divide-outline-variant/40">
                <div className="flex items-center justify-between gap-4 py-5">
                  <div>
                    <span className="block font-label text-sm font-medium text-on-surface">
                      {t("sessionReminders")}
                    </span>
                    <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                      {t("sessionRemindersDesc")}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={sessionReminders}
                    label={t("sessionReminders")}
                    onChange={setSessionReminders}
                  />
                </div>
                <div className="flex items-center justify-between gap-4 pt-5">
                  <div>
                    <span className="block font-label text-sm font-medium text-on-surface">
                      {t("pendingNoteAlerts")}
                    </span>
                    <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                      {t("pendingNoteAlertsDesc")}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={pendingNoteAlerts}
                    label={t("pendingNoteAlerts")}
                    onChange={setPendingNoteAlerts}
                  />
                </div>
              </div>
            </section>

            <div className="flex items-center justify-end gap-4 pt-1">
              {prefsSaved ? (
                <span role="status" className="text-xs font-medium text-secondary">
                  {t("changesSaved")}
                </span>
              ) : null}
              <button
                type="button"
                disabled={profileMutation.isPending}
                onClick={handleSavePreferences}
                className="rounded-lg bg-primary-container px-5 py-2.5 text-sm font-medium text-on-primary transition-colors duration-200 hover:bg-primary disabled:opacity-60"
              >
                {profileMutation.isPending ? t("saving") : t("savePreferences")}
              </button>
            </div>

            {/* Security Section (Password & Active Sessions) */}
            <section className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6 shadow-xs sm:p-8">
              <div className="border-b border-outline-variant/40 pb-5">
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {t("securityTitle")}
                </h2>
                <p className="mt-1 font-body text-sm text-on-surface-variant">
                  {t("securitySubtitle")}
                </p>
              </div>

              {securityNotice ? (
                <p
                  role="status"
                  className="mt-5 rounded-lg border border-secondary/30 bg-secondary-container/40 px-4 py-3 text-sm text-on-secondary-container"
                >
                  {securityNotice}
                </p>
              ) : null}

              <form
                className="mt-6 max-w-xl space-y-4"
                onSubmit={passwordForm.handleSubmit(
                  async ({ oldPassword, newPassword }) => {
                    setSecurityNotice(null);
                    await passwordMutation.mutateAsync({ oldPassword, newPassword });
                  },
                )}
              >
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  {accountT("password")}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {accountT("passwordWarning")}
                </p>
                <FormError
                  message={
                    passwordMutation.error instanceof Error
                      ? passwordMutation.error.message
                      : null
                  }
                />
                {(["oldPassword", "newPassword", "confirmPassword"] as const).map(
                  (field) => (
                    <label key={field} className="block text-xs font-medium text-on-surface-variant">
                      <span>{accountT(field)}</span>
                      <input
                        type="password"
                        autoComplete={
                          field === "oldPassword" ? "current-password" : "new-password"
                        }
                        className="mt-1.5 block w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
                        {...passwordForm.register(field)}
                      />
                      {passwordForm.formState.errors[field] ? (
                        <span className="mt-1 block text-xs text-error">
                          {passwordForm.formState.errors[field]?.message}
                        </span>
                      ) : null}
                    </label>
                  ),
                )}
                <button
                  type="submit"
                  disabled={passwordMutation.isPending}
                  className="rounded-lg bg-primary-container px-4 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
                >
                  {passwordMutation.isPending ? "…" : accountT("changePassword")}
                </button>
              </form>

              <div className="mt-8 border-t border-outline-variant/40 pt-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-headline text-base font-semibold text-on-surface">
                      {accountT("sessions")}
                    </h3>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {accountT("sessionsDescription")}
                    </p>
                  </div>
                  <ConfirmSessionAction
                    label={accountT("revokeOthers")}
                    warning={accountT("revokeOthersWarning")}
                    busy={revokeOthers.isPending}
                    confirmPassword={confirmAndRun}
                    onConfirm={() => revokeOthers.mutate(false)}
                    translation={accountT}
                  />
                </div>

                {sessions.isLoading ? (
                  <p className="mt-4 text-sm text-on-surface-variant">
                    {accountT("loading")}
                  </p>
                ) : null}

                <FormError
                  message={
                    sessions.isError
                      ? sessions.error instanceof Error
                        ? sessions.error.message
                        : accountT("loadError")
                      : revokeOne.error instanceof Error
                        ? revokeOne.error.message
                        : revokeOthers.error instanceof Error
                          ? revokeOthers.error.message
                          : confirmPassword.error instanceof Error
                            ? confirmPassword.error.message
                            : null
                  }
                />

                {sessions.data ? (
                  <div className="mt-4 space-y-3">
                    {sessions.data.map((session) => (
                      <article
                        key={session.sessionId}
                        className="rounded-lg border border-outline-variant/70 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-on-surface">
                              {session.userAgent || accountT("unknownDevice")}
                              {session.current ? (
                                <span className="ms-2 rounded-full bg-secondary-container/60 px-2 py-0.5 text-xs font-medium text-on-secondary-container">
                                  {accountT("current")}
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-1 text-xs text-on-surface-variant tabular-nums">
                              {session.ip || accountT("unknownIp")} ·{" "}
                              {accountT("lastActive")}{" "}
                              {formatSessionDate(
                                session.lastRefreshedAt ?? session.createdAt,
                                locale,
                              )}
                            </p>
                          </div>
                          <ConfirmSessionAction
                            label={
                              session.current
                                ? accountT("revokeCurrent")
                                : accountT("revoke")
                            }
                            warning={accountT("revokeOneWarning")}
                            busy={revokeOne.isPending}
                            confirmPassword={confirmAndRun}
                            onConfirm={() => revokeOne.mutate(session)}
                            translation={accountT}
                          />
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}

                {sessions.data?.some((session) => session.current) ? (
                  <ConfirmSessionAction
                    label={accountT("revokeAll")}
                    warning={accountT("revokeAllWarning")}
                    busy={revokeOthers.isPending}
                    confirmPassword={confirmAndRun}
                    onConfirm={() => revokeOthers.mutate(true)}
                    translation={accountT}
                    destructive
                    className="mt-4"
                  />
                ) : null}
              </div>
            </section>
          </div>
        </div>
  );
}

function ToggleSwitch({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-secondary/20 ${
        checked ? "bg-secondary" : "bg-outline-variant"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-on-secondary shadow-xs transition duration-200 ease-in-out ${
          checked ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function ConfirmSessionAction({
  label,
  warning,
  busy,
  confirmPassword,
  onConfirm,
  translation,
  destructive = false,
  className = "",
}: {
  label: string;
  warning: string;
  busy: boolean;
  confirmPassword: (action: () => void, password: string) => Promise<void>;
  onConfirm: () => void;
  translation: (key: string) => string;
  destructive?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    try {
      await confirmPassword(onConfirm, password);
      setOpen(false);
      setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : translation("unexpected"));
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={busy}
        className={
          destructive
            ? `rounded-lg border border-error/30 px-3 py-2 text-xs font-medium text-error hover:bg-error-container/40 ${className}`
            : `rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low ${className}`
        }
      >
        {label}
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/20 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
            <h3 className="font-headline text-base font-semibold text-on-surface">
              {label}
            </h3>
            <p className="mt-2 text-sm text-on-surface-variant">{warning}</p>
            {error ? (
              <p role="alert" className="mt-3 text-sm text-error">
                {error}
              </p>
            ) : null}
            <label className="mt-4 block text-xs font-medium text-on-surface-variant">
              <span>{translation("confirmPassword")}</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/15"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-outline-variant px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container-low"
              >
                {translation("cancel")}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={!password || busy}
                className={
                  destructive
                    ? "rounded-lg bg-error px-3.5 py-2 text-xs font-medium text-on-error disabled:opacity-60"
                    : "rounded-lg bg-secondary px-3.5 py-2 text-xs font-medium text-on-secondary disabled:opacity-60"
                }
              >
                {busy ? "…" : label}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
