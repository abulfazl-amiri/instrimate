"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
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

export default function ForgotPasswordPage() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const schema = useMemo(
    () =>
      z.object({
        email: z.email(t("invalidEmail")),
      }),
    [t],
  );
  const { register, handleSubmit, formState: { errors } } =
    useForm<{ email: string }>({ resolver: zodResolver(schema) });
  const requestReset = useMutation({
    mutationFn: (input: { email: string }) =>
      authRequest<{ message: string }>("password/forgot", input),
  });

  return (
    <>
      <RedirectAuthenticated />
      <AuthCard
        title={t("forgotTitle")}
        description={t("forgotDescription")}
        footer={
          <Link className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant" href={`/${locale}/signin`}>
            {t("signinLink")}
          </Link>
        }
      >
        {requestReset.isSuccess ? (
          <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {requestReset.data.message}
          </p>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit((input) => requestReset.mutate(input))}>
            <FormError message={requestReset.error instanceof Error ? requestReset.error.message : null} />
            <FormField
              label={t("email")}
              type="email"
              autoComplete="email"
              error={errors.email?.message}
              {...register("email")}
            />
            <SubmitButton busy={requestReset.isPending}>{t("sendResetLink")}</SubmitButton>
          </form>
        )}
      </AuthCard>
    </>
  );
}
