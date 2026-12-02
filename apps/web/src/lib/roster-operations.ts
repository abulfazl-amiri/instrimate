import { graphqlRequest } from "./graphql-client";

export type ClassRecord = {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
};

export type StudentRecord = {
  id: string;
  name: string;
  phone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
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
        items { ${CLASS_FIELDS} }
        totalCount page limit
      }
    }`,
    { filter },
    requestOptions(context),
  ).then(({ classes }) => classes);
}

export async function fetchClass(context: RequestContext, id: string) {
  return graphqlRequest<{
    class: ClassRecord & { students: StudentRecord[] };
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
        items { ${STUDENT_FIELDS} }
        totalCount page limit
      }
    }`,
    { filter },
    requestOptions(context),
  ).then(({ students }) => students);
}

export async function fetchStudent(context: RequestContext, id: string) {
  return graphqlRequest<{
    student: StudentRecord & { classes: ClassRecord[] };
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
