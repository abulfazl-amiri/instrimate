import Link from "next/link";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ApiStatus } from "../api-status";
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
  const t = await getTranslations("Home");
  const languageT = await getTranslations("LanguageSwitcher");

  return (
    <main className="mx-auto max-w-xl p-8 text-start">
      <nav aria-label={languageT("label")} className="mb-8 flex justify-end gap-4 text-sm">
        <Link href="/fa" aria-current={locale === "fa" ? "page" : undefined}>
          {languageT("persian")}
        </Link>
        <Link href="/en" aria-current={locale === "en" ? "page" : undefined}>
          {languageT("english")}
        </Link>
      </nav>
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-gray-600">{t("description")}</p>
      <div className="mt-6 flex gap-4 text-sm">
        <Link className="rounded-md bg-indigo-700 px-4 py-2 text-white" href={`/${locale}/signup`}>
          {t("signup")}
        </Link>
        <Link className="rounded-md border border-gray-300 px-4 py-2" href={`/${locale}/signin`}>
          {t("signin")}
        </Link>
      </div>
      <ApiStatus />
    </main>
  );
}
