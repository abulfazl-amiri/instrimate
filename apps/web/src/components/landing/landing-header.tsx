"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { CloseIcon, MenuIcon, TranslateIcon } from "@/components/icons";
import { useAuth } from "@/lib/auth-context";

export function LandingHeader() {
  const locale = useLocale();
  const t = useTranslations("Landing");
  const langT = useTranslations("LanguageSwitcher");
  const { status } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAuthenticated = status === "authenticated";
  const otherLocale = locale === "fa" ? "en" : "fa";

  const navLinks = [
    { href: "#features", label: t("navFeatures") },
    { href: "#how-it-works", label: t("navHowItWorks") },
    { href: "#interactive-showcase", label: t("navShowcase") },
    { href: "#pricing", label: t("navPricing") },
    { href: "#about-story", label: t("navAbout") },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-outline-variant/25 bg-surface/88 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-8">
        <Link
          href={`/${locale}`}
          aria-label={t("brandHome")}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
        >
          <Image
            src="/brand/symbol-only-transparent.png"
            alt={t("brandName")}
            width={36}
            height={36}
            priority
            className="h-8 w-8 shrink-0 object-contain"
          />
          <span className="font-headline text-lg font-bold tracking-tight text-on-surface">
            {t("brandName")}
          </span>
        </Link>

        <nav
          aria-label={t("mainNavigation")}
          className="hidden items-center gap-6 whitespace-nowrap lg:flex xl:gap-8"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div
            aria-label={langT("label")}
            className="hidden items-center rounded-full border border-outline-variant/30 bg-surface-container-low p-1 sm:flex"
          >
            <Link
              href="/en"
              aria-current={locale === "en" ? "page" : undefined}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                locale === "en"
                  ? "bg-surface-container-lowest text-on-surface shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              EN
            </Link>
            <Link
              href="/fa"
              aria-current={locale === "fa" ? "page" : undefined}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                locale === "fa"
                  ? "bg-surface-container-lowest text-on-surface shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              فارسی
            </Link>
          </div>

          <Link
            href={`/${otherLocale}`}
            aria-label={langT("label")}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-2.5 text-xs font-semibold whitespace-nowrap text-on-surface-variant transition-colors hover:text-on-surface sm:hidden"
          >
            <TranslateIcon className="h-4 w-4 text-secondary" />
            <span>{otherLocale === "fa" ? "فارسی" : "EN"}</span>
          </Link>

          {isAuthenticated ? (
            <Link
              href={`/${locale}/home`}
              className="hidden h-10 shrink-0 items-center justify-center rounded-lg bg-primary-container px-4 text-sm font-semibold whitespace-nowrap text-on-primary transition-colors hover:bg-inverse-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:inline-flex"
            >
              {t("openWorkspace")}
            </Link>
          ) : (
            <>
              <Link
                href={`/${locale}/signin`}
                className="hidden h-10 shrink-0 items-center justify-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface sm:inline-flex"
              >
                {t("signIn")}
              </Link>
              <Link
                href={`/${locale}/signup`}
                className="hidden h-10 shrink-0 items-center justify-center rounded-lg bg-primary-container px-3.5 text-sm font-semibold whitespace-nowrap text-on-primary shadow-xs transition-colors hover:bg-inverse-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:inline-flex sm:px-4"
              >
                {t("getStarted")}
              </Link>
            </>
          )}

          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? t("closeMenu") : t("openMenu")}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-outline-variant/30 bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container-low lg:hidden"
          >
            {mobileMenuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <div className="border-t border-outline-variant/25 bg-surface px-4 py-4 shadow-md lg:hidden">
          <nav aria-label={t("mainNavigation")} className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-3 flex flex-col gap-2 border-t border-outline-variant/20 pt-3 sm:hidden">
            {!isAuthenticated ? (
              <Link
                href={`/${locale}/signin`}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-11 items-center justify-center rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-4 text-sm font-semibold text-on-surface"
              >
                {t("signIn")}
              </Link>
            ) : null}
            <Link
              href={`/${locale}/${isAuthenticated ? "home" : "signup"}`}
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-container px-4 text-sm font-semibold text-on-primary"
            >
              {isAuthenticated ? t("openWorkspace") : t("getStarted")}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
