export function localISODate(value = new Date()): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dateFromISO(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

export function formatReportDate(value: string, locale: "en" | "fa"): string {
  const date = dateFromISO(value);
  const formatter = new Intl.DateTimeFormat(
    locale === "fa" ? "fa-IR-u-ca-persian" : "en-US",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      calendar: locale === "fa" ? "persian" : "gregory",
    },
  );
  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}/${get("month")}/${get("day")}`;
}

export function datePickerValue(value: string): Date {
  return dateFromISO(value);
}
