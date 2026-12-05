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

const CREATE_SCHEDULE = /* GraphQL */ `
  mutation ($input: CreateClassScheduleInput!) {
    createClassSchedule(input: $input) {
      id classId frequency interval timezone status
    }
  }
`;

describe("class schedules", () => {
  it("creates standalone and generated sessions and prevents duplicate generation", async () => {
    const teacher = await createVerifiedUser(t);
    const ownedClass = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Algebra" },
    });
    const startsAt = new Date();
    startsAt.setUTCDate(startsAt.getUTCDate() + 1);
    const endsAt = new Date(startsAt);
    endsAt.setUTCDate(endsAt.getUTCDate() + 3);

    const schedule = expectGqlOk(
      await gql<{ createClassSchedule: { id: string; classId: string } }>(t, CREATE_SCHEDULE, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "DAILY",
            interval: 1,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            timezone: "UTC",
            durationMinutes: 60,
          },
        },
      }),
    ).createClassSchedule;

    await t.prisma.classSession.create({
      data: {
        classId: ownedClass.id,
        startsAt: new Date("2026-11-01T09:00:00.000Z"),
      },
    });

    const initialCount = await t.prisma.classSession.count({
      where: { scheduleId: schedule.id },
    });
    expect(initialCount).toBeGreaterThanOrEqual(3);
    await expect(
      t.prisma.classSession.findMany({
        where: { scheduleId: schedule.id },
        select: { topic: true },
      }),
    ).resolves.toEqual(expect.arrayContaining([{ topic: null }]));

    const generatedSessions = await t.prisma.classSession.findMany({
      where: { scheduleId: schedule.id },
      orderBy: { startsAt: "asc" },
    });
    expect(generatedSessions.every((session) => session.topic === null)).toBe(true);

    expectGqlOk(await gql(t, `
      mutation ($id: ID!, $input: UpdateClassSessionInput!) {
        updateClassSession(id: $id, input: $input) { id topic }
      }
    `, {
      token: teacher.accessToken,
      variables: {
        id: generatedSessions[0].id,
        input: { topic: "  Linear equations  " },
      },
    }));
    expectGqlOk(await gql(t, `
      mutation ($id: ID!, $input: UpdateClassSessionInput!) {
        updateClassSession(id: $id, input: $input) { id topic }
      }
    `, {
      token: teacher.accessToken,
      variables: {
        id: generatedSessions[1].id,
        input: { topic: "Quadratics" },
      },
    }));

    await expect(
      t.prisma.classSession.findUnique({
        where: { id: generatedSessions[0].id },
        select: { topic: true },
      }),
    ).resolves.toEqual({ topic: "Linear equations" });
    await expect(
      t.prisma.classSession.findUnique({
        where: { id: generatedSessions[1].id },
        select: { topic: true },
      }),
    ).resolves.toEqual({ topic: "Quadratics" });

    const regenerated = expectGqlOk(
      await gql<{ generateClassScheduleOccurrences: number }>(
        t,
        `mutation ($id: ID!) { generateClassScheduleOccurrences(id: $id) }`,
        {
          token: teacher.accessToken,
          variables: { id: schedule.id },
        },
      ),
    ).generateClassScheduleOccurrences;

    expect(regenerated).toBe(0);
    await expect(
      t.prisma.classSession.count({ where: { scheduleId: schedule.id } }),
    ).resolves.toBe(initialCount);

    await expect(
      t.prisma.classSession.count({
        where: { classId: ownedClass.id, scheduleId: null },
      }),
    ).resolves.toBe(1);
  });

  it("supports weekly schedule CRUD and monthly recurrence", async () => {
    const teacher = await createVerifiedUser(t);
    const ownedClass = await t.prisma.class.create({
      data: { teacherId: teacher.id, name: "Conversation" },
    });

    const weekly = expectGqlOk(
      await gql<{ createClassSchedule: { id: string; status: string } }>(t, CREATE_SCHEDULE, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "WEEKLY",
            interval: 2,
            weekdays: [1, 3],
            startsAt: "2027-01-04T09:00:00.000Z",
            endsAt: "2027-02-01T09:00:00.000Z",
            timezone: "UTC",
            durationMinutes: 45,
          },
        },
      }),
    ).createClassSchedule;
    expect(weekly.status).toBe("ACTIVE");

    const listed = expectGqlOk(
      await gql<{ classSchedules: Array<{ id: string }> }>(
        t,
        `query ($classId: ID!) { classSchedules(classId: $classId) { id } }`,
        { token: teacher.accessToken, variables: { classId: ownedClass.id } },
      ),
    ).classSchedules;
    expect(listed.map((schedule) => schedule.id)).toContain(weekly.id);

    const viewed = expectGqlOk(
      await gql<{ classSchedule: { id: string; interval: number } }>(
        t,
        `query ($id: ID!) { classSchedule(id: $id) { id interval } }`,
        { token: teacher.accessToken, variables: { id: weekly.id } },
      ),
    ).classSchedule;
    expect(viewed.interval).toBe(2);

    const unchanged = expectGqlOk(
      await gql<{ updateClassSchedule: { id: string } }>(
        t,
        `mutation ($id: ID!, $input: UpdateClassScheduleInput!) {
          updateClassSchedule(id: $id, input: $input) { id }
        }`,
        {
          token: teacher.accessToken,
          variables: { id: weekly.id, input: {} },
        },
      ),
    ).updateClassSchedule;
    expect(unchanged.id).toBe(weekly.id);

    const updated = expectGqlOk(
      await gql<{ updateClassSchedule: { interval: number; durationMinutes: number | null } }>(
        t,
        `mutation ($id: ID!, $input: UpdateClassScheduleInput!) {
          updateClassSchedule(id: $id, input: $input) { interval durationMinutes }
        }`,
        {
          token: teacher.accessToken,
          variables: {
            id: weekly.id,
            input: { interval: 1, durationMinutes: 90 },
          },
        },
      ),
    ).updateClassSchedule;
    expect(updated).toMatchObject({ interval: 1, durationMinutes: 90 });

    const cancelled = expectGqlOk(
      await gql<{ cancelClassSchedule: { status: string } }>(
        t,
        `mutation ($id: ID!) { cancelClassSchedule(id: $id) { status } }`,
        { token: teacher.accessToken, variables: { id: weekly.id } },
      ),
    ).cancelClassSchedule;
    expect(cancelled.status).toBe("CANCELLED");

    expect(
      expectGqlOk(
        await gql<{ generateClassScheduleOccurrences: number }>(
          t,
          `mutation ($id: ID!) { generateClassScheduleOccurrences(id: $id) }`,
          { token: teacher.accessToken, variables: { id: weekly.id } },
        ),
      ).generateClassScheduleOccurrences,
    ).toBe(0);

    expect(
      expectGqlOk(
        await gql<{ deleteClassSchedule: boolean }>(
          t,
          `mutation ($id: ID!) { deleteClassSchedule(id: $id) }`,
          { token: teacher.accessToken, variables: { id: weekly.id } },
        ),
      ).deleteClassSchedule,
    ).toBe(true);

    const monthly = expectGqlOk(
      await gql<{ createClassSchedule: { id: string } }>(t, CREATE_SCHEDULE, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "MONTHLY",
            interval: 1,
            startsAt: "2027-03-15T10:30:00.000Z",
            endsAt: "2027-05-15T10:30:00.000Z",
            timezone: "UTC",
          },
        },
      }),
    ).createClassSchedule;
    expect(monthly.id).toBeTruthy();
  });

  it("validates schedule rules and hides schedules owned by another teacher", async () => {
    const owner = await createVerifiedUser(t);
    const other = await createVerifiedUser(t);
    const ownedClass = await t.prisma.class.create({
      data: { teacherId: owner.id, name: "Physics" },
    });
    const foreignClass = await t.prisma.class.create({
      data: { teacherId: owner.id, name: "Private" },
    });
    const schedule = await t.prisma.classSchedule.create({
      data: {
        classId: ownedClass.id,
        frequency: "DAILY",
        interval: 1,
        startsAt: new Date("2027-01-01T09:00:00.000Z"),
        timezone: "UTC",
      },
    });

    expectGqlError(
      await gql(t, CREATE_SCHEDULE, {
        token: owner.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "WEEKLY",
            interval: 1,
            weekdays: [],
            startsAt: "2027-01-01T09:00:00.000Z",
            timezone: "UTC",
          },
        },
      }),
      422,
      "Validation failed",
    );

    expectGqlError(
      await gql(t, CREATE_SCHEDULE, {
        token: owner.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "DAILY",
            interval: 1,
            weekdays: [1],
            startsAt: "2027-01-01T09:00:00.000Z",
            timezone: "UTC",
          },
        },
      }),
      422,
      "Validation failed",
    );

    expectGqlError(
      await gql(t, CREATE_SCHEDULE, {
        token: owner.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "DAILY",
            startsAt: "2027-01-01T09:00:00.000Z",
            endsAt: "2027-01-01T08:00:00.000Z",
            timezone: "UTC",
          },
        },
      }),
      422,
      "Validation failed",
    );

    expectGqlError(
      await gql(t, `query ($id: ID!) { classSchedule(id: $id) { id } }`, {
        token: other.accessToken,
        variables: { id: schedule.id },
      }),
      404,
      "ClassSchedule not found",
    );

    expectGqlError(
      await gql(t, `query ($classId: ID!) { classSchedules(classId: $classId) { id } }`, {
        token: other.accessToken,
        variables: { classId: foreignClass.id },
      }),
      404,
      "Class not found",
    );

    expectGqlError(
      await gql(t, `mutation ($id: ID!, $input: UpdateClassScheduleInput!) {
        updateClassSchedule(id: $id, input: $input) { id }
      }`, {
        token: owner.accessToken,
        variables: {
          id: schedule.id,
          input: { endsAt: "2026-01-01T00:00:00.000Z" },
        },
      }),
      422,
      "Validation failed",
    );

    expectGqlError(
      await gql(t, `mutation ($id: ID!, $input: UpdateClassScheduleInput!) {
        updateClassSchedule(id: $id, input: $input) { id }
      }`, {
        token: owner.accessToken,
        variables: {
          id: schedule.id,
          input: { frequency: "WEEKLY", weekdays: [] },
        },
      }),
      422,
      "Validation failed",
    );

    expectGqlError(
      await gql(t, `mutation ($id: ID!, $input: UpdateClassScheduleInput!) {
        updateClassSchedule(id: $id, input: $input) { id }
      }`, {
        token: owner.accessToken,
        variables: {
          id: schedule.id,
          input: { weekdays: [1] },
        },
      }),
      422,
      "Validation failed",
    );

    expectGqlError(
      await gql(t, `mutation ($id: ID!) { deleteClassSchedule(id: $id) }`, {
        token: other.accessToken,
        variables: { id: schedule.id },
      }),
      404,
      "ClassSchedule not found",
    );
  });
});
