import type { Locale } from "../providers";

export type ReportPeriod = "daily" | "weekly" | "monthly" | "yearly";

export function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getLocalDayRange(anchor = new Date()): { from: string; to: string } {
  const start = startOfDay(anchor);
  const end = addDays(start, 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function getWeekStart(date: Date, locale: Locale): Date {
  const start = startOfDay(date);
  const day = start.getDay();
  // Saturday = 6 starts the week in Dari/Persian; Monday = 1 in English.
  const firstDayOfWeek = locale === "fa" ? 6 : 1;
  const diff = (day - firstDayOfWeek + 7) % 7;
  start.setDate(start.getDate() - diff);
  return start;
}

export function getWeekDays(anchor: Date, locale: Locale): Date[] {
  const start = getWeekStart(anchor, locale);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function getWeekRange(anchor: Date, locale: Locale): { from: Date; to: Date } {
  const from = getWeekStart(anchor, locale);
  const to = addDays(from, 7);
  return { from, to };
}

export function getPeriodRange(
  anchor: Date,
  period: ReportPeriod,
  locale: Locale,
): { from: Date; to: Date } {
  const base = startOfDay(anchor);
  if (period === "daily") {
    return { from: base, to: addDays(base, 1) };
  }
  if (period === "weekly") {
    return getWeekRange(base, locale);
  }
  if (period === "monthly") {
    const from = new Date(base.getFullYear(), base.getMonth(), 1);
    const to = new Date(base.getFullYear(), base.getMonth() + 1, 1);
    return { from, to };
  }
  const from = new Date(base.getFullYear(), 0, 1);
  const to = new Date(base.getFullYear() + 1, 0, 1);
  return { from, to };
}

export function formatHeaderDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatMonthYear(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatShortWeekday(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    weekday: "short",
  }).format(date);
}

export function formatDayNumber(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    day: "numeric",
  }).format(date);
}

export function formatPeriodLabel(
  anchor: Date,
  period: ReportPeriod,
  locale: Locale,
): string {
  const calendar = locale === "fa" ? "persian" : "gregory";
  const tag = locale === "fa" ? "fa-IR" : "en-US";
  if (period === "daily") {
    return new Intl.DateTimeFormat(tag, { calendar, dateStyle: "medium" }).format(anchor);
  }
  if (period === "weekly") {
    const { from, to } = getWeekRange(anchor, locale);
    const inclusiveEnd = addDays(to, -1);
    const startFmt = new Intl.DateTimeFormat(tag, {
      calendar,
      month: "short",
      day: "numeric",
    }).format(from);
    const endFmt = new Intl.DateTimeFormat(tag, {
      calendar,
      month: "short",
      day: "numeric",
    }).format(inclusiveEnd);
    return `${startFmt} – ${endFmt}`;
  }
  if (period === "monthly") {
    return new Intl.DateTimeFormat(tag, {
      calendar,
      month: "long",
      year: "numeric",
    }).format(anchor);
  }
  return new Intl.DateTimeFormat(tag, { calendar, year: "numeric" }).format(anchor);
}

export function formatTimeOnly(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatTimeRange(
  startsAt: string,
  endsAt: string | null,
  locale: Locale,
): string {
  const start = formatTimeOnly(startsAt, locale);
  if (!endsAt) return start;
  return `${start} – ${formatTimeOnly(endsAt, locale)}`;
}
