import { graphqlRequest } from "./graphql-client";

export type ClassSummary = {
  id: string;
  name: string;
  status: "ACTIVE" | "ARCHIVED";
};

export type StudentSummary = {
  id: string;
  name: string;
};

export type ClassRecord = {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  students?: StudentSummary[];
};

export type StudentRecord = {
  id: string;
  name: string;
  phone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  classes?: ClassSummary[];
};

export type ClassSessionStatus = "SCHEDULED" | "HELD" | "CANCELLED";

export type ClassScheduleFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

export type ClassScheduleRecord = {
  id: string;
  classId: string;
  frequency: ClassScheduleFrequency;
  interval: number;
  weekdays: number[];
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  durationMinutes: number | null;
  status: "ACTIVE" | "CANCELLED";
};

export type ClassScheduleInput = {
  frequency: ClassScheduleFrequency;
  interval: number;
  weekdays: number[];
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  durationMinutes: number | null;
};

export type ClassSessionRecord = {
  id: string;
  classId: string;
  startsAt: string;
  endsAt: string | null;
  topic: string | null;
  status: ClassSessionStatus;
  createdAt: string;
  updatedAt: string;
};

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";

export type AttendanceRecord = {
  studentId: string;
  studentName: string;
  status: AttendanceStatus | null;
  note: string | null;
  markedAt: string | null;
};

export type PaginatedResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  limit: number;
};

type RequestContext = {
  accessToken: string;
  refreshAccessToken?: (failedToken: string) => Promise<string>;
  onUnauthorized?: (failedToken: string) => void;
};

function requestOptions(context: RequestContext) {
  return {
    accessToken: context.accessToken,
    refreshAccessToken: context.refreshAccessToken,
    onUnauthorized: context.onUnauthorized,
  };
}

const CLASS_FIELDS = `
  id
  name
  description
  status
`;

const STUDENT_FIELDS = `
  id
  name
  phone
  guardianName
  guardianPhone
`;

export async function fetchClasses(
  context: RequestContext,
  filter: { page: number; limit: number; status?: "ACTIVE" | "ARCHIVED"; sort?: string },
) {
  return graphqlRequest<{ classes: PaginatedResult<ClassRecord> }, { filter: typeof filter }>(
    `query RosterClasses($filter: ClassFilterInput) {
      classes(filter: $filter) {
        items {
          ${CLASS_FIELDS}
          students { id name }
        }
        totalCount page limit
      }
    }`,
    { filter },
    requestOptions(context),
  ).then(({ classes }) => classes);
}

export async function fetchClass(context: RequestContext, id: string) {
  return graphqlRequest<{
    class: Omit<ClassRecord, "students"> & { students: StudentRecord[] };
  }, { id: string }>(
    `query RosterClass($id: ID!) {
      class(id: $id) {
        ${CLASS_FIELDS}
        students { ${STUDENT_FIELDS} }
      }
    }`,
    { id },
    requestOptions(context),
  ).then(({ class: record }) => record);
}

export async function createClass(
  context: RequestContext,
  input: { name: string; description: string | null },
) {
  return graphqlRequest<{ createClass: ClassRecord }, { input: typeof input }>(
    `mutation CreateRosterClass($input: CreateClassInput!) {
      createClass(input: $input) { ${CLASS_FIELDS} }
    }`,
    { input },
    requestOptions(context),
  ).then(({ createClass: record }) => record);
}

export async function updateClass(
  context: RequestContext,
  id: string,
  input: { name?: string; description?: string | null; status?: "ACTIVE" | "ARCHIVED" },
) {
  return graphqlRequest<{ updateClass: ClassRecord }, { id: string; input: typeof input }>(
    `mutation UpdateRosterClass($id: ID!, $input: UpdateClassInput!) {
      updateClass(id: $id, input: $input) { ${CLASS_FIELDS} }
    }`,
    { id, input },
    requestOptions(context),
  ).then(({ updateClass: record }) => record);
}

export async function deleteClass(context: RequestContext, id: string) {
  await graphqlRequest<{ deleteClass: boolean }, { id: string }>(
    `mutation DeleteRosterClass($id: ID!) { deleteClass(id: $id) }`,
    { id },
    requestOptions(context),
  );
}

export async function fetchStudents(
  context: RequestContext,
  filter: { page: number; limit: number; search?: string; sort?: string },
) {
  return graphqlRequest<{ students: PaginatedResult<StudentRecord> }, { filter: typeof filter }>(
    `query RosterStudents($filter: StudentFilterInput) {
      students(filter: $filter) {
        items {
          ${STUDENT_FIELDS}
          classes { id name status }
        }
        totalCount page limit
      }
    }`,
    { filter },
    requestOptions(context),
  ).then(({ students }) => students);
}

