export type AppLocale = "fa" | "en";
export type ReportPeriod = "daily" | "weekly" | "monthly" | "yearly";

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

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getWeekStart(date: Date, locale: string): Date {
  const start = startOfDay(date);
  const day = start.getDay();
  // Persian week begins on Saturday (6); English week begins on Monday (1).
  const weekStartsOn = locale === "fa" ? 6 : 1;
  const diff = (day - weekStartsOn + 7) % 7;
  return addDays(start, -diff);
}

export function getWeekDays(anchor: Date, locale: string): Date[] {
  const start = getWeekStart(anchor, locale);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function getWeekRange(anchor: Date, locale: string): {
  start: Date;
  end: Date;
  from: string;
  to: string;
} {
  const start = getWeekStart(anchor, locale);
  const end = addDays(start, 7);
  return { start, end, from: start.toISOString(), to: end.toISOString() };
}

export function getPeriodRange(
  anchor: Date,
  period: ReportPeriod,
  locale: string,
): { start: Date; endInclusive: Date; from: string; to: string } {
  const base = startOfDay(anchor);
  if (period === "daily") {
    const endExclusive = addDays(base, 1);
    return {
      start: base,
      endInclusive: base,
      from: base.toISOString(),
      to: endExclusive.toISOString(),
    };
  }
  if (period === "weekly") {
    const start = getWeekStart(base, locale);
    const endExclusive = addDays(start, 7);
    return {
      start,
      endInclusive: addDays(start, 6),
      from: start.toISOString(),
      to: endExclusive.toISOString(),
    };
  }
  if (period === "monthly") {
    const start = new Date(base.getFullYear(), base.getMonth(), 1);
    const endExclusive = new Date(base.getFullYear(), base.getMonth() + 1, 1);
    return {
      start,
      endInclusive: addDays(endExclusive, -1),
      from: start.toISOString(),
      to: endExclusive.toISOString(),
    };
  }
  const start = new Date(base.getFullYear(), 0, 1);
  const endExclusive = new Date(base.getFullYear() + 1, 0, 1);
  return {
    start,
    endInclusive: addDays(endExclusive, -1),
    from: start.toISOString(),
    to: endExclusive.toISOString(),
  };
}

export function formatPeriodLabel(
  start: Date,
  endInclusive: Date,
  period: ReportPeriod,
  locale: string,
): string {
  const intlLocale = locale === "fa" ? "fa-IR" : "en-US";
  const calendar = locale === "fa" ? "persian" : "gregory";
  if (period === "daily") {
    return new Intl.DateTimeFormat(intlLocale, {
      calendar,
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(start);
  }
  if (period === "yearly") {
    return new Intl.DateTimeFormat(intlLocale, {
      calendar,
      year: "numeric",
    }).format(start);
  }
  const startText = new Intl.DateTimeFormat(intlLocale, {
    calendar,
    month: "short",
    day: "numeric",
  }).format(start);
  const endText = new Intl.DateTimeFormat(intlLocale, {
    calendar,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(endInclusive);
  return `${startText} – ${endText}`;
}

export function formatTimeOnly(value: string | Date, locale: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: locale !== "fa",
  }).format(date);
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
