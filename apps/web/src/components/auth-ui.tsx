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
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-5 py-12">
      <section className="w-full rounded-xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <Link className="inline-flex" href="/">
          <Image
            src="/brand/logo-primary-transparent.png"
            alt="Instrimate"
            width={672}
            height={116}
            priority
            className="h-auto w-40"
          />
        </Link>
        <h1 className="mt-6 text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">{description}</p>
        <div className="mt-6">{children}</div>
        <div className="mt-6 border-t border-gray-100 pt-4 text-sm text-gray-600">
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
    <label className="block text-sm font-medium">
      {label}
      <input
        {...props}
        className="mt-1.5 block w-full rounded-md border border-gray-300 px-3 py-2 text-base font-normal outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
      />
      {error ? <span className="mt-1 block text-sm text-red-700">{error}</span> : null}
    </label>
  );
}

export function FormError({ message }: Readonly<{ message: string | null }>) {
  return message ? (
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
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
      className="w-full rounded-md bg-indigo-700 px-4 py-2.5 font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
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
      <main className="mx-auto max-w-xl p-8">
        <p role="alert" className="text-red-700">{error ?? t("sessionError")}</p>
        <button className="mt-4 underline" onClick={retrySession}>{t("retry")}</button>
      </main>
    );
  }
  if (status !== "authenticated") {
    return <p className="p-8 text-sm text-gray-600">{t("loading")}</p>;
  }
  return children;
}
