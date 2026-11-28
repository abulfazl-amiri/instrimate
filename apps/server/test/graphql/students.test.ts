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

type GqlStudent = {
  id: string;
  teacherId: string;
  name: string;
  phone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
};

const CREATE_STUDENT = /* GraphQL */ `
  mutation ($input: CreateStudentInput!) {
    createStudent(input: $input) {
      id
      teacherId
      name
      phone
      guardianName
      guardianPhone
    }
  }
`;

const STUDENTS = /* GraphQL */ `
  query ($filter: StudentFilterInput) {
    students(filter: $filter) {
      results
      data {
        id
        teacherId
        name
        phone
        guardianName
        guardianPhone
      }
      totalCount
      page
      limit
      totalPages
      hasNextPage
      hasPreviousPage
    }
  }
`;

describe("students", () => {
  it("supports teacher-scoped CRUD, name search, and pagination", async () => {
    const teacher = await createVerifiedUser(t);
    const first = expectGqlOk(
      await gql<{ createStudent: GqlStudent }>(t, CREATE_STUDENT, {
        token: teacher.accessToken,
        variables: {
          input: {
            name: "  Amina Rahimi ",
            phone: "+93701234567",
            guardianName: "  Farid Rahimi ",
            guardianPhone: "93701234568",
          },
        },
      }),
    ).createStudent;
    expect(first).toMatchObject({
      teacherId: teacher.id,
      name: "Amina Rahimi",
      phone: "+93701234567",
      guardianName: "Farid Rahimi",
      guardianPhone: "93701234568",
    });

    const second = expectGqlOk(
      await gql<{ createStudent: GqlStudent }>(t, CREATE_STUDENT, {
        token: teacher.accessToken,
        variables: { input: { name: "Omar" } },
      }),
    ).createStudent;
    expect(second).toMatchObject({ phone: null, guardianName: null, guardianPhone: null });

    const page = expectGqlOk(
      await gql<{
        students: {
          results: number;
          data: GqlStudent[];
          totalCount: number;
          page: number;
          limit: number;
          totalPages: number;
          hasNextPage: boolean;
        };
      }>(t, STUDENTS, {
        token: teacher.accessToken,
        variables: { filter: { limit: 1, page: 1 } },
      }),
    ).students;
    expect(page).toMatchObject({
      results: 1,
      totalCount: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
      hasNextPage: true,
    });

    const searched = expectGqlOk(
      await gql<{ students: { totalCount: number; data: GqlStudent[] } }>(t, STUDENTS, {
        token: teacher.accessToken,
        variables: { filter: { search: "AMINA" } },
      }),
    ).students;
    expect(searched.totalCount).toBe(1);
    expect(searched.data[0]?.id).toBe(first.id);

    const updated = expectGqlOk(
      await gql<{ updateStudent: GqlStudent }>(
        t,
        `mutation ($id: ID!, $input: UpdateStudentInput!) {
          updateStudent(id: $id, input: $input) {
            id
            teacherId
            name
            phone
            guardianName
            guardianPhone
          }
        }`,
        {
          token: teacher.accessToken,
          variables: {
            id: first.id,
            input: { name: "Amina", phone: null, guardianName: null },
          },
        },
      ),
    ).updateStudent;
    expect(updated).toMatchObject({
      id: first.id,
      name: "Amina",
      phone: null,
      guardianName: null,
      guardianPhone: "93701234568",
    });

    const viewed = expectGqlOk(
      await gql<{ student: GqlStudent }>(
        t,
        "query ($id: ID!) { student(id: $id) { id teacherId name phone guardianName guardianPhone } }",
        { token: teacher.accessToken, variables: { id: first.id } },
      ),
    ).student;
    expect(viewed.id).toBe(first.id);

    expect(
      expectGqlOk(
        await gql<{ deleteStudent: boolean }>(
          t,
          "mutation ($id: ID!) { deleteStudent(id: $id) }",
          { token: teacher.accessToken, variables: { id: second.id } },
        ),
      ).deleteStudent,
    ).toBe(true);
    await expect(t.prisma.student.findUnique({ where: { id: second.id } })).resolves.toBeNull();
  });

  it("hides another teacher's students from listing and every ID operation", async () => {
    const owner = await createVerifiedUser(t);
    const otherTeacher = await createVerifiedUser(t);
    const foreignStudent = await t.prisma.student.create({
      data: {
        teacherId: owner.id,
        name: "Private student",
        phone: "+14155552671",
        guardianPhone: "14155552672",
      },
    });

    const listed = expectGqlOk(
      await gql<{ students: { totalCount: number } }>(t, STUDENTS, {
        token: otherTeacher.accessToken,
      }),
    ).students;
    expect(listed.totalCount).toBe(0);

    expectGqlError(
      await gql(
        t,
        "query ($id: ID!) { student(id: $id) { id phone guardianPhone } }",
        { token: otherTeacher.accessToken, variables: { id: foreignStudent.id } },
      ),
      404,
      "Student not found",
    );
    expectGqlError(
      await gql(
        t,
        `mutation ($id: ID!, $input: UpdateStudentInput!) {
          updateStudent(id: $id, input: $input) { id }
        }`,
        {
          token: otherTeacher.accessToken,
          variables: { id: foreignStudent.id, input: { name: "Stolen" } },
        },
      ),
      404,
      "Student not found",
    );
    expectGqlError(
      await gql(
        t,
        "mutation ($id: ID!) { deleteStudent(id: $id) }",
        { token: otherTeacher.accessToken, variables: { id: foreignStudent.id } },
      ),
      404,
      "Student not found",
    );
    await expect(t.prisma.student.findUnique({ where: { id: foreignStudent.id } }))
      .resolves.toMatchObject({ teacherId: owner.id });
  });

  it.each(["123456", "1234567890123456", "abc1234567", "++1234567", "+123456"])(
    "rejects invalid phone number %j",
    async (phone) => {
      const teacher = await createVerifiedUser(t);
      expectGqlError(
        await gql(t, CREATE_STUDENT, {
          token: teacher.accessToken,
          variables: { input: { name: "Student", phone } },
        }),
        422,
        "Validation failed",
      );
    },
  );
});
