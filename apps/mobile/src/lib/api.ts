import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "instrimate.accessToken";
const REFRESH_TOKEN_KEY = "instrimate.refreshToken";

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
};

export type ApiError = Error & {
  status: number;
  errorCode?: string;
};

const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:3000";

export async function getStoredAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getStoredRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function storeTokens(tokens: TokenPair): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export async function clearStoredTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

async function readError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    message?: string;
    errorCode?: string;
  } | null;
  const error = new Error(body?.message ?? "The request could not be completed") as ApiError;
  error.status = response.status;
  error.errorCode = body?.errorCode;
  return error;
}

export async function postAuth<T>(
  path: string,
  body: object,
  refreshToken?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Client-Type": "mobile",
  };
  if (refreshToken) headers["X-Refresh-Token"] = refreshToken;

  const response = await fetch(`${API_URL}/api/v1/auth/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function signIn(email: string, password: string): Promise<TokenPair> {
  const result = await postAuth<{ token: string; refreshToken: string }>("signin", {
    email,
    password,
  });
  return { accessToken: result.token, refreshToken: result.refreshToken };
}

export async function signUp(name: string, email: string, password: string): Promise<void> {
  await postAuth<{ message: string }>("signup", { name, email, password });
}

export async function verifyEmail(email: string, code: string): Promise<TokenPair> {
  const result = await postAuth<{ token: string; refreshToken: string }>("verify-email", {
    email,
    code,
  });
  return { accessToken: result.token, refreshToken: result.refreshToken };
}

export async function resendVerification(
  email: string,
): Promise<{ retryAfterSeconds: number }> {
  return postAuth<{ retryAfterSeconds: number }>("resend-verification", { email });
}

export async function refreshTokens(refreshToken: string): Promise<TokenPair> {
  const result = await postAuth<{ token: string; refreshToken: string }>(
    "refresh",
    {},
    refreshToken,
  );
  return { accessToken: result.token, refreshToken: result.refreshToken };
}

export async function logout(refreshToken: string): Promise<void> {
  await postAuth<void>("logout", {}, refreshToken);
}

export async function graphql<T>(
  query: string,
  accessToken: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const execute = async (token: string) => {
    const response = await fetch(`${API_URL}/graphql`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Client-Type": "mobile",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: T;
      errors?: { message: string; extensions?: { statusCode?: number } }[];
    } | null;
    return { response, body };
  };

  let result = await execute(accessToken);
  const status =
    result.body?.errors?.[0]?.extensions?.statusCode ?? result.response.status;
  if (status === 401) {
    const storedRefreshToken = await getStoredRefreshToken();
    if (storedRefreshToken) {
      try {
        const refreshed = await refreshTokens(storedRefreshToken);
        await storeTokens(refreshed);
        result = await execute(refreshed.accessToken);
      } catch {
        await clearStoredTokens();
      }
    }
  }

  if (!result.response.ok || result.body?.errors) {
    const error = new Error(
      result.body?.errors?.[0]?.message ?? "The request could not be completed",
    ) as ApiError;
    error.status =
      result.body?.errors?.[0]?.extensions?.statusCode ?? result.response.status;
    throw error;
  }
  return result.body?.data as T;
}

export type PaginatedResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  limit: number;
};

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "TEACHER";
};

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

export type ClassDetail = Omit<ClassRecord, "students"> & {
  students: StudentRecord[];
};

export type StudentRecord = {
  id: string;
  name: string;
  phone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  classes?: ClassSummary[];
};

export type StudentDetail = Omit<StudentRecord, "classes"> & {
  classes: ClassRecord[];
};

export type TeacherDashboardSession = {
  id: string;
  classId: string;
  className: string;
  startsAt: string;
  endsAt: string | null;
  topic: string | null;
  status: "SCHEDULED" | "HELD" | "CANCELLED";
  attendance: {
    enrolled: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    unmarked: number;
  };
};

export type TeacherDashboardData = {
  activeClassCount: number;
  enrolledStudentCount: number;
  nextSession: TeacherDashboardSession | null;
  todaySessions: TeacherDashboardSession[];
};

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

const DASHBOARD_SESSION_FIELDS = `
  id
  classId
  className
  startsAt
  endsAt
  topic
  status
  attendance {
    enrolled
    present
    absent
    late
    excused
    unmarked
  }
`;

export async function fetchMe(accessToken: string): Promise<UserProfile> {
  const result = await graphql<{ me: UserProfile }>(
    `query MobileMe {
      me {
        id
        name
        email
        role
      }
    }`,
    accessToken,
  );
  return result.me;
}

export async function fetchTeacherDashboard(
  accessToken: string,
  filter: { from: string; to: string },
): Promise<TeacherDashboardData> {
  const result = await graphql<{ teacherDashboard: TeacherDashboardData }>(
    `query MobileTeacherDashboard($filter: TeacherDashboardFilterInput!) {
      teacherDashboard(filter: $filter) {
        activeClassCount
        enrolledStudentCount
        nextSession {
          ${DASHBOARD_SESSION_FIELDS}
        }
        todaySessions {
          ${DASHBOARD_SESSION_FIELDS}
        }
      }
    }`,
    accessToken,
    { filter },
  );
  return result.teacherDashboard;
}

export async function fetchClasses(
  accessToken: string,
  filter: { page: number; limit: number; status?: "ACTIVE" | "ARCHIVED"; sort?: string },
): Promise<PaginatedResult<ClassRecord>> {
  const result = await graphql<{ classes: PaginatedResult<ClassRecord> }>(
    `query RosterClasses($filter: ClassFilterInput) {
      classes(filter: $filter) {
        items {
          ${CLASS_FIELDS}
          students { id name }
        }
        totalCount page limit
      }
    }`,
    accessToken,
    { filter },
  );
  return result.classes;
}

export async function fetchClass(accessToken: string, id: string): Promise<ClassDetail> {
  const result = await graphql<{ class: ClassDetail }>(
    `query RosterClass($id: ID!) {
      class(id: $id) {
        ${CLASS_FIELDS}
        students { ${STUDENT_FIELDS} }
      }
    }`,
    accessToken,
    { id },
  );
  return result.class;
}

export async function createClass(
  accessToken: string,
  input: { name: string; description: string | null },
): Promise<ClassRecord> {
  const result = await graphql<{ createClass: ClassRecord }>(
    `mutation RosterCreateClass($input: CreateClassInput!) {
      createClass(input: $input) { ${CLASS_FIELDS} }
    }`,
    accessToken,
    { input },
  );
  return result.createClass;
}

export async function updateClass(
  accessToken: string,
  id: string,
  input: { name?: string; description?: string | null; status?: "ACTIVE" | "ARCHIVED" },
): Promise<ClassRecord> {
  const result = await graphql<{ updateClass: ClassRecord }>(
    `mutation RosterUpdateClass($id: ID!, $input: UpdateClassInput!) {
      updateClass(id: $id, input: $input) { ${CLASS_FIELDS} }
    }`,
    accessToken,
    { id, input },
  );
  return result.updateClass;
}

export async function deleteClass(accessToken: string, id: string): Promise<void> {
  await graphql<{ deleteClass: boolean }>(
    `mutation RosterDeleteClass($id: ID!) { deleteClass(id: $id) }`,
    accessToken,
    { id },
  );
}

export async function fetchStudents(
  accessToken: string,
  filter: { page: number; limit: number; search?: string; sort?: string },
): Promise<PaginatedResult<StudentRecord>> {
  const result = await graphql<{ students: PaginatedResult<StudentRecord> }>(
    `query RosterStudents($filter: StudentFilterInput) {
      students(filter: $filter) {
        items {
          ${STUDENT_FIELDS}
          classes { id name status }
        }
        totalCount page limit
      }
    }`,
    accessToken,
    { filter },
  );
  return result.students;
}

export async function fetchStudent(accessToken: string, id: string): Promise<StudentDetail> {
  const result = await graphql<{ student: StudentDetail }>(
    `query RosterStudent($id: ID!) {
      student(id: $id) {
        ${STUDENT_FIELDS}
        classes { ${CLASS_FIELDS} }
      }
    }`,
    accessToken,
    { id },
  );
  return result.student;
}

export async function createStudent(
  accessToken: string,
  input: {
    name: string;
    phone: string | null;
    guardianName: string | null;
    guardianPhone: string | null;
  },
): Promise<StudentRecord> {
  const result = await graphql<{ createStudent: StudentRecord }>(
    `mutation RosterCreateStudent($input: CreateStudentInput!) {
      createStudent(input: $input) { ${STUDENT_FIELDS} }
    }`,
    accessToken,
    { input },
  );
  return result.createStudent;
}

export async function updateStudent(
  accessToken: string,
  id: string,
  input: {
    name?: string;
    phone?: string | null;
    guardianName?: string | null;
    guardianPhone?: string | null;
  },
): Promise<StudentRecord> {
  const result = await graphql<{ updateStudent: StudentRecord }>(
    `mutation RosterUpdateStudent($id: ID!, $input: UpdateStudentInput!) {
      updateStudent(id: $id, input: $input) { ${STUDENT_FIELDS} }
    }`,
    accessToken,
    { id, input },
  );
  return result.updateStudent;
}

export async function deleteStudent(accessToken: string, id: string): Promise<void> {
  await graphql<{ deleteStudent: boolean }>(
    `mutation RosterDeleteStudent($id: ID!) { deleteStudent(id: $id) }`,
    accessToken,
    { id },
  );
}

export async function enrollStudent(
  accessToken: string,
  classId: string,
  studentId: string,
): Promise<void> {
  await graphql<{ enrollStudent: boolean }>(
    `mutation RosterEnroll($classId: ID!, $studentId: ID!) {
      enrollStudent(classId: $classId, studentId: $studentId)
    }`,
    accessToken,
    { classId, studentId },
  );
}

export async function unenrollStudent(
  accessToken: string,
  classId: string,
  studentId: string,
): Promise<void> {
  await graphql<{ unenrollStudent: boolean }>(
    `mutation RosterUnenroll($classId: ID!, $studentId: ID!) {
      unenrollStudent(classId: $classId, studentId: $studentId)
    }`,
    accessToken,
    { classId, studentId },
  );
}
