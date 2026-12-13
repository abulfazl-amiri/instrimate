"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import {
  ArrowBackIcon,
  ArrowForwardIcon,
  BellIcon,
  BookOpenIcon,
  CheckCircleIcon,
  CheckIcon,
  ContactsIcon,
  DescriptionIcon,
  GroupIcon,
  RouteIcon,
  SchoolIcon,
  ShieldCheckIcon,
  TimerIcon,
  TranslateIcon,
  WifiOffIcon,
} from "@/components/icons";

export function ValuePropositionSection() {
  const t = useTranslations("Landing");

  const cards = [
    { key: "c1", Icon: BookOpenIcon },
    { key: "c2", Icon: TimerIcon },
    { key: "c3", Icon: ContactsIcon },
    { key: "c4", Icon: DescriptionIcon },
  ] as const;

  return (
    <section className="w-full border-y border-outline-variant/20 bg-surface-container-low py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <span className="text-xs font-semibold tracking-wider text-secondary uppercase sm:text-sm">
            {t("shiftEyebrow")}
          </span>
          <h2 className="mt-2 font-headline text-2xl font-bold tracking-tight text-balance text-on-surface sm:text-3xl lg:text-4xl">
            {t("shiftTitle")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-on-surface-variant sm:text-base">
            {t("shiftDescription")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ key, Icon }) => (
            <article
              key={key}
              className="flex flex-col justify-between rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-6 shadow-xs"
            >
              <div>
                <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-high text-primary-container">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="mb-1 text-xs font-medium text-error line-through">
                  {t(`shiftCards.${key}Before`)}
                </p>
                <h3 className="mb-2 font-headline text-lg font-semibold text-on-surface">
                  {t(`shiftCards.${key}Title`)}
                </h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  {t(`shiftCards.${key}Description`)}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-1.5 border-t border-outline-variant/15 pt-4 text-xs font-semibold text-secondary">
                <CheckCircleIcon className="h-4 w-4 shrink-0" />
                <span>{t(`shiftCards.${key}Outcome`)}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CoreFeaturesSection() {
  const t = useTranslations("Landing");

  const items = [
    { key: "f1", available: true, Icon: SchoolIcon },
    { key: "f2", available: true, Icon: CheckCircleIcon },
    { key: "f3", available: true, Icon: GroupIcon },
    { key: "f4", available: true, Icon: RouteIcon },
    { key: "f5", available: false, Icon: DescriptionIcon },
    { key: "f6", available: false, Icon: WifiOffIcon },
  ] as const;

  return (
    <section id="features" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 sm:py-20">
      <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-xl">
          <span className="text-xs font-semibold tracking-wider text-secondary uppercase sm:text-sm">
            {t("featuresEyebrow")}
          </span>
          <h2 className="mt-2 font-headline text-2xl font-bold tracking-tight text-balance text-on-surface sm:text-3xl lg:text-4xl">
            {t("featuresTitle")}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-on-surface-variant sm:text-base">
          {t("featuresDescription")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map(({ key, available, Icon }) => (
          <article
            key={key}
            className="flex flex-col justify-between rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-6 shadow-xs transition-shadow hover:shadow-md"
          >
            <div>
              <div className="mb-5 flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-high text-primary-container">
                  <Icon className="h-5 w-5" />
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    available
                      ? "bg-secondary-container/45 text-on-secondary-container"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {available ? t("badgeAvailable") : t("badgePlanned")}
                </span>
              </div>
              <h3 className="mb-2 font-headline text-lg font-semibold text-on-surface">
                {t(`features.${key}Title`)}
              </h3>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {t(`features.${key}Description`)}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function HowItWorksSection() {
  const t = useTranslations("Landing");

  const steps = [
    { key: "s1", number: "1", badgeClass: "bg-primary-container text-on-primary" },
    { key: "s2", number: "2", badgeClass: "bg-secondary text-on-secondary" },
    { key: "s3", number: "3", badgeClass: "bg-primary-container text-on-primary" },
  ] as const;

  return (
    <section
      id="how-it-works"
      className="w-full border-y border-outline-variant/20 bg-surface-container-low py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="text-xs font-semibold tracking-wider text-secondary uppercase sm:text-sm">
            {t("howItWorksEyebrow")}
          </span>
          <h2 className="mt-2 font-headline text-2xl font-bold tracking-tight text-balance text-on-surface sm:text-3xl lg:text-4xl">
            {t("howItWorksTitle")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-on-surface-variant sm:text-base">
            {t("howItWorksDescription")}
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {steps.map(({ key, number, badgeClass }) => (
            <li
              key={key}
              className="rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-6 shadow-xs"
            >
              <div
                className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl font-headline text-base font-bold tabular-nums ${badgeClass}`}
              >
                {number}
              </div>
              <h3 className="mb-2 font-headline text-lg font-semibold text-on-surface">
                {t(`steps.${key}Title`)}
              </h3>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {t(`steps.${key}Description`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function BilingualShowcaseSection() {
  const locale = useLocale();
  const t = useTranslations("Landing");
  const targetLocale = locale === "fa" ? "en" : "fa";

  return (
    <section className="w-full border-y border-outline-variant/20 bg-surface-container-low py-16 sm:py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-outline-variant/25 bg-surface-container-lowest px-3.5 py-1 text-xs font-semibold text-on-surface shadow-xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-secondary" />
            <span>{t("bilingualBadge")}</span>
          </span>

          <h2 className="font-headline text-2xl font-bold tracking-tight text-balance text-on-surface sm:text-3xl">
            {t("bilingualTitle")}
          </h2>

          <p className="text-sm leading-relaxed text-on-surface-variant sm:text-base">
            {t("bilingualDescription")}
          </p>

          <div className="flex flex-col gap-2.5 pt-1 text-sm font-medium text-on-surface">
            <div className="flex items-center gap-2.5">
              <CheckCircleIcon className="h-4 w-4 shrink-0 text-secondary" />
              <span>{t("bilingualPoint1")}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <TranslateIcon className="h-4 w-4 shrink-0 text-secondary" />
              <span>{t("bilingualPoint2")}</span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href={`/${targetLocale}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-outline-variant/35 bg-surface-container-lowest px-4 text-sm font-semibold whitespace-nowrap text-on-surface shadow-xs transition-colors hover:bg-surface-container-high"
            >
              <TranslateIcon className="h-4 w-4 text-secondary" />
              <span>{t("bilingualSwitchCta")}</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          <div
            dir="ltr"
            className="flex flex-col justify-between rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-6 text-left shadow-xs"
          >
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">
                  {t("bilingualEnLabel")}
                </span>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-semibold text-on-surface">
                  {t("bilingualEnStatus")}
                </span>
              </div>
              <h3 className="font-headline text-base font-semibold text-on-surface">
                {t("bilingualEnTitle")}
              </h3>
              <p className="mt-1 mb-4 text-xs text-on-surface-variant">{t("bilingualEnMeta")}</p>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2 text-xs">
                  <span className="font-medium text-on-surface">{t("bilingualEnStudent1")}</span>
                  <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-semibold text-on-secondary-container">
                    {t("bilingualEnStatusBadge")}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2 text-xs">
                  <span className="font-medium text-on-surface">{t("bilingualEnStudent2")}</span>
                  <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-semibold text-on-secondary-container">
                    {t("bilingualEnStatusBadge")}
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-5 text-xs text-on-surface-variant">{t("bilingualEnFooter")}</p>
          </div>

          <div
            dir="rtl"
            className="flex flex-col justify-between rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-6 text-right shadow-xs"
          >
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-on-surface-variant">
                  {t("bilingualFaLabel")}
                </span>
                <span className="rounded-full bg-secondary-container/45 px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container">
                  {t("bilingualFaStatus")}
                </span>
              </div>
              <h3 className="text-base font-semibold text-on-surface">{t("bilingualFaTitle")}</h3>
              <p className="mt-1 mb-4 text-xs text-on-surface-variant">{t("bilingualFaMeta")}</p>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2 text-xs">
                  <span className="font-medium text-on-surface">{t("bilingualFaStudent1")}</span>
                  <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-semibold text-on-secondary-container">
                    {t("bilingualFaStatusBadge")}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2 text-xs">
                  <span className="font-medium text-on-surface">{t("bilingualFaStudent2")}</span>
                  <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-semibold text-on-secondary-container">
                    {t("bilingualFaStatusBadge")}
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-5 text-xs text-on-surface-variant">{t("bilingualFaFooter")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PricingSection() {
  const locale = useLocale();
  const t = useTranslations("Landing");
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);

  const freeFeatures = ["f1", "f2", "f3", "f4", "f5"] as const;
  const proFeatures = ["f1", "f2", "f3", "f4", "f5"] as const;

  const handleWaitlistSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (waitlistSubmitting) return;
    const trimmed = waitlistEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setWaitlistError(t("ctaEmailError"));
      return;
    }
    setWaitlistError(null);
    setWaitlistSubmitting(true);
    try {
      const response = await fetch("/api/v1/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      if (response.status === 204) {
        setWaitlistJoined(true);
      } else {
        setWaitlistError(t(response.status === 422 ? "ctaEmailError" : "pricingPro.waitlistError"));
      }
    } catch {
      setWaitlistError(t("pricingPro.waitlistError"));
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  return (
    <section id="pricing" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto mb-12 max-w-2xl text-center">
        <span className="text-xs font-semibold tracking-wider text-secondary uppercase sm:text-sm">
          {t("pricingEyebrow")}
        </span>
        <h2 className="mt-2 font-headline text-2xl font-bold tracking-tight text-balance text-on-surface sm:text-3xl lg:text-4xl">
          {t("pricingTitle")}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant sm:text-base">
          {t("pricingDescription")}
        </p>
      </div>

      <div className="mx-auto grid max-w-4xl grid-cols-1 items-stretch gap-6 md:grid-cols-2">
        {/* Free Tier */}
        <article className="flex flex-col justify-between rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-xs sm:p-8">
          <div>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-headline text-xl font-bold text-on-surface">
                  {t("pricingFree.title")}
                </h3>
                <p className="mt-1 text-xs text-on-surface-variant sm:text-sm">
                  {t("pricingFree.subtitle")}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-surface-container-high px-3 py-1 text-xs font-semibold text-on-surface">
                {t("pricingFree.badge")}
              </span>
            </div>

            <div className="mb-6 flex items-baseline gap-1.5">
              <span className="font-headline text-4xl font-bold tabular-nums text-on-surface sm:text-5xl">
                {t("pricingFree.price")}
              </span>
              <span className="text-sm text-on-surface-variant">{t("pricingFree.period")}</span>
            </div>

            <ul className="mb-8 flex flex-col gap-3">
              {freeFeatures.map((key) => (
                <li key={key} className="flex items-start gap-2.5 text-sm text-on-surface">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                  <span>{t(`pricingFree.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <Link
              href={`/${locale}/signup`}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-surface-container-low px-4 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-high"
            >
              {t("pricingFree.cta")}
            </Link>
            <p className="mt-2.5 text-center text-xs text-on-surface-variant">
              {t("pricingFree.footnote")}
            </p>
          </div>
        </article>

        {/* Pro Tier */}
        <article className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-secondary/25 bg-surface-container-lowest p-6 shadow-md sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 h-28 w-28 rounded-bl-full bg-secondary-container/25"
          />
          <div>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-headline text-xl font-bold text-on-surface">
                  {t("pricingPro.title")}
                </h3>
                <p className="mt-1 text-xs text-on-surface-variant sm:text-sm">
                  {t("pricingPro.subtitle")}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-secondary-container px-3 py-1 text-xs font-semibold text-on-secondary-container">
                {t("pricingPro.badge")}
              </span>
            </div>

            <div className="mb-6 flex items-baseline gap-1.5">
              <span className="font-headline text-4xl font-bold tabular-nums text-on-surface sm:text-5xl">
                {t("pricingPro.price")}
              </span>
              <span className="text-sm text-on-surface-variant">{t("pricingPro.period")}</span>
            </div>

            <ul className="mb-8 flex flex-col gap-3">
              {proFeatures.map((key) => (
                <li key={key} className="flex items-start gap-2.5 text-sm text-on-surface">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                  <span>{t(`pricingPro.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            {waitlistJoined ? (
              <div className="rounded-xl border border-secondary/25 bg-secondary-container/35 px-4 py-3 text-center text-xs font-semibold text-on-secondary-container sm:text-sm">
                {t("pricingPro.waitlistSuccess")}
              </div>
            ) : waitlistOpen ? (
              <form onSubmit={handleWaitlistSubmit} className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    disabled={waitlistSubmitting}
                    value={waitlistEmail}
                    onChange={(event) => setWaitlistEmail(event.target.value)}
                    placeholder={t("pricingPro.waitlistPlaceholder")}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-outline-variant/50 bg-surface-container-low px-3 text-sm text-on-surface outline-none focus:border-secondary focus:bg-surface-container-lowest"
                  />
                  <button
                    type="submit"
                    disabled={waitlistSubmitting}
                    className="h-11 shrink-0 rounded-xl bg-primary-container px-4 text-xs font-semibold whitespace-nowrap text-on-primary transition-colors hover:bg-inverse-surface disabled:opacity-60"
                  >
                    {t("pricingPro.waitlistSubmit")}
                  </button>
                </div>
                {waitlistError ? (
                  <p role="alert" className="text-xs font-medium text-error">{waitlistError}</p>
                ) : null}
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setWaitlistOpen(true)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-inverse-surface"
              >
                <BellIcon className="h-4 w-4" />
                <span>{t("pricingPro.cta")}</span>
              </button>
            )}
            <p className="mt-2.5 text-center text-xs text-on-surface-variant">
              {t("pricingPro.footnote")}
            </p>
          </div>
        </article>
      </div>

      <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-on-surface-variant sm:text-sm">
        <ShieldCheckIcon className="h-4 w-4 shrink-0 text-secondary" />
        <span>{t("pricingTrust")}</span>
      </p>
    </section>
  );
}

export function FounderStorySection() {
  const t = useTranslations("Landing");

  return (
    <section
      id="about-story"
      className="w-full border-y border-outline-variant/20 bg-surface-container-low py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-8 rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-6 shadow-xs sm:p-10 md:flex-row">
          <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-2xl border border-secondary/20 bg-surface-container-high text-primary-container sm:h-36 sm:w-36">
            <SchoolIcon className="h-10 w-10 text-secondary" />
            <span className="mt-2 font-headline text-sm font-bold tracking-tight text-on-surface">
              {t("storyAuthor")}
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <span className="text-xs font-semibold tracking-wider text-secondary uppercase sm:text-sm">
              {t("storyEyebrow")}
            </span>
            <h2 className="font-headline text-xl font-bold text-on-surface sm:text-2xl">
              {t("storyTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-on-surface-variant sm:text-base">
              &ldquo;{t("storyQuote1")}&rdquo;
            </p>
            <p className="text-sm leading-relaxed text-on-surface-variant sm:text-base">
              &ldquo;{t("storyQuote2")}&rdquo;
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
              <span className="font-headline font-semibold text-on-surface">
                {t("storyAuthor")}
              </span>
              <span className="text-on-surface-variant">— {t("storyRole")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FinalCtaSection() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("Landing");
  const isRtl = locale === "fa";

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const DirectionArrow = isRtl ? ArrowBackIcon : ArrowForwardIcon;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(t("ctaEmailError"));
      return;
    }
    setError(null);
    router.push(`/${locale}/signup?email=${encodeURIComponent(trimmed)}`);
  };

  return (
    <section id="get-started" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 sm:py-20">
      <div className="relative flex flex-col items-center overflow-hidden rounded-2xl bg-primary-container px-6 py-12 text-center text-on-primary sm:px-12 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-secondary/20 blur-3xl"
        />

        <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-surface-container-lowest/10 px-4 py-1.5 text-xs font-medium text-surface-container-low">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-secondary-container" />
          <span>{t("ctaBadge")}</span>
        </div>

        <h2 className="max-w-2xl font-headline text-2xl font-bold tracking-tight text-balance text-surface-container-lowest sm:text-4xl">
          {t("ctaTitle")}
        </h2>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-primary-fixed-dim sm:text-base">
          {t("ctaDescription")}
        </p>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-8 flex w-full max-w-md flex-col gap-2.5 sm:flex-row"
        >
          <input
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(null);
            }}
            placeholder={t("ctaEmailPlaceholder")}
            aria-label={t("ctaEmailPlaceholder")}
            className="h-12 flex-1 rounded-xl bg-surface-container-lowest px-4 text-sm text-on-surface outline-none placeholder:text-on-surface-variant/65 focus:ring-2 focus:ring-secondary-container"
          />
          <button
            type="submit"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-secondary px-5 text-sm font-semibold whitespace-nowrap text-on-secondary shadow-md transition-colors hover:bg-on-secondary-container"
          >
            <span>{t("ctaSubmit")}</span>
            <DirectionArrow className="h-4 w-4" />
          </button>
        </form>

        {error ? (
          <p role="alert" className="mt-2.5 text-xs font-medium text-error-container">
            {error}
          </p>
        ) : null}

        <p className="mt-5 text-xs text-primary-fixed-dim sm:text-sm">{t("ctaTrust")}</p>
      </div>
    </section>
  );
}

export function LandingFooter() {
  const locale = useLocale();
  const t = useTranslations("Landing");
  const langT = useTranslations("LanguageSwitcher");

  return (
    <footer className="w-full border-t border-outline-variant/25 bg-surface-container-low">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
        <div className="grid grid-cols-1 gap-8 pb-10 md:grid-cols-12">
          <div className="flex flex-col gap-3 md:col-span-5">
            <Link href={`/${locale}`} className="flex w-fit items-center gap-2.5">
              <Image
                src="/brand/symbol-only-transparent.png"
                alt={t("brandName")}
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <span className="font-headline text-lg font-bold text-on-surface">
                {t("brandName")}
              </span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-on-surface-variant">
              {t("footerTagline")}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 md:col-span-2">
            <h3 className="text-sm font-semibold text-on-surface">{t("footerProduct")}</h3>
            <a
              href="#features"
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("navFeatures")}
            </a>
            <a
              href="#how-it-works"
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("navHowItWorks")}
            </a>
            <a
              href="#interactive-showcase"
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("navShowcase")}
            </a>
            <a
              href="#pricing"
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("navPricing")}
            </a>
          </div>

          <div className="flex flex-col gap-2.5 md:col-span-2">
            <h3 className="text-sm font-semibold text-on-surface">{t("footerResources")}</h3>
            <a
              href="#about-story"
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("navAbout")}
            </a>
            <Link
              href={`/${locale}/signin`}
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("signIn")}
            </Link>
            <Link
              href={`/${locale}/signup`}
              className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
            >
              {t("getStarted")}
            </Link>
          </div>

          <div className="flex flex-col gap-2.5 md:col-span-3">
            <h3 className="text-sm font-semibold text-on-surface">{t("footerLocaleTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("footerLocaleHint")}</p>
            <div
              aria-label={langT("label")}
              className="inline-flex w-fit items-center rounded-full bg-surface-container-highest p-1"
            >
              <Link
                href="/en"
                aria-current={locale === "en" ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  locale === "en"
                    ? "bg-surface-container-lowest text-on-surface shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                English (US)
              </Link>
              <Link
                href="/fa"
                aria-current={locale === "fa" ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  locale === "fa"
                    ? "bg-surface-container-lowest text-on-surface shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                فارسی (دری)
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-outline-variant/20 pt-6 text-xs text-on-surface-variant">
          <p>{t("footerCopyright")}</p>
        </div>
      </div>
    </footer>
  );
}
