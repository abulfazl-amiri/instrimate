import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { HeroAttendanceDemo } from "@/components/landing/hero-attendance-demo";
import { LandingHeader } from "@/components/landing/landing-header";
import {
  BilingualShowcaseSection,
  CoreFeaturesSection,
  FinalCtaSection,
  FounderStorySection,
  HowItWorksSection,
  LandingFooter,
  PricingSection,
  ValuePropositionSection,
} from "@/components/landing/landing-sections";
import { ProductShowcase } from "@/components/landing/product-showcase";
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

  return (
    <div className="flex min-h-screen flex-col bg-surface text-on-surface">
      <LandingHeader />
      <main className="flex-1">
        <HeroAttendanceDemo />
        <ValuePropositionSection />
        <CoreFeaturesSection />
        <HowItWorksSection />
        <ProductShowcase />
        <BilingualShowcaseSection />
        <PricingSection />
        <FounderStorySection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
