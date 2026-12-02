import Link from "next/link";
import Image from "next/image";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: "Metadata" });
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const t = await getTranslations("Landing");
  const languageT = await getTranslations("LanguageSwitcher");
  const arrow = locale === "fa" ? "←" : "→";

  return (
    <main className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <header className="border-b border-[#e2e8f0] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-4 sm:px-8">
          <Link
            href={`/${locale}`}
            aria-label={t("brandHome")}
            className="inline-flex shrink-0"
          >
            <Image
              src="/brand/logo-primary-transparent.png"
              alt="Instrimate"
              width={672}
              height={116}
              priority
              className="h-auto w-32 sm:w-40"
            />
          </Link>

          <nav aria-label={t("mainNavigation")} className="hidden items-center gap-8 text-sm text-[#45464d] md:flex">
            <Link className="transition-colors hover:text-[#006a61]" href="#features">
              {t("featuresLink")}
            </Link>
            <Link className="transition-colors hover:text-[#006a61]" href="#how-it-works">
              {t("howItWorksLink")}
            </Link>
          </nav>

          <div className="flex items-center gap-3 sm:gap-5">
            <nav aria-label={languageT("label")} className="flex items-center gap-2 text-sm">
              <Link
                href="/fa"
                aria-current={locale === "fa" ? "page" : undefined}
                className={locale === "fa" ? "font-semibold text-[#006a61]" : "text-[#64748b] hover:text-[#0b1c30]"}
              >
                {languageT("persian")}
              </Link>
              <span aria-hidden="true" className="text-[#c6c6cd]">/</span>
              <Link
                href="/en"
                aria-current={locale === "en" ? "page" : undefined}
                className={locale === "en" ? "font-semibold text-[#006a61]" : "text-[#64748b] hover:text-[#0b1c30]"}
              >
                {languageT("english")}
              </Link>
            </nav>
            <Link
              href={`/${locale}/signin`}
              className="hidden text-sm font-medium text-[#45464d] transition-colors hover:text-[#006a61] sm:inline"
            >
              {t("signIn")}
            </Link>
            <Link
              href={`/${locale}/signup`}
              className="rounded-lg bg-[#0b1c30] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#213145] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006a61]"
            >
              {t("getStarted")}
            </Link>
          </div>
        </div>
      </header>

      <section className="overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1fr_0.95fr] lg:gap-16 lg:py-28">
          <div className="max-w-2xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#c6e7e2] bg-[#e8f6f3] px-3.5 py-2 text-sm font-medium text-[#006a61]">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#14b8a6]" />
              {t("eyebrow")}
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-[#0b1c30] sm:text-5xl sm:leading-[1.15] lg:text-6xl">
              {t("heroTitle")}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-[#45464d]">
              {t("heroDescription")}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={`/${locale}/signup`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#006a61] px-5 py-3.5 font-semibold text-white transition-colors hover:bg-[#005049] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006a61]"
              >
                {t("primaryAction")}
                <span aria-hidden="true">{arrow}</span>
              </Link>
              <Link
                href="#features"
                className="rounded-lg px-4 py-3.5 font-semibold text-[#0b1c30] transition-colors hover:bg-[#eff4ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006a61]"
              >
                {t("secondaryAction")}
              </Link>
            </div>
            <p className="mt-5 text-sm text-[#64748b]">{t("heroNote")}</p>
          </div>

          <div
            role="img"
            aria-label={t("previewDescription")}
            className="relative mx-auto w-full max-w-xl"
          >
            <div aria-hidden="true" className="absolute -inset-5 -z-10 rounded-[2rem] bg-[#e5eeff] sm:-inset-8" />
            <div className="rounded-2xl border border-[#c6c6cd] bg-white p-4 shadow-[0_20px_60px_-32px_rgba(11,28,48,0.28)] sm:p-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#eff4ff] pb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#64748b]">
                    {t("previewLabel")}
                  </p>
                  <h2 className="mt-2 text-xl font-bold text-[#0b1c30] sm:text-2xl">
                    {t("previewTitle")}
                  </h2>
                </div>
                <span className="rounded-full bg-[#e8f6f3] px-3 py-1.5 text-xs font-semibold text-[#006a61]">
                  {t("previewToday")}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-4">
                  <p className="text-sm text-[#64748b]">{t("previewClasses")}</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#0b1c30]">04</p>
                </div>
                <div className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-4">
                  <p className="text-sm text-[#64748b]">{t("previewStudents")}</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#0b1c30]">18</p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#e2e8f0] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#64748b]">{t("previewNextClass")}</p>
                    <p className="mt-1 font-semibold text-[#0b1c30]">{t("previewClassName")}</p>
                  </div>
                  <span className="rounded-md bg-[#fffbeb] px-2.5 py-1.5 text-xs font-semibold text-[#92400e]">
                    {t("previewScheduled")}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#eff4ff] pt-4 text-sm">
                  <span className="text-[#64748b]">{t("previewAttendance")}</span>
                  <span className="font-semibold tabular-nums text-[#006a61]">16 / 18</span>
                </div>
                <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-[#eff4ff]">
                  <div className="h-full w-[88%] rounded-full bg-[#14b8a6]" />
                </div>
              </div>
              <p className="mt-4 text-center text-xs text-[#64748b]">{t("previewDisclaimer")}</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="border-y border-[#e2e8f0] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#006a61]">{t("featuresEyebrow")}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0b1c30] sm:text-4xl">
              {t("featuresTitle")}
            </h2>
            <p className="mt-4 text-base leading-7 text-[#45464d]">{t("featuresDescription")}</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <article className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-6 sm:p-7">
              <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#e5eeff] text-lg font-bold text-[#0b1c30]">01</span>
              <h3 className="mt-5 text-lg font-semibold text-[#0b1c30]">{t("featureOneTitle")}</h3>
              <p className="mt-2 leading-7 text-[#45464d]">{t("featureOneDescription")}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-6 sm:p-7">
              <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#e8f6f3] text-lg font-bold text-[#006a61]">02</span>
              <h3 className="mt-5 text-lg font-semibold text-[#0b1c30]">{t("featureTwoTitle")}</h3>
              <p className="mt-2 leading-7 text-[#45464d]">{t("featureTwoDescription")}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-[#f8f9ff] p-6 sm:p-7">
              <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#fff4df] text-lg font-bold text-[#92400e]">03</span>
              <h3 className="mt-5 text-lg font-semibold text-[#0b1c30]">{t("featureThreeTitle")}</h3>
              <p className="mt-2 leading-7 text-[#45464d]">{t("featureThreeDescription")}</p>
            </article>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#006a61]">{t("howItWorksEyebrow")}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0b1c30] sm:text-4xl">
              {t("howItWorksTitle")}
            </h2>
            <p className="mt-4 leading-7 text-[#45464d]">{t("howItWorksDescription")}</p>
          </div>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            <li className="rounded-xl border border-[#e2e8f0] bg-white p-6">
              <span className="text-sm font-semibold text-[#006a61]">01</span>
              <h3 className="mt-3 font-semibold text-[#0b1c30]">{t("stepOneTitle")}</h3>
              <p className="mt-2 leading-7 text-[#45464d]">{t("stepOneDescription")}</p>
            </li>
            <li className="rounded-xl border border-[#e2e8f0] bg-white p-6">
              <span className="text-sm font-semibold text-[#006a61]">02</span>
              <h3 className="mt-3 font-semibold text-[#0b1c30]">{t("stepTwoTitle")}</h3>
              <p className="mt-2 leading-7 text-[#45464d]">{t("stepTwoDescription")}</p>
            </li>
            <li className="rounded-xl border border-[#e2e8f0] bg-white p-6">
              <span className="text-sm font-semibold text-[#006a61]">03</span>
              <h3 className="mt-3 font-semibold text-[#0b1c30]">{t("stepThreeTitle")}</h3>
              <p className="mt-2 leading-7 text-[#45464d]">{t("stepThreeDescription")}</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 sm:pb-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 rounded-2xl bg-[#131b2e] px-6 py-10 text-white sm:px-10 sm:py-12 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("closingTitle")}</h2>
            <p className="mt-3 leading-7 text-[#d3e4fe]">{t("closingDescription")}</p>
          </div>
          <Link
            href={`/${locale}/signup`}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-5 py-3 font-semibold text-[#131b2e] transition-colors hover:bg-[#eff4ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {t("primaryAction")}
            <span aria-hidden="true">{arrow}</span>
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#e2e8f0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-sm text-[#64748b] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link
            href={`/${locale}`}
            aria-label={t("brandHome")}
            className="inline-flex shrink-0"
          >
            <Image
              src="/brand/logo-primary-transparent.png"
              alt="Instrimate"
              width={672}
              height={116}
              className="h-auto w-36"
            />
          </Link>
          <div className="flex items-center justify-between gap-5 sm:justify-end">
            <p>{t("footerText")}</p>
            <Link
              href={`/${locale}/signin`}
              className="font-medium text-[#45464d] transition-colors hover:text-[#006a61] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006a61]"
            >
              {t("signIn")}
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
