import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  createAdmin,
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

type GqlClassSession = {
  id: string;
  classId: string;
  startsAt: string;
  endsAt: string | null;
  topic: string | null;
  status: string;
};

type GqlClassSessionsResult = {
  results: number;
  data: GqlClassSession[];
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const CREATE_SESSION = /* GraphQL */ `
  mutation ($input: CreateClassSessionInput!) {
    createClassSession(input: $input) {
      id
      classId
      startsAt
      endsAt
      topic
      status
    }
  }
`;

const SESSION_LIST = /* GraphQL */ `
  query ($classId: ID!, $filter: ClassSessionFilterInput) {
    classSessions(classId: $classId, filter: $filter) {
      results
      data { id classId startsAt endsAt topic status }
      totalCount
      page
      limit
      totalPages
      hasNextPage
      hasPreviousPage
    }
  }
`;

describe("class sessions", () => {
  it("supports teacher-scoped session CRUD and date-range listing", async () => {
    const teacher = await createVerifiedUser(t);
    const ownedClass = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Algebra" },
    });

    const first = expectGqlOk(
      await gql<{ createClassSession: GqlClassSession }>(t, CREATE_SESSION, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            startsAt: "2026-11-01T09:00:00.000Z",
            endsAt: "2026-11-01T10:00:00.000Z",
            topic: "  Linear equations  ",
          },
        },
      }),
    ).createClassSession;
    expect(first).toMatchObject({
      classId: ownedClass.id,
      topic: "Linear equations",
      status: "SCHEDULED",
    });

    const second = expectGqlOk(
      await gql<{ createClassSession: GqlClassSession }>(t, CREATE_SESSION, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            startsAt: "2026-12-01T09:00:00.000Z",
            topic: "Quadratics",
            status: "HELD",
          },
        },
      }),
    ).createClassSession;

    const ranged = expectGqlOk(
      await gql<{ classSessions: GqlClassSessionsResult }>(t, SESSION_LIST, {
        token: teacher.accessToken,
        variables: {
          classId: ownedClass.id,
          filter: {
            from: "2026-11-01T00:00:00.000Z",
            to: "2026-11-30T23:59:59.000Z",
          },
        },
      }),
    ).classSessions;
    expect(ranged.totalCount).toBe(1);
    expect(ranged.data[0].id).toBe(first.id);

    const updated = expectGqlOk(
      await gql<{ updateClassSession: GqlClassSession }>(
        t,
        `mutation ($id: ID!, $input: UpdateClassSessionInput!) {
          updateClassSession(id: $id, input: $input) {
            id topic status endsAt
          }
        }`,
        {
          token: teacher.accessToken,
          variables: {
            id: first.id,
            input: { topic: "Review", status: "CANCELLED", endsAt: null },
          },
        },
      ),
    ).updateClassSession;
    expect(updated).toMatchObject({ id: first.id, topic: "Review", status: "CANCELLED", endsAt: null });

    const viewed = expectGqlOk(
      await gql<{ classSession: GqlClassSession }>(t, `query ($id: ID!) {
        classSession(id: $id) { id topic status }
      }`, {
        token: teacher.accessToken,
        variables: { id: second.id },
      }),
    ).classSession;
    expect(viewed.id).toBe(second.id);

    expect(
      expectGqlOk(
        await gql<{ deleteClassSession: boolean }>(t, "mutation ($id: ID!) { deleteClassSession(id: $id) }", {
          token: teacher.accessToken,
          variables: { id: second.id },
        }),
      ).deleteClassSession,
    ).toBe(true);
  });

  it("hides another teacher's classes and sessions", async () => {
    const owner = await createVerifiedUser(t);
    const other = await createVerifiedUser(t);
    const foreignClass = await t.prisma.class.create({
      data: { teacherId: owner.id, name: "Private" },
    });
    const foreignSession = await t.prisma.classSession.create({
      data: {
        classId: foreignClass.id,
        startsAt: new Date("2026-11-01T09:00:00.000Z"),
      },
    });

    expectGqlError(
      await gql(t, CREATE_SESSION, {
        token: other.accessToken,
        variables: {
          input: {
            classId: foreignClass.id,
            startsAt: "2026-11-01T09:00:00.000Z",
          },
        },
      }),
      404,
      "Class not found",
    );

    expectGqlError(
      await gql(t, SESSION_LIST, {
        token: other.accessToken,
        variables: { classId: foreignClass.id },
      }),
      404,
      "Class not found",
    );

    expectGqlError(
      await gql(t, `query ($id: ID!) { classSession(id: $id) { id } }`, {
        token: other.accessToken,
        variables: { id: foreignSession.id },
      }),
      404,
      "ClassSession not found",
    );
  });

  it("rejects invalid date ranges", async () => {
    const teacher = await createVerifiedUser(t);
    const ownedClass = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Physics" },
    });

    expectGqlError(
      await gql(t, CREATE_SESSION, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            startsAt: "2026-11-01T10:00:00.000Z",
            endsAt: "2026-11-01T09:00:00.000Z",
          },
        },
      }),
      422,
      "Validation failed",
    );
  });

  it("rejects authenticated admins", async () => {
    const admin = await createAdmin(t);
    expectGqlError(
      await gql(t, "query { classSessions(classId: \"00000000-0000-0000-0000-000000000000\") { totalCount } }", {
        token: admin.accessToken,
      }),
      403,
      "You do not have permission",
    );
  });
});
