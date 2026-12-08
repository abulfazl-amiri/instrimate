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

const ENROLL_STUDENT = /* GraphQL */ `
  mutation ($classId: ID!, $studentId: ID!) {
    enrollStudent(classId: $classId, studentId: $studentId)
  }
`;

const UNENROLL_STUDENT = /* GraphQL */ `
  mutation ($classId: ID!, $studentId: ID!) {
    unenrollStudent(classId: $classId, studentId: $studentId)
  }
`;

describe("enrollments", () => {
  it("enrolls and unenrolls students reflected in both relation fields", async () => {
    const teacher = await createVerifiedUser(t);
    const classRecord = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Algebra" },
    });
    const student = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Amina" },
    });

    expect(
      expectGqlOk(
        await gql<{ enrollStudent: boolean }>(t, ENROLL_STUDENT, {
          token: teacher.accessToken,
          variables: { classId: classRecord.id, studentId: student.id },
        }),
      ).enrollStudent,
    ).toBe(true);

    const classView = expectGqlOk(
      await gql<{ class: { students: Array<{ id: string }> } }>(
        t,
        `query ($id: ID!) { class(id: $id) { students { id name } } }`,
        { token: teacher.accessToken, variables: { id: classRecord.id } },
      ),
    ).class;
    expect(classView.students.map(({ id }) => id)).toEqual([student.id]);

    const studentView = expectGqlOk(
      await gql<{ student: { classes: Array<{ id: string }> } }>(
        t,
        `query ($id: ID!) { student(id: $id) { classes { id name } } }`,
        { token: teacher.accessToken, variables: { id: student.id } },
      ),
    ).student;
    expect(studentView.classes.map(({ id }) => id)).toEqual([classRecord.id]);

    expect(
      expectGqlOk(
        await gql<{ unenrollStudent: boolean }>(t, UNENROLL_STUDENT, {
          token: teacher.accessToken,
          variables: { classId: classRecord.id, studentId: student.id },
        }),
      ).unenrollStudent,
    ).toBe(true);
  });

  it("rejects duplicate and non-existent enrollments", async () => {
    const teacher = await createVerifiedUser(t);
    const classRecord = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Geometry" },
    });
    const student = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Omar" },
    });
    await t.prisma.enrollment.create({
      data: { classId: classRecord.id, studentId: student.id },
    });

    expectGqlError(
      await gql(t, ENROLL_STUDENT, {
        token: teacher.accessToken,
        variables: { classId: classRecord.id, studentId: student.id },
      }),
      409,
      "Student is already enrolled",
    );

    await t.prisma.enrollment.deleteMany({
      where: { classId: classRecord.id, studentId: student.id },
    });
    expectGqlError(
      await gql(t, UNENROLL_STUDENT, {
        token: teacher.accessToken,
        variables: { classId: classRecord.id, studentId: student.id },
      }),
      404,
      "Enrollment not found",
    );
  });

  it("treats foreign class and student records as not found", async () => {
    const owner = await createVerifiedUser(t);
    const otherTeacher = await createVerifiedUser(t);
    const foreignClass = await t.prisma.class.create({
      data: { teacherId: owner.id, name: "Private" },
    });
    const foreignStudent = await t.prisma.student.create({
      data: { teacherId: owner.id, name: "Private student" },
    });

    expectGqlError(
      await gql(t, ENROLL_STUDENT, {
        token: otherTeacher.accessToken,
        variables: { classId: foreignClass.id, studentId: foreignStudent.id },
      }),
      404,
      "Class not found",
    );

    const ownClass = await t.prisma.class.create({
      data: { teacherId: otherTeacher.id, name: "Own class" },
    });
    expectGqlError(
      await gql(t, ENROLL_STUDENT, {
        token: otherTeacher.accessToken,
        variables: { classId: ownClass.id, studentId: foreignStudent.id },
      }),
      404,
      "Student not found",
    );
  });

  it("cascades enrollment deletion when a class or student is deleted", async () => {
    const teacher = await createVerifiedUser(t);
    const classRecord = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Science" },
    });
    const student = await t.prisma.student.create({
      data: { teacherId: teacher.id, name: "Sara" },
    });
    await t.prisma.enrollment.create({
      data: { classId: classRecord.id, studentId: student.id },
    });

    await t.prisma.class.delete({ where: { id: classRecord.id } });
    await expect(
      t.prisma.enrollment.findMany({ where: { classId: classRecord.id } }),
    ).resolves.toEqual([]);

    await t.prisma.enrollment.create({
      data: {
        classId: (
          await t.prisma.class.create({
            data: { teacherId: teacher.id, name: "History" },
          })
        ).id,
        studentId: student.id,
      },
    });
    await t.prisma.student.delete({ where: { id: student.id } });
    await expect(
      t.prisma.enrollment.findMany({ where: { studentId: student.id } }),
    ).resolves.toEqual([]);
  });
});
