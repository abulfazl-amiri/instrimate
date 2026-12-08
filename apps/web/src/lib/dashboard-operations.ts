import { graphqlRequest } from "./graphql-client";

export type DashboardAttendance = {
  enrolled: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  unmarked: number;
};

export type DashboardSession = {
  id: string;
  classId: string;
  className: string;
  startsAt: string;
  endsAt: string | null;
  topic: string | null;
  status: "SCHEDULED" | "HELD" | "CANCELLED";
  attendance: DashboardAttendance;
};

export type DashboardData = {
  activeClassCount: number;
  enrolledStudentCount: number;
  todaySessions: DashboardSession[];
  nextSession: DashboardSession | null;
};

type DashboardFilter = {
  from: string;
  to: string;
};

type TeacherDashboardResponse = {
  teacherDashboard: DashboardData;
};

const TEACHER_DASHBOARD_QUERY = `
  query TeacherDashboard($filter: TeacherDashboardFilterInput!) {
    teacherDashboard(filter: $filter) {
      activeClassCount
      enrolledStudentCount
      todaySessions {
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
      }
      nextSession {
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
      }
    }
  }
`;

export async function fetchTeacherDashboard(
  accessToken: string,
  filter: DashboardFilter,
  refreshAccessToken?: (failedToken: string) => Promise<string>,
  onUnauthorized?: (failedToken: string) => void,
): Promise<DashboardData> {
  const { teacherDashboard } = await graphqlRequest<
    TeacherDashboardResponse,
    { filter: DashboardFilter }
  >(
    TEACHER_DASHBOARD_QUERY,
    { filter },
    { accessToken, refreshAccessToken, onUnauthorized },
  );
  return teacherDashboard;
}
