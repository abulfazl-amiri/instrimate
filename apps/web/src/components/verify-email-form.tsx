"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  AuthCard,
  FormError,
  FormField,
  RedirectAuthenticated,
  SubmitButton,
} from "@/components/auth-ui";
import { authRequest } from "@/lib/auth-api";
import { useAuth } from "@/lib/auth-context";

type VerifyInput = { email: string; code: string };
type ResendVerificationResponse = {
  retryAfterSeconds: number;
};
const INITIAL_RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailForm({
  initialEmail,
  allowImmediateResend = false,
}: Readonly<{ initialEmail: string; allowImmediateResend?: boolean }>) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const { authenticate } = useAuth();
  const [secondsLeft, setSecondsLeft] = useState(
    allowImmediateResend ? 0 : INITIAL_RESEND_COOLDOWN_SECONDS,
  );
  const schema = useMemo(
    () =>
      z.object({
        email: z.email(t("invalidEmail")),
        code: z.string().regex(/^\d{6}$/, t("invalidCode")),
      }),
    [t],
  );
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<VerifyInput>({
    resolver: zodResolver(schema),
    defaultValues: { email: initialEmail, code: "" },
  });
  const verify = useMutation({
    mutationFn: (input: VerifyInput) => authRequest<{ token: string }>("verify-email", input),
    onSuccess: async ({ token }) => {
      await authenticate(token);
      router.replace(`/${locale}/home`);
    },
  });
  const resend = useMutation({
    mutationFn: (email: string) =>
      authRequest<ResendVerificationResponse>("resend-verification", { email }),
    onSuccess: ({ retryAfterSeconds }) =>
      setSecondsLeft(Math.max(0, retryAfterSeconds)),
  });

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  const formattedSeconds = new Intl.NumberFormat(locale).format(secondsLeft);

  return (
    <>
      <RedirectAuthenticated />
      <AuthCard
        title={t("verifyTitle")}
        description={t("verifyDescription")}
        footer={
          <p>
            {t("alreadyVerified")}{" "}
            <Link className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant" href={`/${locale}/signin`}>
              {t("signinLink")}
            </Link>
          </p>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit((input) => verify.mutate(input))}>
          <FormError
            message={
              verify.error instanceof Error
                ? verify.error.message
                : resend.error instanceof Error
                  ? resend.error.message
                  : null
            }
          />
          {resend.isSuccess ? (
            <p role="status" className="text-sm text-on-surface-variant">
              {t("resendCheckInbox")}
            </p>
          ) : null}
          <FormField
            label={t("email")}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <FormField
            label={t("verificationCode")}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            error={errors.code?.message}
            {...register("code")}
          />
          <SubmitButton busy={verify.isPending}>{t("verifyAction")}</SubmitButton>
          <div className="text-center text-sm">
            {secondsLeft > 0 ? (
              <p className="text-gray-600">
                {t("resendCountdownBefore")}
                <span className="tabular-nums">{formattedSeconds}</span>
                {t("resendCountdownAfter")}
              </p>
            ) : (
              <button
                type="button"
                disabled={resend.isPending}
                className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant disabled:opacity-60"
                onClick={() => resend.mutate(getValues("email"))}
              >
                {resend.isPending ? t("sending") : t("resendCode")}
              </button>
            )}
          </div>
        </form>
      </AuthCard>
    </>
  );
}
