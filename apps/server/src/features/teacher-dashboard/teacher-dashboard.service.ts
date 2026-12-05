import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AttendanceStatus } from "@prisma/client";

import AppError from "../../common/errors/app-error.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  TeacherDashboard,
  TeacherDashboardAttendanceSummary,
  TeacherDashboardSession,
} from "./teacher-dashboard.graphql.js";

const DASHBOARD_SESSION_INCLUDE = {
  class: {
    select: {
      name: true,
      _count: { select: { enrollments: true } },
    },
  },
} satisfies Prisma.ClassSessionInclude;

type DashboardSessionRecord = Prisma.ClassSessionGetPayload<{
  include: typeof DASHBOARD_SESSION_INCLUDE;
}>;

type AttendanceCounts = Record<AttendanceStatus, number>;

const emptyAttendanceCounts = (): AttendanceCounts => ({
  PRESENT: 0,
  ABSENT: 0,
  LATE: 0,
  EXCUSED: 0,
});

@Injectable()
export class TeacherDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(
    teacherId: string,
    from: Date,
    to: Date,
  ): Promise<TeacherDashboard> {
    const duration = to.getTime() - from.getTime();
    if (duration <= 0 || duration > 26 * 60 * 60 * 1000) {
      throw new AppError("Validation failed", 422, [
        {
          path: ["to"],
          code: "custom",
          message: "Dashboard date range must be a positive local day",
        },
      ]);
    }

    const activeClassWhere = { teacherId, status: "ACTIVE" as const };
    const sessionInclude = DASHBOARD_SESSION_INCLUDE;
    const now = new Date();
    const [activeClassCount, enrolledStudents, todaySessions, nextSession] = await Promise.all([
      this.prisma.class.count({ where: activeClassWhere }),
      this.prisma.enrollment.findMany({
        where: { class: activeClassWhere },
        distinct: ["studentId"],
        select: { studentId: true },
      }),
      this.prisma.classSession.findMany({
        where: {
          class: activeClassWhere,
          startsAt: { gte: from, lt: to },
        },
        include: sessionInclude,
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      }),
      this.prisma.classSession.findFirst({
        where: {
          class: activeClassWhere,
          status: "SCHEDULED",
          startsAt: { gte: now },
        },
        include: sessionInclude,
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      }),
    ]);

    const sessions = this.uniqueSessions([...todaySessions, ...(nextSession ? [nextSession] : [])]);
    const attendanceGroups = sessions.length
      ? await this.prisma.attendance.groupBy({
          by: ["classSessionId", "status"],
          where: { classSessionId: { in: sessions.map(({ id }) => id) } },
          _count: { _all: true },
        })
      : [];
    const attendanceBySession = new Map<string, AttendanceCounts>();
    for (const { classSessionId, status, _count } of attendanceGroups) {
      const counts = attendanceBySession.get(classSessionId) ?? emptyAttendanceCounts();
      counts[status] = _count._all;
      attendanceBySession.set(classSessionId, counts);
    }

    const toDashboardSession = (session: DashboardSessionRecord): TeacherDashboardSession => ({
      id: session.id,
      classId: session.classId,
      className: session.class.name,
      startsAt: session.startsAt,
      endsAt: session.endsAt,
      topic: session.topic,
      status: session.status,
      attendance: this.getAttendanceSummary(
        session.class._count.enrollments,
        attendanceBySession.get(session.id) ?? emptyAttendanceCounts(),
      ),
    });

    return {
      activeClassCount,
      enrolledStudentCount: enrolledStudents.length,
      todaySessions: todaySessions.map(toDashboardSession),
      nextSession: nextSession ? toDashboardSession(nextSession) : null,
    };
  }

  private uniqueSessions(sessions: DashboardSessionRecord[]): DashboardSessionRecord[] {
    return [...new Map(sessions.map((session) => [session.id, session])).values()];
  }

  private getAttendanceSummary(
    enrolled: number,
    counts: AttendanceCounts,
  ): TeacherDashboardAttendanceSummary {
    const marked = counts.PRESENT + counts.ABSENT + counts.LATE + counts.EXCUSED;
    return {
      enrolled,
      present: counts.PRESENT,
      absent: counts.ABSENT,
      late: counts.LATE,
      excused: counts.EXCUSED,
      unmarked: Math.max(enrolled - marked, 0),
    };
  }
}
