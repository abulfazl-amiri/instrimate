import { graphql, type PaginatedResult } from "../../lib/api";

export type ClassSessionStatus = "SCHEDULED" | "HELD" | "CANCELLED";
export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";

export type ClassSessionRecord = {
  id: string;
  classId: string;
  reporterDate: string | null;
  startsAt: string;
  endsAt: string | null;
  topic: string | null;
  status: ClassSessionStatus;
};

export type AttendanceRecord = {
  studentId: string;
  studentName: string;
  status: AttendanceStatus | null;
  note: string | null;
  markedAt: string | null;
  performance: "EXCELLENT" | "GOOD" | "WEAK" | null;
  homework: "DONE" | "INCOMPLETE" | "NOT_DONE" | "NO_HOMEWORK" | null;
  updatedAt: string | null;
};

const SESSION_FIELDS = `
  id
  classId
  reporterDate
  startsAt
  endsAt
  topic
  status
`;

export async function fetchClassSessions(
  accessToken: string,
  classId: string,
  filter: { from?: string; to?: string; page?: number; limit?: number } = {},
): Promise<PaginatedResult<ClassSessionRecord>> {
  const result = await graphql<{ classSessions: PaginatedResult<ClassSessionRecord> }>(
    `query MobileClassSessions($classId: ID!, $filter: ClassSessionFilterInput) {
      classSessions(classId: $classId, filter: $filter) {
        items { ${SESSION_FIELDS} }
        totalCount page limit
      }
    }`,
    accessToken,
    { classId, filter: { page: 1, limit: 100, ...filter } },
  );
  return result.classSessions;
}

export async function fetchClassSession(
  accessToken: string,
  id: string,
): Promise<ClassSessionRecord> {
  const result = await graphql<{ classSession: ClassSessionRecord }>(
    `query MobileClassSession($id: ID!) {
      classSession(id: $id) { ${SESSION_FIELDS} }
    }`,
    accessToken,
    { id },
  );
  return result.classSession;
}

export async function createClassSession(
  accessToken: string,
  input: {
    classId: string;
    startsAt: string;
    endsAt: string | null;
    topic: string | null;
    status: ClassSessionStatus;
  },
): Promise<ClassSessionRecord> {
  const result = await graphql<{ createClassSession: ClassSessionRecord }>(
    `mutation MobileCreateClassSession($input: CreateClassSessionInput!) {
      createClassSession(input: $input) { ${SESSION_FIELDS} }
    }`,
    accessToken,
    { input },
  );
  return result.createClassSession;
}

export async function fetchAttendance(
  accessToken: string,
  classSessionId: string,
): Promise<AttendanceRecord[]> {
  const result = await graphql<{ attendance: AttendanceRecord[] }>(
    `query MobileAttendance($classSessionId: ID!) {
      attendance(classSessionId: $classSessionId) {
        studentId
        studentName
        status
        note
        markedAt
        performance
        homework
        updatedAt
      }
    }`,
    accessToken,
    { classSessionId },
  );
  return result.attendance;
}

export async function markAttendance(
  accessToken: string,
  classSessionId: string,
  records: {
    studentId: string;
    status: AttendanceStatus;
    note: string | null;
    performance?: AttendanceRecord["performance"];
    homework?: AttendanceRecord["homework"];
  }[],
): Promise<void> {
  await graphql<{ markAttendance: boolean }>(
    `mutation MobileMarkAttendance(
      $classSessionId: ID!,
      $records: [AttendanceRecordInput!]!
    ) {
      markAttendance(classSessionId: $classSessionId, records: $records)
    }`,
    accessToken,
    { classSessionId, records },
  );
}

export function formatSessionDateTime(value: string, locale: "en" | "fa"): string {
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    calendar: locale === "fa" ? "persian" : "gregory",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
