import {
  createClass,
  createStudent,
  fetchClasses,
  fetchClass,
  enrollStudent,
  type ClassRecord,
  type StudentRecord,
} from "../../lib/api";
import {
  createStudentRegistrationHistory,
  fetchDailyReport,
  fetchReporterStudents,
  fetchTeacherIncomePercentage,
  saveDailyReport,
  updateTeacherIncomePercentage,
  type ReporterStudent,
} from "./api";
import type { AttendanceStatus } from "../sessions/api";

type BackupStudent = {
  id: string | null;
  name: string;
  fatherName: string;
  registrationId: string;
  registrationFee: number | null;
  phone: string;
  profileNote: string;
  registrationStart: string | null;
  registrationEnd: string | null;
  registrationHistory: {
    legacyId: string;
    registrationFee: number | null;
    registrationStart: string | null;
    registrationEnd: string | null;
  }[];
};

type BackupClass = {
  name: string;
  students: BackupStudent[];
};

type BackupRecord = {
  className: string;
  date: string;
  entries: Record<string, {
    attendance?: string;
    performance?: string;
    homework?: string;
    note?: string;
  }>;
};

export type BackupPreview = {
  classes: BackupClass[];
  records: BackupRecord[];
  incomeRate: number | null;
  classCount: number;
  studentCount: number;
  reportCount: number;
  invalidCount: number;
};

export type ImportSummary = {
  imported: number;
  skipped: number;
  invalid: number;
};

const phonePattern = /^\+?\d{7,15}$/;

function normalized(value: string | null | undefined): string {
  return (value ?? "").trim().toLocaleLowerCase();
}

function numericFee(value: unknown): number | null | undefined {
  if (value === "" || value === null || value === undefined) return null;
  const fee = Number(value);
  return Number.isFinite(fee) && fee >= 0 ? fee : undefined;
}

function dateValue(value: unknown): string | null | undefined {
  if (value === "" || value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const date = value.slice(0, 10);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return undefined;
  }
  return `${date}T00:00:00.000Z`;
}

function readStudent(raw: unknown, className: string, index: number, invalid: { count: number }): BackupStudent | null {
  const value = typeof raw === "string" ? { name: raw } : raw;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    invalid.count += 1;
    return null;
  }
  const source = value as Record<string, unknown>;
  const name = typeof source.name === "string" ? source.name.trim() : "";
  if (!name || name.length > 100) {
    invalid.count += 1;
    return null;
  }
  const registrationFee = numericFee(source.registrationFee);
  const registrationStart = dateValue(source.registrationStart);
  const registrationEnd = dateValue(source.registrationEnd);
  const phone = typeof source.phone === "string" ? source.phone.trim() : "";
  if (
    registrationFee === undefined ||
    registrationStart === undefined ||
    registrationEnd === undefined ||
    (phone !== "" && !phonePattern.test(phone)) ||
    (registrationStart && registrationEnd && registrationEnd < registrationStart)
  ) {
    invalid.count += 1;
    return null;
  }

  const history: BackupStudent["registrationHistory"] = [];
  if (Array.isArray(source.registrationHistory)) {
    source.registrationHistory.forEach((item, historyIndex) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        invalid.count += 1;
        return;
      }
      const registration = item as Record<string, unknown>;
      const fee = numericFee(registration.registrationFee);
      const start = dateValue(registration.registrationStart);
      const end = dateValue(registration.registrationEnd);
      if (
        fee === undefined ||
        start === undefined ||
        end === undefined ||
        (start && end && end < start)
      ) {
        invalid.count += 1;
        return;
      }
      const localId = typeof source.id === "string" ? source.id : `${className}:${name}:${index}`;
      history.push({
        legacyId: `${localId}:${historyIndex}`,
        registrationFee: fee,
        registrationStart: start,
        registrationEnd: end,
      });
    });
  }

  return {
    id: typeof source.id === "string" && source.id.trim() ? source.id.trim() : null,
    name,
    fatherName: typeof source.fatherName === "string" ? source.fatherName.trim() : "",
    registrationId: typeof source.registrationId === "string" ? source.registrationId.trim() : "",
    registrationFee,
    phone,
    profileNote: typeof source.note === "string" ? source.note.trim() : "",
    registrationStart,
    registrationEnd,
    registrationHistory: history,
  };
}

