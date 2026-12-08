"use client";

import { useMutation } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import {
  BarChartIcon,
  CalendarIcon,
  CloseIcon,
  DashboardIcon,
  GroupIcon,
  LogOutIcon,
  MenuIcon,
  SchoolIcon,
  SettingsIcon,
  ShieldIcon,
} from "@/components/icons";
import { useAuth } from "@/lib/auth-context";
import { readTeacherPreferences } from "@/lib/teacher-preferences";

function getInitials(name?: string | null): string {
  if (!name) return "T";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function WorkspaceShell({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const { user, signOut } = useAuth();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("Dashboard");
  const authT = useTranslations("Auth");
  const languageT = useTranslations("LanguageSwitcher");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => router.replace(`/${locale}/signin`),
  });

  const prefs = readTeacherPreferences(user?.id);
  const roleLabel =
    prefs.roleTitle ||
    (user?.role === "ADMIN" ? t("adminRoleLabel") : t("teacherRoleLabel"));

  const navItems = [
    {
      key: "overview",
      label: t("overview"),
      href: `/${locale}/home`,
      active: pathname === `/${locale}/home`,
      icon: DashboardIcon,
    },
    {
      key: "classes",
      label: t("classes"),
      href: `/${locale}/home/classes`,
      active: pathname.startsWith(`/${locale}/home/classes`),
      icon: SchoolIcon,
    },
    {
      key: "students",
      label: t("students"),
      href: `/${locale}/home/students`,
      active: pathname.startsWith(`/${locale}/home/students`),
      icon: GroupIcon,
    },
    {
      key: "schedule",
      label: t("schedule"),
      href: `/${locale}/home/schedule`,
      active: pathname.startsWith(`/${locale}/home/schedule`),
      icon: CalendarIcon,
    },
    {
      key: "reports",
      label: t("reports"),
      href: `/${locale}/home/reports`,
      active: pathname.startsWith(`/${locale}/home/reports`),
      icon: BarChartIcon,
    },
    {
      key: "settings",
      label: t("settings"),
      href: `/${locale}/home/settings`,
      active:
        pathname.startsWith(`/${locale}/home/settings`) ||
        pathname.startsWith(`/${locale}/home/account`),
      icon: SettingsIcon,
    },
    ...(user?.role === "ADMIN"
      ? [
          {
            key: "admin",
            label: t("admin"),
            href: `/${locale}/home/admin/users`,
            active: pathname.startsWith(`/${locale}/home/admin`),
            icon: ShieldIcon,
          },
        ]
      : []),
  ];

  const switchedLocalePath = (targetLocale: "en" | "fa") => {
    if (!pathname) return `/${targetLocale}/home`;
    const segments = pathname.split("/");
    if (segments[1] === "en" || segments[1] === "fa") {
      segments[1] = targetLocale;
      return segments.join("/") || `/${targetLocale}/home`;
    }
    return `/${targetLocale}${pathname}`;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div className="flex flex-col">
        <div className="mb-8 flex items-center justify-between gap-2 px-2">
          <Link
            href={`/${locale}/home`}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 min-w-0"
          >
            <Image
              src="/brand/symbol-only-transparent.png"
              alt="Instrimate"
              width={40}
              height={32}
              priority
              className="h-9 w-9 shrink-0 rounded-lg object-contain"
            />
            <div className="flex min-w-0 flex-col">
              <span className="font-headline text-xl font-bold leading-none tracking-tight text-on-surface">
                Instrimate
              </span>
              <span className="mt-1 truncate text-xs font-medium text-on-surface-variant">
                {t("eyebrow")}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label={t("closeMenu")}
            className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container-low lg:hidden"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label={t("navigation")} className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={
                  item.active
                    ? "flex items-center gap-3 rounded-e-lg border-s-2 border-secondary bg-surface-container-low/80 px-3 py-2.5 text-sm font-semibold text-secondary transition-colors duration-200"
                    : "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-on-surface-variant transition-colors duration-200 hover:bg-surface-container-low hover:text-on-surface"
                }
              >
                <Icon filled={item.active} className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-outline-variant/60 pt-4">
        <div
          aria-label={languageT("label")}
          className="flex items-center justify-between rounded-lg bg-surface-container-low/70 px-3 py-1.5 text-xs"
        >
          <Link
            href={switchedLocalePath("fa")}
            aria-current={locale === "fa" ? "page" : undefined}
            onClick={() => setMobileMenuOpen(false)}
            className={
              locale === "fa"
                ? "font-semibold text-secondary"
                : "text-on-surface-variant hover:text-on-surface"
            }
          >
            {languageT("persian")}
          </Link>
          <span aria-hidden="true" className="text-outline-variant">
            /
          </span>
          <Link
            href={switchedLocalePath("en")}
            aria-current={locale === "en" ? "page" : undefined}
            onClick={() => setMobileMenuOpen(false)}
            className={
              locale === "en"
                ? "font-semibold text-secondary"
                : "text-on-surface-variant hover:text-on-surface"
            }
          >
            {languageT("english")}
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low p-2.5">
          <Link
            href={`/${locale}/home/settings`}
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-0.5 transition-colors hover:opacity-90"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant/70 bg-secondary-container/70 font-headline text-xs font-bold text-on-secondary-container">
              {getInitials(user?.name)}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-xs font-semibold text-on-surface">
                {user?.name}
              </span>
              <span className="truncate text-[11px] text-on-surface-variant">
                {roleLabel}
              </span>
            </div>
          </Link>
          <button
            type="button"
            disabled={logout.isPending}
            title={authT("signoutAction")}
            aria-label={authT("signoutAction")}
            onClick={() => logout.mutate()}
            className="shrink-0 rounded-lg p-2 text-on-surface-variant transition-colors hover:bg-surface-container-lowest hover:text-error disabled:opacity-50"
          >
            <LogOutIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 border-e border-outline-variant/80 bg-surface-container-lowest lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-outline-variant/70 bg-surface-container-lowest/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href={`/${locale}/home`} className="flex items-center gap-2.5">
          <Image
            src="/brand/symbol-only-transparent.png"
            alt="Instrimate"
            width={32}
            height={26}
            className="h-7 w-7 object-contain"
          />
          <span className="font-headline text-base font-bold text-on-surface">
            Instrimate
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label={t("openMenu")}
          className="rounded-lg border border-outline-variant/70 p-2 text-on-surface-variant hover:bg-surface-container-low"
        >
          <MenuIcon className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-on-surface/25 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 h-full w-72 max-w-[85vw] border-e border-outline-variant bg-surface-container-lowest shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="lg:ps-64">
        <main className="min-h-screen w-full bg-surface">{children}</main>
      </div>
    </div>
  );
}
