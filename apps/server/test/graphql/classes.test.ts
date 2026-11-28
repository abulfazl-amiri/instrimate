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

type GqlClass = {
  id: string;
  name: string;
  description: string | null;
  status: string;
};

const CREATE_CLASS = /* GraphQL */ `
  mutation ($input: CreateClassInput!) {
    createClass(input: $input) {
      id
      name
      description
      status
    }
  }
`;

const CLASSES = /* GraphQL */ `
  query ($filter: ClassFilterInput) {
    classes(filter: $filter) {
      results
      data {
        id
        name
        description
        status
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

describe("classes", () => {
  it("supports teacher-scoped class CRUD, status filtering, and pagination", async () => {
    const teacher = await createVerifiedUser(t);
    const first = expectGqlOk(
      await gql<{ createClass: GqlClass }>(t, CREATE_CLASS, {
        token: teacher.accessToken,
        variables: { input: { name: "  Algebra  " } },
      }),
    ).createClass;
    expect(first).toMatchObject({
      name: "Algebra",
      description: null,
      status: "ACTIVE",
    });

    const second = expectGqlOk(
      await gql<{ createClass: GqlClass }>(t, CREATE_CLASS, {
        token: teacher.accessToken,
        variables: { input: { name: "Geometry" } },
      }),
    ).createClass;

    const firstPage = expectGqlOk(
      await gql<{
        classes: {
          results: number;
          data: GqlClass[];
          totalCount: number;
          page: number;
          limit: number;
          totalPages: number;
          hasNextPage: boolean;
        };
      }>(t, CLASSES, {
        token: teacher.accessToken,
        variables: { filter: { page: 1, limit: 1 } },
      }),
    ).classes;
    expect(firstPage).toMatchObject({
      results: 1,
      totalCount: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
      hasNextPage: true,
    });

    const update = await gql<{ updateClass: GqlClass }>(
      t,
      `mutation ($id: ID!, $input: UpdateClassInput!) {
        updateClass(id: $id, input: $input) {
          id
          name
          description
          status
        }
      }`,
      {
        token: teacher.accessToken,
        variables: { id: first.id, input: { status: "ARCHIVED", description: "Term 1" } },
      },
    );
    expect(expectGqlOk(update).updateClass).toMatchObject({
      id: first.id,
      name: "Algebra",
      description: "Term 1",
      status: "ARCHIVED",
    });

    const archived = expectGqlOk(
      await gql<{ classes: { data: GqlClass[]; totalCount: number } }>(t, CLASSES, {
        token: teacher.accessToken,
        variables: { filter: { status: "ARCHIVED" } },
      }),
    ).classes;
    expect(archived.totalCount).toBe(1);
    expect(archived.data[0]?.id).toBe(first.id);

    const viewed = expectGqlOk(
      await gql<{ class: GqlClass }>(t, `query ($id: ID!) {
        class(id: $id) { id name description status }
      }`, {
        token: teacher.accessToken,
        variables: { id: second.id },
      }),
    ).class;
    expect(viewed.id).toBe(second.id);

    expect(
      expectGqlOk(
        await gql<{ deleteClass: boolean }>(
          t,
          "mutation ($id: ID!) { deleteClass(id: $id) }",
          { token: teacher.accessToken, variables: { id: second.id } },
        ),
      ).deleteClass,
    ).toBe(true);
  });

  it("hides another teacher's class from listing and every ID operation", async () => {
    const owner = await createVerifiedUser(t);
    const otherTeacher = await createVerifiedUser(t);
    const foreignClass = await t.prisma.class.create({
      data: { teacherId: owner.id, name: "Private class" },
    });

    const listed = expectGqlOk(
      await gql<{ classes: { totalCount: number } }>(t, CLASSES, {
        token: otherTeacher.accessToken,
      }),
    ).classes;
    expect(listed.totalCount).toBe(0);

    const byId = await gql(
      t,
      "query ($id: ID!) { class(id: $id) { id } }",
      { token: otherTeacher.accessToken, variables: { id: foreignClass.id } },
    );
    expectGqlError(byId, 404, "Class not found");

    const update = await gql(
      t,
      `mutation ($id: ID!, $input: UpdateClassInput!) {
        updateClass(id: $id, input: $input) { id }
      }`,
      {
        token: otherTeacher.accessToken,
        variables: { id: foreignClass.id, input: { name: "Stolen" } },
      },
    );
    expectGqlError(update, 404, "Class not found");

    const deletion = await gql(
      t,
      "mutation ($id: ID!) { deleteClass(id: $id) }",
      { token: otherTeacher.accessToken, variables: { id: foreignClass.id } },
    );
    expectGqlError(deletion, 404, "Class not found");
    await expect(
      t.prisma.class.findUnique({ where: { id: foreignClass.id } }),
    ).resolves.toMatchObject({ teacherId: owner.id });
  });

  it.each(["", "   ", "x".repeat(101)])("rejects invalid class name %j", async (name) => {
    const teacher = await createVerifiedUser(t);
    const result = await gql(t, CREATE_CLASS, {
      token: teacher.accessToken,
      variables: { input: { name } },
    });

    expectGqlError(result, 422, "Validation failed");
  });

  it("rejects authenticated admins", async () => {
    const admin = await createAdmin(t);

    expectGqlError(
      await gql(t, CLASSES, { token: admin.accessToken }),
      403,
      "You do not have permission",
    );
    expectGqlError(
      await gql(t, CREATE_CLASS, {
        token: admin.accessToken,
        variables: { input: { name: "Not a teacher" } },
      }),
      403,
      "You do not have permission",
    );
  });
});
