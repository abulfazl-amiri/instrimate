"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMemo } from "react";
import * as z from "zod";
import {
  AuthCard,
  FormError,
  FormField,
  RedirectAuthenticated,
  SubmitButton,
} from "@/components/auth-ui";
import { authRequest } from "@/lib/auth-api";

export default function ResetPasswordPage() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const resetToken = searchParams.get("token") ?? "";
  const schema = useMemo(
    () =>
      z.object({
        newPassword: z.string().min(8, t("passwordTooShort")),
        confirmPassword: z.string().min(1, t("required")),
      }).refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
        path: ["confirmPassword"],
        message: t("passwordsMatch"),
      }),
    [t],
  );
  const { register, handleSubmit, formState: { errors } } =
    useForm<{ newPassword: string; confirmPassword: string }>({
      resolver: zodResolver(schema),
    });
  const reset = useMutation({
    mutationFn: (input: { newPassword: string }) =>
      authRequest<{ message: string }>("password/reset", {
        resetToken,
        newPassword: input.newPassword,
      }),
  });

  return (
    <>
      <RedirectAuthenticated />
      <AuthCard
        title={t("resetTitle")}
        description={t("resetDescription")}
        footer={
          <Link className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant" href={`/${locale}/signin`}>
            {t("signinLink")}
          </Link>
        }
      >
        {!resetToken ? (
          <FormError message={t("resetLinkInvalid")} />
        ) : reset.isSuccess ? (
          <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {reset.data.message}{" "}
            <Link className="font-semibold underline" href={`/${locale}/signin`}>
              {t("signinLink")}
            </Link>
          </p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={handleSubmit(({ newPassword }) => reset.mutate({ newPassword }))}
          >
            <FormError message={reset.error instanceof Error ? reset.error.message : null} />
            <FormField
              label={t("newPassword")}
              type="password"
              autoComplete="new-password"
              error={errors.newPassword?.message}
              {...register("newPassword")}
            />
            <FormField
              label={t("confirmPassword")}
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />
            <SubmitButton busy={reset.isPending}>{t("resetPasswordAction")}</SubmitButton>
          </form>
        )}
      </AuthCard>
    </>
  );
}
