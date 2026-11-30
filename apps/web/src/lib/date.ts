export type AppLocale = "fa" | "en";

export function formatDate(date: Date | string, locale: AppLocale): string {
  const value = typeof date === "string" ? new Date(date) : date;
  if (!Number.isFinite(value.getTime())) {
    throw new RangeError("Invalid date");
  }

  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(value);
}
