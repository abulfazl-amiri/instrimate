"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: Readonly<{
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}>) {
  const locale = useLocale();

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center bg-surface px-5 py-12">
      <section className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest p-6 shadow-[0_1px_4px_rgba(11,28,48,0.04)] sm:p-8">
        <Link className="inline-flex" href={`/${locale}`}>
          <Image
            src="/brand/logo-primary-transparent.png"
            alt="Instrimate"
            width={672}
            height={116}
            priority
            className="h-auto w-40"
          />
        </Link>
        <h1 className="mt-6 font-headline text-2xl font-bold tracking-tight text-on-surface">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-on-surface-variant">{description}</p>
        <div className="mt-6">{children}</div>
        <div className="mt-6 border-t border-surface-container-low pt-4 text-sm text-on-surface-variant">
          {footer}
        </div>
      </section>
    </main>
  );
}

export function FormField({
  label,
  error,
  ...props
}: Readonly<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }
>) {
  return (
    <label className="block text-sm font-medium text-on-surface">
      {label}
      <input
        {...props}
        className="mt-1.5 block w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm font-normal text-on-surface placeholder:text-outline outline-none transition-colors focus:border-secondary focus:ring-2 focus:ring-secondary/15"
      />
      {error ? <span className="mt-1 block text-xs text-error">{error}</span> : null}
    </label>
  );
}

export function FormError({ message }: Readonly<{ message: string | null }>) {
  return message ? (
    <p
      role="alert"
      className="rounded-lg border border-error/25 bg-error-container/60 px-3.5 py-2.5 text-sm text-on-error-container"
    >
      {message}
    </p>
  ) : null;
}

export function SubmitButton({
  busy,
  children,
}: Readonly<{ busy: boolean; children: ReactNode }>) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-lg bg-primary-container px-4 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-inverse-surface disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? "…" : children}
    </button>
  );
}

export function RedirectAuthenticated() {
  const { status } = useAuth();
  const locale = useLocale();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace(`/${locale}/home`);
  }, [locale, router, status]);

  return null;
}

export function RequireAuth({ children }: Readonly<{ children: ReactNode }>) {
  const { status, error, retrySession } = useAuth();
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("Auth");

  useEffect(() => {
    if (status === "unauthenticated") router.replace(`/${locale}/signin`);
  }, [locale, router, status]);

  if (status === "error") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-8">
        <div className="w-full rounded-xl border border-error/25 bg-surface-container-lowest p-6 shadow-sm">
          <p role="alert" className="text-sm font-medium text-on-error-container">
            {error ?? t("sessionError")}
          </p>
          <button
            type="button"
            className="mt-4 rounded-lg bg-primary-container px-4 py-2 text-sm font-medium text-on-primary hover:bg-inverse-surface"
            onClick={retrySession}
          >
            {t("retry")}
          </button>
        </div>
      </main>
    );
  }
  if (status !== "authenticated") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface p-8">
        <p className="text-sm text-on-surface-variant">{t("loading")}</p>
      </main>
    );
  }
  return children;
}