export async function fetchStudent(context: RequestContext, id: string) {
  return graphqlRequest<{
    student: Omit<StudentRecord, "classes"> & { classes: ClassRecord[] };
  }, { id: string }>(
    `query RosterStudent($id: ID!) {
      student(id: $id) {
        ${STUDENT_FIELDS}
        classes { ${CLASS_FIELDS} }
      }
    }`,
    { id },
    requestOptions(context),
  ).then(({ student: record }) => record);
}

export async function createStudent(
  context: RequestContext,
  input: {
    name: string;
    phone: string | null;
    guardianName: string | null;
    guardianPhone: string | null;
  },
) {
  return graphqlRequest<{ createStudent: StudentRecord }, { input: typeof input }>(
    `mutation CreateRosterStudent($input: CreateStudentInput!) {
      createStudent(input: $input) { ${STUDENT_FIELDS} }
    }`,
    { input },
    requestOptions(context),
  ).then(({ createStudent: record }) => record);
}

export async function updateStudent(
  context: RequestContext,
  id: string,
  input: {
    name?: string;
    phone?: string | null;
    guardianName?: string | null;
    guardianPhone?: string | null;
  },
) {
  return graphqlRequest<{ updateStudent: StudentRecord }, { id: string; input: typeof input }>(
    `mutation UpdateRosterStudent($id: ID!, $input: UpdateStudentInput!) {
      updateStudent(id: $id, input: $input) { ${STUDENT_FIELDS} }
    }`,
    { id, input },
    requestOptions(context),
  ).then(({ updateStudent: record }) => record);
}

export async function deleteStudent(context: RequestContext, id: string) {
  await graphqlRequest<{ deleteStudent: boolean }, { id: string }>(
    `mutation DeleteRosterStudent($id: ID!) { deleteStudent(id: $id) }`,
    { id },
    requestOptions(context),
  );
}

export async function enrollStudent(context: RequestContext, classId: string, studentId: string) {
  await graphqlRequest<{ enrollStudent: boolean }, { classId: string; studentId: string }>(
    `mutation RosterEnroll($classId: ID!, $studentId: ID!) {
      enrollStudent(classId: $classId, studentId: $studentId)
    }`,
    { classId, studentId },
    requestOptions(context),
  );
}

export async function unenrollStudent(context: RequestContext, classId: string, studentId: string) {
  await graphqlRequest<{ unenrollStudent: boolean }, { classId: string; studentId: string }>(
    `mutation RosterUnenroll($classId: ID!, $studentId: ID!) {
      unenrollStudent(classId: $classId, studentId: $studentId)
    }`,
    { classId, studentId },
    requestOptions(context),
  );
}

const CLASS_SESSION_FIELDS = `
  id
  classId
  startsAt
  endsAt
  topic
  status
  createdAt
  updatedAt
`;

const CLASS_SCHEDULE_FIELDS = `
  id
  classId
  frequency
  interval
  weekdays
  startsAt
  endsAt
  timezone
  durationMinutes
  status
`;

export async function fetchClassSchedules(context: RequestContext, classId: string) {
  return graphqlRequest<
    { classSchedules: ClassScheduleRecord[] },
    { classId: string }
  >(
    `query RosterClassSchedules($classId: ID!) {
      classSchedules(classId: $classId) { ${CLASS_SCHEDULE_FIELDS} }
    }`,
    { classId },
    requestOptions(context),
  ).then(({ classSchedules }) => classSchedules);
}

export async function createClassSchedule(
  context: RequestContext,
  input: ClassScheduleInput & { classId: string },
) {
  return graphqlRequest<
    { createClassSchedule: ClassScheduleRecord },
    { input: typeof input }
  >(
    `mutation RosterCreateClassSchedule($input: CreateClassScheduleInput!) {
      createClassSchedule(input: $input) { ${CLASS_SCHEDULE_FIELDS} }
    }`,
    { input },
    requestOptions(context),
  ).then(({ createClassSchedule: record }) => record);
}

export async function updateClassSchedule(
  context: RequestContext,
  id: string,
  input: ClassScheduleInput,
) {
  return graphqlRequest<
    { updateClassSchedule: ClassScheduleRecord },
    { id: string; input: typeof input }
  >(
    `mutation RosterUpdateClassSchedule($id: ID!, $input: UpdateClassScheduleInput!) {
      updateClassSchedule(id: $id, input: $input) { ${CLASS_SCHEDULE_FIELDS} }
    }`,
    { id, input },
    requestOptions(context),
  ).then(({ updateClassSchedule: record }) => record);
}

