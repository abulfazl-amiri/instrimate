import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  createVerifiedUser,
  expectGqlError,
  expectGqlOk,
  gql,
} from "../helpers/api.js";
import { createTestApp, type TestApp } from "../helpers/test-app.js";

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
});
beforeEach(async () => {
  await t.reset();
});
afterAll(async () => {
  await t?.close();
});

const DASHBOARD = /* GraphQL */ `
  query ($filter: TeacherDashboardFilterInput!) {
    teacherDashboard(filter: $filter) {
      activeClassCount
      enrolledStudentCount
      todaySessions {
        id
        classId
        className
        startsAt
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
      }
    }
  }
`;

describe("teacher dashboard", () => {
  it("returns active-class counts, unique enrollments, local-day sessions and attendance", async () => {
    const teacher = await createVerifiedUser(t);
    const otherTeacher = await createVerifiedUser(t);
    const [activeClass, secondActiveClass, archivedClass, otherClass] = await Promise.all([
      t.prisma.class.create({
        data: { teacherId: teacher.id, name: "Morning class", status: "ACTIVE" },
      }),
      t.prisma.class.create({
        data: { teacherId: teacher.id, name: "Evening class", status: "ACTIVE" },
      }),
      t.prisma.class.create({
        data: { teacherId: teacher.id, name: "Archived class", status: "ARCHIVED" },
      }),
      t.prisma.class.create({
        data: { teacherId: otherTeacher.id, name: "Other teacher's class" },
      }),
    ]);
    const [sharedStudent, secondStudent, archivedStudent, otherStudent] = await Promise.all([
      t.prisma.student.create({ data: { teacherId: teacher.id, name: "Shared student" } }),
      t.prisma.student.create({ data: { teacherId: teacher.id, name: "Second student" } }),
      t.prisma.student.create({ data: { teacherId: teacher.id, name: "Archived student" } }),
      t.prisma.student.create({ data: { teacherId: otherTeacher.id, name: "Other student" } }),
    ]);
    await t.prisma.enrollment.createMany({
      data: [
        { classId: activeClass.id, studentId: sharedStudent.id },
        { classId: activeClass.id, studentId: secondStudent.id },
        { classId: secondActiveClass.id, studentId: sharedStudent.id },
        { classId: archivedClass.id, studentId: archivedStudent.id },
        { classId: otherClass.id, studentId: otherStudent.id },
      ],
    });

    const from = new Date("2026-03-08T05:00:00.000Z");
    const to = new Date("2026-03-09T04:00:00.000Z");
    const [firstSession, secondSession, boundarySession, archivedSession, otherSession, nextSession] =
      await Promise.all([
        t.prisma.classSession.create({
          data: { classId: activeClass.id, startsAt: from, topic: "First" },
        }),
        t.prisma.classSession.create({
          data: {
            classId: secondActiveClass.id,
            startsAt: new Date("2026-03-09T03:59:59.000Z"),
            topic: "Last",
          },
        }),
        t.prisma.classSession.create({
          data: { classId: activeClass.id, startsAt: to, topic: "Outside day" },
        }),
        t.prisma.classSession.create({
          data: { classId: archivedClass.id, startsAt: from, topic: "Archived" },
        }),
        t.prisma.classSession.create({
          data: { classId: otherClass.id, startsAt: from, topic: "Private" },
        }),
        t.prisma.classSession.create({
          data: {
            classId: activeClass.id,
            startsAt: new Date("2099-01-01T10:00:00.000Z"),
            topic: "Next",
          },
        }),
      ]);
    await t.prisma.attendance.createMany({
      data: [
        {
          classSessionId: firstSession.id,
          studentId: sharedStudent.id,
          status: "PRESENT",
        },
        {
          classSessionId: firstSession.id,
          studentId: secondStudent.id,
          status: "ABSENT",
        },
        {
          classSessionId: secondSession.id,
          studentId: sharedStudent.id,
          status: "LATE",
        },
      ],
    });

    const dashboard = expectGqlOk(
      await gql<{
        teacherDashboard: {
          activeClassCount: number;
          enrolledStudentCount: number;
          todaySessions: Array<{
            id: string;
            classId: string;
            className: string;
            attendance: {
              enrolled: number;
              present: number;
              absent: number;
              late: number;
              unmarked: number;
            };
          }>;
          nextSession: { id: string; classId: string; className: string } | null;
        };
      }>(t, DASHBOARD, {
        token: teacher.accessToken,
        variables: {
          filter: { from: from.toISOString(), to: to.toISOString() },
        },
      }),
    ).teacherDashboard;

    expect(dashboard.activeClassCount).toBe(2);
    expect(dashboard.enrolledStudentCount).toBe(2);
    expect(dashboard.todaySessions.map(({ id }) => id)).toEqual([
      firstSession.id,
      secondSession.id,
    ]);
    expect(dashboard.todaySessions[0]).toMatchObject({
      className: activeClass.name,
      attendance: {
        enrolled: 2,
        present: 1,
        absent: 1,
        late: 0,
        unmarked: 0,
      },
    });
    expect(dashboard.todaySessions[1]).toMatchObject({
      className: secondActiveClass.name,
      attendance: { enrolled: 1, present: 0, absent: 0, late: 1, unmarked: 0 },
    });
    const todaySessionIds = dashboard.todaySessions.map(({ id }) => id);
    expect(todaySessionIds).not.toContain(boundarySession.id);
    expect(todaySessionIds).not.toContain(archivedSession.id);
    expect(todaySessionIds).not.toContain(otherSession.id);
    expect(dashboard.nextSession).toMatchObject({
      id: nextSession.id,
      classId: activeClass.id,
      className: activeClass.name,
    });
  });

  it("rejects an invalid dashboard date range", async () => {
    const teacher = await createVerifiedUser(t);
    expectGqlError(
      await gql(t, DASHBOARD, {
        token: teacher.accessToken,
        variables: {
          filter: {
            from: "2026-03-09T04:00:00.000Z",
            to: "2026-03-08T05:00:00.000Z",
          },
        },
      }),
      422,
    );
  });
});
