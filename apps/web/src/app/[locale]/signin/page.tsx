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
import { useAuth } from "@/lib/auth-context";

type SigninInput = { email: string; password: string };

export default function SigninPage() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const { authenticate } = useAuth();
  const schema = useMemo(
    () =>
      z.object({
        email: z.email(t("invalidEmail")),
        password: z.string().min(1, t("required")),
      }),
    [t],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SigninInput>({ resolver: zodResolver(schema) });
  const signin = useMutation({
    mutationFn: (input: SigninInput) => authRequest<{ token: string }>("signin", input),
    onError: (error, input) => {
      if (
        error instanceof AuthApiError &&
        error.status === 403 &&
        error.message === "Email must be verified before signing in"
      ) {
        router.replace(
          `/${locale}/verify-email?email=${encodeURIComponent(input.email)}&resend=1`,
        );
      }
    },
    onSuccess: async ({ token }) => {
      await authenticate(token);
      router.replace(`/${locale}/home`);
    },
  });

  return (
    <>
      <RedirectAuthenticated />
      <AuthCard
        title={t("signinTitle")}
        description={t("signinDescription")}
        footer={
          <div className="space-y-2">
            <p>
              <Link className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant" href={`/${locale}/forgot-password`}>
                {t("forgotPassword")}
              </Link>
            </p>
            <p>
              {t("needAccount")}{" "}
              <Link className="font-medium text-secondary underline hover:text-on-secondary-fixed-variant" href={`/${locale}/signup`}>
                {t("signupLink")}
              </Link>
            </p>
          </div>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit((input) => signin.mutate(input))}>
          <FormError message={signin.error instanceof Error ? signin.error.message : null} />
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
            autoComplete="current-password"
            error={errors.password?.message}
            {...register("password")}
          />
          <SubmitButton busy={signin.isPending}>{t("signinAction")}</SubmitButton>
        </form>
      </AuthCard>
    </>
  );
}