export function analyzeReporterBackup(text: string): BackupPreview {
  const raw: unknown = JSON.parse(text);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Unsupported reporter backup");
  }
  const backup = raw as Record<string, unknown>;
  const classesData = backup.classes;
  if (!classesData || typeof classesData !== "object" || Array.isArray(classesData)) {
    throw new Error("Unsupported reporter backup");
  }
  const invalid = { count: 0 };
  const classes: BackupClass[] = [];
  for (const [name, rawStudents] of Object.entries(classesData)) {
    const className = name.trim();
    if (!className || className.length > 100 || !Array.isArray(rawStudents)) {
      invalid.count += 1;
      continue;
    }
    classes.push({
      name: className,
      students: rawStudents
        .map((student, index) => readStudent(student, className, index, invalid))
        .filter((student): student is BackupStudent => student !== null),
    });
  }
  if (!classes.length) throw new Error("Backup contains no valid classes");

  const records: BackupRecord[] = [];
  if (backup.records && typeof backup.records === "object" && !Array.isArray(backup.records)) {
    for (const rawRecord of Object.values(backup.records)) {
      if (!rawRecord || typeof rawRecord !== "object" || Array.isArray(rawRecord)) {
        invalid.count += 1;
        continue;
      }
      const record = rawRecord as Record<string, unknown>;
      const className = typeof record.cls === "string" ? record.cls.trim() : "";
      const date = typeof record.date === "string" ? record.date.slice(0, 10) : "";
      if (
        !className ||
        !classes.some((item) => normalized(item.name) === normalized(className)) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !record.entries ||
        typeof record.entries !== "object" ||
        Array.isArray(record.entries)
      ) {
        invalid.count += 1;
        continue;
      }
      records.push({
        className,
        date,
        entries: record.entries as BackupRecord["entries"],
      });
    }
  }
  const incomeRate =
    backup.incomeRate === null || backup.incomeRate === undefined
      ? null
      : Number(backup.incomeRate);
  if (incomeRate !== null && (!Number.isFinite(incomeRate) || incomeRate < 0 || incomeRate > 100)) {
    invalid.count += 1;
  }
  return {
    classes,
    records,
    incomeRate:
      incomeRate !== null && Number.isFinite(incomeRate) && incomeRate >= 0 && incomeRate <= 100
        ? incomeRate
        : null,
    classCount: classes.length,
    studentCount: classes.reduce((count, item) => count + item.students.length, 0),
    reportCount: records.length,
    invalidCount: invalid.count,
  };
}

function classKey(value: string): string {
  return normalized(value).replace(/\s+/g, " ");
}

function matchingStudent(
  existing: ReporterStudent[],
  incoming: BackupStudent,
): ReporterStudent | null {
  if (incoming.id) {
    const byLegacyId = existing.find((student) => student.legacyId === incoming.id);
    if (byLegacyId) return byLegacyId;
  }
  if (incoming.registrationId) {
    const matches = existing.filter(
      (student) => normalized(student.registrationId) === normalized(incoming.registrationId),
    );
    if (matches.length > 1) throw new Error(`Ambiguous registration ID for ${incoming.name}`);
    if (matches.length === 1) return matches[0];
  }
  const matches = existing.filter(
    (student) =>
      normalized(student.name) === normalized(incoming.name) &&
      normalized(student.fatherName) === normalized(incoming.fatherName) &&
      (!incoming.phone || !student.phone || normalized(student.phone) === normalized(incoming.phone)),
  );
  if (matches.length > 1) throw new Error(`Ambiguous student match for ${incoming.name}`);
  return matches[0] ?? null;
}

function attendanceValue(value: string | undefined): AttendanceStatus | null {
  if (value === "حاضر" || value === "PRESENT") return "PRESENT";
  if (value === "غایب" || value === "غائب" || value === "ABSENT") return "ABSENT";
  return null;
}

function performanceValue(value: string | undefined): "EXCELLENT" | "GOOD" | "WEAK" | null {
  if (value === "عالی" || value === "EXCELLENT") return "EXCELLENT";
  if (value === "خوب" || value === "GOOD") return "GOOD";
  if (value === "ضعیف" || value === "WEAK") return "WEAK";
  return null;
}

function homeworkValue(value: string | undefined): "DONE" | "INCOMPLETE" | "NOT_DONE" | "NO_HOMEWORK" | null {
  if (value === "انجام شد" || value === "DONE") return "DONE";
  if (value === "ناتکمیل" || value === "INCOMPLETE") return "INCOMPLETE";
  if (value === "انجام نشد" || value === "NOT_DONE") return "NOT_DONE";
  if (value === "نداشت" || value === "NO_HOMEWORK") return "NO_HOMEWORK";
  return null;
}

