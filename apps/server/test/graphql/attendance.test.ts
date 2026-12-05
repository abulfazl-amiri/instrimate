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

const MARK_ATTENDANCE = /* GraphQL */ `
  mutation ($classSessionId: ID!, $records: [AttendanceRecordInput!]!) {
    markAttendance(classSessionId: $classSessionId, records: $records)
  }
`;

const ATTENDANCE = /* GraphQL */ `
  query ($classSessionId: ID!) {
    attendance(classSessionId: $classSessionId) {
      studentId
      studentName
      status
      note
      markedAt
    }
  }
`;

type GqlAttendanceRecord = {
  studentId: string;
  studentName: string;
  status: string | null;
  note: string | null;
  markedAt: string | null;
};

describe("attendance", () => {
  it("marks a full session, remains idempotent, and includes unmarked students", async () => {
    const teacher = await createVerifiedUser(t);
    const classRecord = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Math" },
    });
    const first = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Amina" },
    });
    const second = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Omar" },
    });
    await t.prisma.enrollment.createMany({
      data: [
        { classId: classRecord.id, studentId: first.id },
        { classId: classRecord.id, studentId: second.id },
      ],
    });
    const session = await t.prisma.classSession.create({
      data: { classId: classRecord.id, startsAt: new Date("2026-11-01T09:00:00.000Z") },
    });

    expect(
      expectGqlOk(
        await gql<{ markAttendance: boolean }>(t, MARK_ATTENDANCE, {
          token: teacher.accessToken,
          variables: {
            classSessionId: session.id,
            records: [
              { studentId: first.id, status: "PRESENT", note: "  On time  " },
              { studentId: second.id, status: "ABSENT" },
            ],
          },
        }),
      ).markAttendance,
    ).toBe(true);

    let records = expectGqlOk(
      await gql<{ attendance: GqlAttendanceRecord[] }>(t, ATTENDANCE, {
        token: teacher.accessToken,
        variables: { classSessionId: session.id },
      }),
    ).attendance;
    expect(records).toHaveLength(2);
    expect(records.find((record) => record.studentId === first.id)).toMatchObject({
      studentName: "Amina",
      status: "PRESENT",
      note: "On time",
    });
    expect(records.find((record) => record.studentId === second.id)).toMatchObject({
      studentName: "Omar",
      status: "ABSENT",
      note: null,
    });

    expect(
      expectGqlOk(
        await gql<{ markAttendance: boolean }>(t, MARK_ATTENDANCE, {
          token: teacher.accessToken,
          variables: {
            classSessionId: session.id,
            records: [
              { studentId: first.id, status: "LATE", note: "Traffic" },
              { studentId: second.id, status: "EXCUSED", note: null },
            ],
          },
        }),
      ).markAttendance,
    ).toBe(true);

    records = expectGqlOk(
      await gql<{ attendance: GqlAttendanceRecord[] }>(t, ATTENDANCE, {
        token: teacher.accessToken,
        variables: { classSessionId: session.id },
      }),
    ).attendance;
    expect(records.find((record) => record.studentId === first.id)).toMatchObject({
      status: "LATE",
      note: "Traffic",
    });
    await expect(
      t.prisma.attendance.count({ where: { classSessionId: session.id } }),
    ).resolves.toBe(2);

    await t.prisma.enrollment.create({
      data: {
        classId: classRecord.id,
        studentId: (
          await t.prisma.student.create({
            data: { teacherId: teacher.id, name: "Sara" },
          })
        ).id,
      },
    });
    const unmarked = expectGqlOk(
      await gql<{ attendance: GqlAttendanceRecord[] }>(t, ATTENDANCE, {
        token: teacher.accessToken,
        variables: { classSessionId: session.id },
      }),
    ).attendance;
    expect(unmarked.find((record) => record.studentName === "Sara")).toMatchObject({
      status: null,
      note: null,
      markedAt: null,
    });
  });

  it("rejects a student outside the session class atomically", async () => {
    const teacher = await createVerifiedUser(t);
    const classRecord = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Physics" },
    });
    const session = await t.prisma.classSession.create({
      data: { classId: classRecord.id, startsAt: new Date("2026-11-02T09:00:00.000Z") },
    });
    const enrolled = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Enrolled" },
    });
    const foreign = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Foreign" },
    });
    await t.prisma.enrollment.create({
      data: { classId: classRecord.id, studentId: enrolled.id },
    });

    expectGqlError(
      await gql(t, MARK_ATTENDANCE, {
        token: teacher.accessToken,
        variables: {
          classSessionId: session.id,
          records: [
            { studentId: enrolled.id, status: "PRESENT" },
            { studentId: foreign.id, status: "ABSENT" },
          ],
        },
      }),
      422,
      "Student not enrolled",
    );
    await expect(
      t.prisma.attendance.count({ where: { classSessionId: session.id } }),
    ).resolves.toBe(0);
  });

  it("hides another teacher's session and cascades attendance deletion", async () => {
    const owner = await createVerifiedUser(t);
    const other = await createVerifiedUser(t);
    const classRecord = await t.prisma.class.create({
      data: { teacherId: owner.id, name: "Private" },
    });
    const student = await t.prisma.student.create({
      data: { teacherId: owner.id, name: "Private student" },
    });
    await t.prisma.enrollment.create({
      data: { classId: classRecord.id, studentId: student.id },
    });
    const session = await t.prisma.classSession.create({
      data: { classId: classRecord.id, startsAt: new Date("2026-11-03T09:00:00.000Z") },
    });
    await t.prisma.attendance.create({
      data: {
        classSessionId: session.id,
        studentId: student.id,
        status: "PRESENT",
      },
    });

    expectGqlError(
      await gql(t, MARK_ATTENDANCE, {
        token: other.accessToken,
        variables: {
          classSessionId: session.id,
          records: [{ studentId: student.id, status: "PRESENT" }],
        },
      }),
      404,
      "ClassSession not found",
    );
    expectGqlError(
      await gql(t, ATTENDANCE, {
        token: other.accessToken,
        variables: { classSessionId: session.id },
      }),
      404,
      "ClassSession not found",
    );

    await t.prisma.classSession.delete({ where: { id: session.id } });
    await expect(
      t.prisma.attendance.findMany({ where: { classSessionId: session.id } }),
    ).resolves.toEqual([]);

    const newSession = await t.prisma.classSession.create({
      data: { classId: classRecord.id, startsAt: new Date("2026-11-04T09:00:00.000Z") },
    });
    await t.prisma.attendance.create({
      data: { classSessionId: newSession.id, studentId: student.id, status: "ABSENT" },
    });
    await t.prisma.student.delete({ where: { id: student.id } });
    await expect(
      t.prisma.attendance.findMany({ where: { studentId: student.id } }),
    ).resolves.toEqual([]);
  });
});
