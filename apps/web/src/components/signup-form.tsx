"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  AuthCard,
  FormError,
  FormField,
  RedirectAuthenticated,
  SubmitButton,
} from "@/components/auth-ui";
import { AuthApiError, authRequest } from "@/lib/auth-api";

type SignupInput = { name: string; email: string; password: string };

export function SignupForm({ initialEmail = "" }: Readonly<{ initialEmail?: string }>) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("required")).max(50, t("nameTooLong")),
        email: z.email(t("invalidEmail")),
        password: z.string().min(8, t("passwordTooShort")),
      }),
    [t],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: initialEmail,
      password: "",
    },
  });
  const signup = useMutation({
    mutationFn: (input: SignupInput) => authRequest("signup", input),
    onSuccess: (_result, input) => {
      router.push(`/${locale}/verify-email?email=${encodeURIComponent(input.email)}`);
    },
  });
  const recoveryEmail =
    signup.error instanceof AuthApiError &&
    (signup.error.status === 409 || signup.error.status >= 500)
      ? signup.variables?.email
      : undefined;

  return (
    <>
      <RedirectAuthenticated />
      <AuthCard
        title={t("signupTitle")}
        description={t("signupDescription")}
        footer={
          <p>
            {t("haveAccount")}{" "}
            <Link
              className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant"
              href={`/${locale}/signin`}
            >
              {t("signinLink")}
            </Link>
          </p>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit((input) => signup.mutate(input))}>
          <FormError message={signup.error instanceof Error ? signup.error.message : null} />
          {recoveryEmail ? (
            <p className="text-sm text-on-surface-variant">
              {t("signupRecoveryHint")}{" "}
              <Link
                className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant"
                href={`/${locale}/verify-email?email=${encodeURIComponent(recoveryEmail)}&resend=1`}
              >
                {t("continueVerification")}
              </Link>
            </p>
          ) : null}
          <FormField
            label={t("name")}
            autoComplete="name"
            error={errors.name?.message}
            {...register("name")}
          />
          <FormField
            label={t("email")}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <FormField
            label={t("password")}
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />
          <SubmitButton busy={signup.isPending}>{t("signupAction")}</SubmitButton>
        </form>
      </AuthCard>
    </>
  );
}