export async function importReporterBackup(
  accessToken: string,
  backup: BackupPreview,
): Promise<ImportSummary> {
  const summary: ImportSummary = { imported: 0, skipped: 0, invalid: backup.invalidCount };
  const [classResult, studentsResult] = await Promise.all([
    fetchClasses(accessToken, { page: 1, limit: 100 }),
    fetchReporterStudents(accessToken),
  ]);
  const classes: ClassRecord[] = [...classResult.items];
  const students: ReporterStudent[] = [...studentsResult];
  const classIds = new Map<string, string>();
  const sourceStudentIds = new Map<string, string>();

  for (const incomingClass of backup.classes) {
    const key = classKey(incomingClass.name);
    let matchedClass = classes.find((item) => classKey(item.name) === key);
    if (!matchedClass) {
      matchedClass = await createClass(accessToken, {
        name: incomingClass.name,
        description: null,
      });
      classes.push(matchedClass);
      summary.imported += 1;
    } else {
      summary.skipped += 1;
    }
    classIds.set(key, matchedClass.id);
    const classDetail = await fetchClass(accessToken, matchedClass.id);
    const enrolled = new Set(classDetail.students.map((student) => student.id));

    for (const incoming of incomingClass.students) {
      let existing: ReporterStudent | null;
      try {
        existing = matchingStudent(students, incoming);
      } catch {
        summary.skipped += 1;
        continue;
      }
      let student: StudentRecord;
      if (existing) {
        student = existing;
        summary.skipped += 1;
      } else {
        student = await createStudent(accessToken, {
          name: incoming.name,
          phone: incoming.phone || null,
          guardianName: null,
          guardianPhone: null,
          fatherName: incoming.fatherName || null,
          registrationId: incoming.registrationId || null,
          registrationFee: incoming.registrationFee,
          registrationStart: incoming.registrationStart,
          registrationEnd: incoming.registrationEnd,
          profileNote: incoming.profileNote || null,
          legacyId: incoming.id,
        });
        students.push({ ...student, registrationHistory: [], classes: [] });
        summary.imported += 1;
      }
      if (incoming.id) sourceStudentIds.set(incoming.id, student.id);
      if (!enrolled.has(student.id)) {
        await enrollStudent(accessToken, matchedClass.id, student.id);
        enrolled.add(student.id);
        if (existing) summary.imported += 1;
      } else {
        summary.skipped += 1;
      }

      const studentWithHistory = students.find((item) => item.id === student.id);
      for (const history of incoming.registrationHistory) {
        const alreadyImported = studentWithHistory?.registrationHistory.some(
          (item) => item.legacyId === history.legacyId,
        );
        if (alreadyImported) {
          summary.skipped += 1;
          continue;
        }
        await createStudentRegistrationHistory(accessToken, student.id, history);
        studentWithHistory?.registrationHistory.push({
          id: history.legacyId,
          ...history,
          archivedAt: new Date().toISOString(),
        });
        summary.imported += 1;
      }
    }
  }

  for (const record of backup.records) {
    const classId = classIds.get(classKey(record.className));
    if (!classId) {
      summary.invalid += 1;
      continue;
    }
    const remote = await fetchDailyReport(accessToken, classId, record.date);
    if (remote.records.some((entry) => entry.status !== null)) {
      summary.skipped += 1;
      continue;
    }
    const records = [];
    for (const [legacyId, entry] of Object.entries(record.entries)) {
      const studentId = sourceStudentIds.get(legacyId);
      const status = attendanceValue(entry.attendance);
      if (!studentId || !status) {
        summary.invalid += 1;
        continue;
      }
      records.push({
        studentId,
        status,
        note: entry.note?.trim() || null,
        performance: status === "ABSENT" ? null : performanceValue(entry.performance),
        homework: status === "ABSENT" ? null : homeworkValue(entry.homework),
        expectedUpdatedAt: null,
      });
    }
    if (!records.length) {
      summary.skipped += 1;
      continue;
    }
    await saveDailyReport(accessToken, {
      classId,
      date: record.date,
      records,
    });
    summary.imported += 1;
  }

  if (backup.incomeRate !== null) {
    const currentRate = await fetchTeacherIncomePercentage(accessToken);
    if (currentRate === 100) {
      await updateTeacherIncomePercentage(accessToken, backup.incomeRate);
      summary.imported += 1;
    } else {
      summary.skipped += 1;
    }
  }
  return summary;
}
