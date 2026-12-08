import type { Locale } from "../../providers";
import type { DailyReport, ReporterStudent } from "./api";
import type { StudentRecord } from "../../lib/api";
import type { ReporterMessage } from "./strings";
import { reporterText } from "./strings";

type ExportRow = {
  index: number;
  className: string;
  date: string;
  student: Pick<StudentRecord, "id" | "name" | "fatherName">;
  entry: DailyReport["records"][number];
};

export function reportRows(
  className: string,
  date: string,
  students: StudentRecord[],
  entries: DailyReport["records"],
): ExportRow[] {
  const entryByStudent = new Map(entries.map((entry) => [entry.studentId, entry]));
  return students.map((student, index) => ({
    index: index + 1,
    className,
    date,
    student,
    entry: entryByStudent.get(student.id) ?? {
      studentId: student.id,
      studentName: student.name,
      status: null,
      note: null,
      markedAt: null,
      performance: null,
      homework: null,
      updatedAt: null,
    },
  }));
}

function valueFor(
  locale: Locale,
  value: Exclude<
    DailyReport["records"][number]["status"] |
      DailyReport["records"][number]["performance"] |
      DailyReport["records"][number]["homework"],
    null
  > | null,
): string {
  const key: Partial<Record<NonNullable<typeof value>, ReporterMessage>> = {
    PRESENT: "present",
    ABSENT: "absent",
    EXCELLENT: "excellent",
    GOOD: "good",
    WEAK: "weak",
    DONE: "done",
    INCOMPLETE: "incomplete",
    NOT_DONE: "notDone",
    NO_HOMEWORK: "noHomework",
  };
  return value ? reporterText(locale, key[value] ?? "needsWork") : "—";
}

export function buildDailyText(
  locale: Locale,
  className: string,
  date: string,
  rows: ExportRow[],
): string {
  const lines = [
    reporterText(locale, "daily"),
    "",
    `${reporterText(locale, "classes")}: ${className}`,
    `${reporterText(locale, "chooseDate")}: ${date}`,
    "",
  ];
  let present = 0;
  const absent: string[] = [];
  for (const row of rows) {
    const { entry, student, index } = row;
    if (entry.status === "PRESENT") present += 1;
    if (entry.status === "ABSENT") absent.push(student.name);
    lines.push(`${index}. ${student.name}`);
    lines.push(`${reporterText(locale, "father")}: ${student.fatherName || "—"}`);
    lines.push(
      `${reporterText(locale, "attendance")}: ${valueFor(locale, entry.status)}`,
    );
    if (entry.status !== "ABSENT") {
      lines.push(
        `${reporterText(locale, "schoolwork")}: ${valueFor(locale, entry.performance)}`,
      );
      lines.push(
        `${reporterText(locale, "homework")}: ${valueFor(locale, entry.homework)}`,
      );
    }
    if (entry.note?.trim()) lines.push(`${reporterText(locale, "note")}: ${entry.note.trim()}`);
    lines.push("");
  }
  lines.push(`${reporterText(locale, "present")}: ${present}/${rows.length}`);
  if (absent.length) lines.push(`${reporterText(locale, "absent")}: ${absent.join(", ")}`);
  return lines.join("\n");
}

export function buildDailyCsv(locale: Locale, rows: ExportRow[]): string {
  const headers = [
    "#",
    reporterText(locale, "classes"),
    reporterText(locale, "chooseDate"),
    reporterText(locale, "students"),
    reporterText(locale, "father"),
    reporterText(locale, "attendance"),
    reporterText(locale, "schoolwork"),
    reporterText(locale, "homework"),
    reporterText(locale, "note"),
  ];
  const data = rows.map(({ index, className, date, student, entry }) => [
    String(index),
    className,
    date,
    student.name,
    student.fatherName ?? "—",
    valueFor(locale, entry.status),
    entry.status === "ABSENT" ? "—" : valueFor(locale, entry.performance),
    entry.status === "ABSENT" ? "—" : valueFor(locale, entry.homework),
    entry.note ?? "",
  ]);
  return [headers, ...data]
    .map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(","))
    .join("\n");
}

export function isProfileComplete(student: ReporterStudent): boolean {
  return Boolean(
    student.name.trim() &&
      student.fatherName?.trim() &&
      student.phone?.trim() &&
      student.registrationId?.trim() &&
      Number(student.registrationFee) > 0 &&
      student.registrationStart &&
      student.registrationEnd,
  );
}

export function registrationState(
  student: ReporterStudent,
  todayISO: string,
): "active" | "expired" | "inactive" | "none" {
  if (!student.registrationId?.trim() || Number(student.registrationFee) <= 0) {
    return "inactive";
  }
  if (!student.registrationStart && !student.registrationEnd) return "none";
  return student.registrationEnd && student.registrationEnd < todayISO
    ? "expired"
    : "active";
}

export function registrationMonth(value: string | null, locale: Locale): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat(
    locale === "fa" ? "fa-IR-u-ca-persian" : "en-US",
    { year: "numeric", month: "2-digit", calendar: locale === "fa" ? "persian" : "gregory" },
  ).formatToParts(new Date(`${value.slice(0, 10)}T12:00:00`));
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  return `${year}/${month}`;
}

export function addISODate(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getJalaliParts(value: string) {
  const parts = new Intl.DateTimeFormat("en-u-ca-persian", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    calendar: "persian",
  }).formatToParts(new Date(`${value}T12:00:00`));
  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
  };
}

function startOfJalaliPeriod(value: string, unit: "month" | "year"): string {
  let start = value;
  const target = getJalaliParts(value);
  while (true) {
    const previous = addISODate(start, -1);
    const currentParts = getJalaliParts(previous);
    if (
      currentParts.year !== target.year ||
      (unit === "month" && currentParts.month !== target.month)
    ) {
      return start;
    }
    start = previous;
  }
}

export function reportPeriod(
  today: string,
  kind: "week" | "month" | "year",
  offset: number,
): { from: string; to: string } {
  if (kind === "week") {
    let from = today;
    while (new Date(`${from}T12:00:00`).getDay() !== 6) from = addISODate(from, -1);
    from = addISODate(from, offset * 7);
    return { from, to: addISODate(from, 6) };
  }
  let from = startOfJalaliPeriod(today, kind);
  const step = offset < 0 ? -1 : 1;
  for (let index = 0; index < Math.abs(offset); index += 1) {
    const anchor = addISODate(from, step < 0 ? -1 : 35);
    from = startOfJalaliPeriod(anchor, kind);
  }
  let to = from;
  while (getJalaliParts(addISODate(to, 1))[kind === "month" ? "month" : "year"] ===
    getJalaliParts(from)[kind === "month" ? "month" : "year"]) {
    to = addISODate(to, 1);
  }
  return { from, to };
}
