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

export function getLocalDayRange(date = new Date()): { from: string; to: string } {
  const from = new Date(date);
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function formatDateTimeLocalInTimezone(value: string, timezone: string): string {
  const parts = getZonedParts(new Date(value), timezone);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function dateTimeLocalToIso(value: string, timezone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new RangeError("Enter a valid local date and time");

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const target = Date.UTC(
    Number(yearText),
    Number(monthText) - 1,
    Number(dayText),
    Number(hourText),
    Number(minuteText),
  );
  let guess = target;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getZonedParts(new Date(guess), timezone);
    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    const adjustment = target - represented;
    guess += adjustment;
    if (adjustment === 0) break;
  }

  const resolved = getZonedParts(new Date(guess), timezone);
  if (
    resolved.year !== yearText ||
    resolved.month !== monthText ||
    resolved.day !== dayText ||
    resolved.hour !== hourText ||
    resolved.minute !== minuteText
  ) {
    throw new RangeError("That local time does not exist in the selected time zone");
  }

  return new Date(guess).toISOString();
}

function getZonedParts(date: Date, timezone: string): Record<string, string> {
  if (!Number.isFinite(date.getTime())) throw new RangeError("Invalid date");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(
    parts
      .filter(({ type }) => ["year", "month", "day", "hour", "minute"].includes(type))
      .map(({ type, value }) => [type, value]),
  );
}
