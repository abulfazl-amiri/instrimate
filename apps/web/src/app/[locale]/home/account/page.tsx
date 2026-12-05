"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { FormError, RequireAuth } from "@/components/auth-ui";
import { authRequest } from "@/lib/auth-api";
import { useAuth } from "@/lib/auth-context";
import { useUpdateCurrentUser } from "@/lib/user-mutations";
import {
  changeMyPassword,
  fetchMySessions,
  revokeSession,
  revokeSessions,
  type DeviceSession,
} from "@/lib/account-operations";
import { queryKeys } from "@/lib/query-keys";

function formatSessionDate(value: string | null, locale: string): string {
  if (!value) return "Unknown";
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function AccountPage() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("Account");
  const {
    user,
    token,
    signOut,
    refreshAccessToken,
    handleUnauthorized,
  } = useAuth();
  const queryClient = useQueryClient();
  const [success, setSuccess] = useState<string | null>(null);
  const profile = useUpdateCurrentUser();

  const profileSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("required")).max(50, t("nameTooLong")),
      }),
    [t],
  );
  const passwordSchema = useMemo(
    () =>
      z.object({
        oldPassword: z.string().min(1, t("required")),
        newPassword: z.string().min(8, t("passwordTooShort")),
        confirmPassword: z.string().min(1, t("required")),
      }).refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
        path: ["confirmPassword"],
        message: t("passwordsMatch"),
      }),
    [t],
  );

  const profileForm = useForm<{ name: string }>({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name ?? "" },
  });
  const passwordForm = useForm<{ oldPassword: string; newPassword: string; confirmPassword: string }>({
    resolver: zodResolver(passwordSchema),
  });

  const passwordMutation = useMutation({
    mutationFn: (input: { oldPassword: string; newPassword: string }) => {
      if (!token) throw new Error(t("signedOut"));
      return changeMyPassword(
        { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized },
        input,
      );
    },
    onSuccess: async () => {
      setSuccess(t("passwordChanged"));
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
      if (!token) throw new Error(t("signedOut"));
      return authRequest<void>("confirm-password", { password }, token);
    },
  });

  const revokeOne = useMutation({
    mutationFn: async (session: DeviceSession) => {
      if (!token) throw new Error(t("signedOut"));
      const result = await revokeSession(
        { accessToken: token, refreshAccessToken, onUnauthorized: handleUnauthorized },
        session.sessionId,
      );
      if (result.currentSessionRevoked) await signOut();
      return result;
    },
    onSuccess: async (result) => {
      setSuccess(t("sessionRevoked"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.mySessions(token ?? "") });
      if (result.currentSessionRevoked) router.replace(`/${locale}/signin`);
    },
  });

  const revokeOthers = useMutation({
    mutationFn: async (includeCurrent: boolean) => {
      if (!token) throw new Error(t("signedOut"));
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
      setSuccess(t("otherSessionsRevoked"));
      await queryClient.invalidateQueries({ queryKey: queryKeys.mySessions(token ?? "") });
    },
  });

  useEffect(() => {
    if (user) profileForm.reset({ name: user.name });
  }, [profileForm, user]);

  async function confirmAndRun(action: () => void, password: string) {
    await confirmPassword.mutateAsync(password);
    action();
  }

  return (
    <RequireAuth>
      <main className="min-h-screen bg-[#f8fafc] px-4 py-8 text-[#0f172a] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-4xl">
          <Link href={`/${locale}/home`} className="text-sm font-medium text-indigo-700 underline">
            {t("back")}
          </Link>
          <h1 className="mt-4 text-3xl font-semibold">{t("title")}</h1>
          <p className="mt-2 text-sm text-[#64748b]">{t("description")}</p>

          {success ? (
            <p role="status" className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {success}
            </p>
          ) : null}

          <section className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t("profile")}</h2>
            <form
              className="mt-4 max-w-xl space-y-4"
              onSubmit={profileForm.handleSubmit(async ({ name }) => {
                setSuccess(null);
                await profile.mutateAsync({ name });
                setSuccess(t("profileUpdated"));
              })}
            >
              <FormError message={profile.error instanceof Error ? profile.error.message : null} />
              <label className="block text-sm font-medium">
                {t("name")}
                <input
                  className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2"
                  {...profileForm.register("name")}
                />
                {profileForm.formState.errors.name ? (
                  <span className="mt-1 block text-sm text-red-700">
                    {profileForm.formState.errors.name.message}
                  </span>
                ) : null}
              </label>
              <p className="text-sm text-[#64748b]">{user?.email}</p>
              <button
                type="submit"
                disabled={profile.isPending}
                className="rounded-md bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {profile.isPending ? "…" : t("save")}
              </button>
            </form>
          </section>

          <section className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t("password")}</h2>
            <p className="mt-1 text-sm text-[#64748b]">{t("passwordWarning")}</p>
            <form
              className="mt-4 max-w-xl space-y-4"
              onSubmit={passwordForm.handleSubmit(async ({ oldPassword, newPassword }) => {
                setSuccess(null);
                await passwordMutation.mutateAsync({ oldPassword, newPassword });
              })}
            >
              <FormError message={passwordMutation.error instanceof Error ? passwordMutation.error.message : null} />
              {["oldPassword", "newPassword", "confirmPassword"].map((field) => (
                <label key={field} className="block text-sm font-medium">
                  {t(field)}
                  <input
                    type="password"
                    autoComplete={field === "oldPassword" ? "current-password" : "new-password"}
                    className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2"
                    {...passwordForm.register(field as "oldPassword" | "newPassword" | "confirmPassword")}
                  />
                  {passwordForm.formState.errors[field as "oldPassword" | "newPassword" | "confirmPassword"] ? (
                    <span className="mt-1 block text-sm text-red-700">
                      {passwordForm.formState.errors[field as "oldPassword" | "newPassword" | "confirmPassword"]?.message}
                    </span>
                  ) : null}
                </label>
              ))}
              <button
                type="submit"
                disabled={passwordMutation.isPending}
                className="rounded-md bg-indigo-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {passwordMutation.isPending ? "…" : t("changePassword")}
              </button>
            </form>
          </section>

          <section className="mt-6 rounded-xl border border-[#e2e8f0] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{t("sessions")}</h2>
                <p className="mt-1 text-sm text-[#64748b]">{t("sessionsDescription")}</p>
              </div>
              <ConfirmSessionAction
                label={t("revokeOthers")}
                warning={t("revokeOthersWarning")}
                busy={revokeOthers.isPending}
                confirmPassword={confirmAndRun}
                onConfirm={() => revokeOthers.mutate(false)}
                translation={t}
              />
            </div>

            {sessions.isLoading ? <p className="mt-4 text-sm text-[#64748b]">{t("loading")}</p> : null}
            <FormError
              message={
                sessions.isError
                  ? sessions.error instanceof Error
                    ? sessions.error.message
                    : t("loadError")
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
                  <article key={session.sessionId} className="rounded-lg border border-[#e2e8f0] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {session.userAgent || t("unknownDevice")}
                          {session.current ? (
                            <span className="ms-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                              {t("current")}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-1 text-xs text-[#64748b]">
                          {session.ip || t("unknownIp")} · {t("lastActive")}{" "}
                          {formatSessionDate(session.lastRefreshedAt ?? session.createdAt, locale)}
                        </p>
                      </div>
                      <ConfirmSessionAction
                        label={session.current ? t("revokeCurrent") : t("revoke")}
                        warning={t("revokeOneWarning")}
                        busy={revokeOne.isPending}
                        confirmPassword={confirmAndRun}
                        onConfirm={() => revokeOne.mutate(session)}
                        translation={t}
                      />
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {sessions.data?.some((session) => session.current) ? (
              <ConfirmSessionAction
                label={t("revokeAll")}
                warning={t("revokeAllWarning")}
                busy={revokeOthers.isPending}
                confirmPassword={confirmAndRun}
                onConfirm={() => revokeOthers.mutate(true)}
                translation={t}
                destructive
                className="mt-4"
              />
            ) : null}
          </section>
        </div>
      </main>
    </RequireAuth>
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
            ? `rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-700 ${className}`
            : `rounded-md border border-[#e2e8f0] px-3 py-2 text-sm font-medium ${className}`
        }
      >
        {label}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h3 className="font-semibold">{label}</h3>
            <p className="mt-2 text-sm text-[#64748b]">{warning}</p>
            {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
            <label className="mt-4 block text-sm font-medium">
              {translation("confirmPassword")}
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm">
                {translation("cancel")}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={!password || busy}
                className={destructive ? "rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60" : "rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"}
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
