import { graphqlRequest } from "./graphql-client";

export type DashboardClass = {
  id: string;
  name: string;
  status: "ACTIVE" | "ARCHIVED";
};

export type DashboardSession = {
  id: string;
  classId: string;
  startsAt: string;
  endsAt: string | null;
  topic: string | null;
  status: "SCHEDULED" | "HELD" | "CANCELLED";
};

export type DashboardData = {
  classes: DashboardClass[];
  classCount: number;
  studentCount: number;
  sessions: Array<DashboardSession & { className: string }>;
};

type ClassesData = {
  classes: {
    items: DashboardClass[];
    totalCount: number;
  };
};

type StudentsData = {
  students: {
    totalCount: number;
  };
};

type SessionsData = {
  classSessions: {
    items: DashboardSession[];
  };
};

const CLASSES_QUERY = `
  query DashboardClasses {
    classes(filter: { limit: 100, page: 1 }) {
      items {
        id
        name
        status
      }
      totalCount
    }
  }
`;

const STUDENTS_QUERY = `
  query DashboardStudents {
    students(filter: { limit: 1, page: 1 }) {
      totalCount
    }
  }
`;

const SESSIONS_QUERY = `
  query DashboardSessions($classId: ID!, $filter: ClassSessionFilterInput) {
    classSessions(classId: $classId, filter: $filter) {
      items {
        id
        classId
        startsAt
        endsAt
        topic
        status
      }
    }
  }
`;

export async function fetchTeacherDashboard(
  accessToken: string,
  refreshAccessToken?: (failedToken: string) => Promise<string>,
  onUnauthorized?: (failedToken: string) => void,
): Promise<DashboardData> {
  const requestOptions = { accessToken, refreshAccessToken, onUnauthorized };
  const [classesData, studentsData] = await Promise.all([
    graphqlRequest<ClassesData>(CLASSES_QUERY, undefined, requestOptions),
    graphqlRequest<StudentsData>(STUDENTS_QUERY, undefined, requestOptions),
  ]);

  const sessionResults = await Promise.all(
    classesData.classes.items.map(async (classRecord) => {
      const data = await graphqlRequest<
        SessionsData,
        { classId: string; filter: { limit: number; page: number } }
      >(
        SESSIONS_QUERY,
        { classId: classRecord.id, filter: { limit: 100, page: 1 } },
        requestOptions,
      );
      return data.classSessions.items.map((session) => ({
        ...session,
        className: classRecord.name,
      }));
    }),
  );

  return {
    classes: classesData.classes.items,
    classCount: classesData.classes.totalCount,
    studentCount: studentsData.students.totalCount,
    sessions: sessionResults.flat(),
  };
}