export async function cancelClassSchedule(context: RequestContext, id: string) {
  return graphqlRequest<
    { cancelClassSchedule: ClassScheduleRecord },
    { id: string }
  >(
    `mutation RosterCancelClassSchedule($id: ID!) {
      cancelClassSchedule(id: $id) { ${CLASS_SCHEDULE_FIELDS} }
    }`,
    { id },
    requestOptions(context),
  ).then(({ cancelClassSchedule: record }) => record);
}

export async function deleteClassSchedule(context: RequestContext, id: string) {
  await graphqlRequest<{ deleteClassSchedule: boolean }, { id: string }>(
    `mutation RosterDeleteClassSchedule($id: ID!) {
      deleteClassSchedule(id: $id)
    }`,
    { id },
    requestOptions(context),
  );
}

export async function generateClassScheduleOccurrences(context: RequestContext, id: string) {
  return graphqlRequest<
    { generateClassScheduleOccurrences: number },
    { id: string }
  >(
    `mutation RosterGenerateClassScheduleOccurrences($id: ID!) {
      generateClassScheduleOccurrences(id: $id)
    }`,
    { id },
    requestOptions(context),
  ).then(({ generateClassScheduleOccurrences: count }) => count);
}

export async function fetchClassSessions(
  context: RequestContext,
  classId: string,
  filter: { page: number; limit: number; from?: string; to?: string },
) {
  return graphqlRequest<
    { classSessions: PaginatedResult<ClassSessionRecord> },
    { classId: string; filter: typeof filter }
  >(
    `query RosterClassSessions($classId: ID!, $filter: ClassSessionFilterInput) {
      classSessions(classId: $classId, filter: $filter) {
        items { ${CLASS_SESSION_FIELDS} }
        totalCount page limit
      }
    }`,
    { classId, filter },
    requestOptions(context),
  ).then(({ classSessions }) => classSessions);
}

export async function fetchClassSession(context: RequestContext, id: string) {
  return graphqlRequest<{ classSession: ClassSessionRecord }, { id: string }>(
    `query RosterClassSession($id: ID!) {
      classSession(id: $id) { ${CLASS_SESSION_FIELDS} }
    }`,
    { id },
    requestOptions(context),
  ).then(({ classSession }) => classSession);
}

export async function createClassSession(
  context: RequestContext,
  input: {
    classId: string;
    startsAt: string;
    endsAt: string | null;
    topic: string | null;
    status?: ClassSessionStatus;
  },
) {
  return graphqlRequest<{ createClassSession: ClassSessionRecord }, { input: typeof input }>(
    `mutation RosterCreateClassSession($input: CreateClassSessionInput!) {
      createClassSession(input: $input) { ${CLASS_SESSION_FIELDS} }
    }`,
    { input },
    requestOptions(context),
  ).then(({ createClassSession: record }) => record);
}

export async function updateClassSession(
  context: RequestContext,
  id: string,
  input: {
    startsAt?: string;
    endsAt?: string | null;
    topic?: string | null;
    status?: ClassSessionStatus;
  },
) {
  return graphqlRequest<
    { updateClassSession: ClassSessionRecord },
    { id: string; input: typeof input }
  >(
    `mutation RosterUpdateClassSession($id: ID!, $input: UpdateClassSessionInput!) {
      updateClassSession(id: $id, input: $input) { ${CLASS_SESSION_FIELDS} }
    }`,
    { id, input },
    requestOptions(context),
  ).then(({ updateClassSession: record }) => record);
}

export async function deleteClassSession(context: RequestContext, id: string) {
  await graphqlRequest<{ deleteClassSession: boolean }, { id: string }>(
    `mutation RosterDeleteClassSession($id: ID!) {
      deleteClassSession(id: $id)
    }`,
    { id },
    requestOptions(context),
  );
}

export async function fetchAttendance(context: RequestContext, classSessionId: string) {
  return graphqlRequest<{ attendance: AttendanceRecord[] }, { classSessionId: string }>(
    `query RosterAttendance($classSessionId: ID!) {
      attendance(classSessionId: $classSessionId) {
        studentId
        studentName
        status
        note
        markedAt
      }
    }`,
    { classSessionId },
    requestOptions(context),
  ).then(({ attendance }) => attendance);
}

export async function markAttendance(
  context: RequestContext,
  classSessionId: string,
  records: Array<{ studentId: string; status: AttendanceStatus; note: string | null }>,
) {
  await graphqlRequest<
    { markAttendance: boolean },
    { classSessionId: string; records: typeof records }
  >(
    `mutation RosterMarkAttendance($classSessionId: ID!, $records: [AttendanceRecordInput!]!) {
      markAttendance(classSessionId: $classSessionId, records: $records)
    }`,
    { classSessionId, records },
    requestOptions(context),
  );
}
