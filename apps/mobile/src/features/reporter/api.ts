import { graphql, type PaginatedResult, type StudentRecord } from "../../lib/api";
import type { ClassRecord } from "../classes/api";
import type { AttendanceStatus } from "../sessions/api";

export type RegistrationRecord = {
  id: string;
  registrationFee: number | null;
  registrationStart: string | null;
  registrationEnd: string | null;
  archivedAt: string;
  legacyId: string | null;
};

export type ReporterStudent = StudentRecord & {
  registrationHistory: RegistrationRecord[];
  classes: Pick<ClassRecord, "id" | "name">[];
};

export type ReporterEntry = {
  studentId: string;
  studentName: string;
  status: AttendanceStatus | null;
  note: string | null;
  markedAt: string | null;
  performance: "EXCELLENT" | "GOOD" | "WEAK" | null;
  homework: "DONE" | "INCOMPLETE" | "NOT_DONE" | "NO_HOMEWORK" | null;
  updatedAt: string | null;
};

export type DailyReport = {
  sessionId: string | null;
  records: ReporterEntry[];
};

const STUDENT_PROFILE_FIELDS = `
  id
  name
  phone
  guardianName
  guardianPhone
  fatherName
  registrationId
  registrationFee
  registrationStart
  registrationEnd
  profileNote
  legacyId
  classes { id name }
  registrationHistory {
    id
    registrationFee
    registrationStart
    registrationEnd
    archivedAt
    legacyId
  }
`;

const DAILY_REPORT_FIELDS = `
  sessionId
  records {
    studentId
    studentName
    status
    note
    markedAt
    performance
    homework
    updatedAt
  }
`;

export async function fetchReporterStudents(accessToken: string): Promise<ReporterStudent[]> {
  const all: ReporterStudent[] = [];
  let page = 1;
  while (true) {
    const result = await graphql<{ students: PaginatedResult<ReporterStudent> }>(
      `query ReporterStudents($filter: StudentFilterInput) {
        students(filter: $filter) {
          items { ${STUDENT_PROFILE_FIELDS} }
          totalCount page limit
        }
      }`,
      accessToken,
      { filter: { page, limit: 100, sort: "name" } },
    );
    all.push(...result.students.items);
    if (all.length >= result.students.totalCount || result.students.items.length === 0) {
      return all;
    }
    page += 1;
  }
}

export async function fetchTeacherIncomePercentage(accessToken: string): Promise<number> {
  const result = await graphql<{ me: { reporterIncomePercentage: number } }>(
    "query ReporterIncome { me { reporterIncomePercentage } }",
    accessToken,
  );
  return result.me.reporterIncomePercentage;
}

export async function updateTeacherIncomePercentage(
  accessToken: string,
  reporterIncomePercentage: number,
): Promise<number> {
  const result = await graphql<{ updateMe: { reporterIncomePercentage: number } }>(
    `mutation UpdateReporterIncome($input: UpdateMeInput!) {
      updateMe(input: $input) { reporterIncomePercentage }
    }`,
    accessToken,
    { input: { reporterIncomePercentage } },
  );
  return result.updateMe.reporterIncomePercentage;
}

export async function fetchDailyReport(
  accessToken: string,
  classId: string,
  date: string,
): Promise<DailyReport> {
  const result = await graphql<{ dailyReport: DailyReport }>(
    `query ReporterDailyReport($classId: ID!, $date: String!) {
      dailyReport(classId: $classId, date: $date) { ${DAILY_REPORT_FIELDS} }
    }`,
    accessToken,
    { classId, date },
  );
  return result.dailyReport;
}

export async function saveDailyReport(
  accessToken: string,
  input: {
    classId: string;
    date: string;
    records: {
      studentId: string;
      status: AttendanceStatus;
      note: string | null;
      performance: ReporterEntry["performance"];
      homework: ReporterEntry["homework"];
      expectedUpdatedAt: string | null;
    }[];
  },
): Promise<DailyReport> {
  const result = await graphql<{ saveDailyReport: DailyReport }>(
    `mutation SaveReporterDailyReport($input: SaveDailyReportInput!) {
      saveDailyReport(input: $input) { ${DAILY_REPORT_FIELDS} }
    }`,
    accessToken,
    { input },
  );
  return result.saveDailyReport;
}

export async function renewStudentRegistration(
  accessToken: string,
  studentId: string,
  input: {
    registrationFee: number | null;
    registrationStart: string | null;
    registrationEnd: string | null;
  },
): Promise<void> {
  await graphql(
    `mutation RenewStudentRegistration($studentId: ID!, $input: StudentRegistrationInput!) {
      renewStudentRegistration(studentId: $studentId, input: $input) { id }
    }`,
    accessToken,
    { studentId, input },
  );
}

export async function createStudentRegistrationHistory(
  accessToken: string,
  studentId: string,
  input: {
    registrationFee: number | null;
    registrationStart: string | null;
    registrationEnd: string | null;
    legacyId?: string | null;
  },
): Promise<void> {
  await graphql(
    `mutation CreateRegistrationHistory($studentId: ID!, $input: StudentRegistrationInput!) {
      createStudentRegistrationHistory(studentId: $studentId, input: $input) { id }
    }`,
    accessToken,
    { studentId, input },
  );
}
