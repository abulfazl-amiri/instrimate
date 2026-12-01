import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createVerifiedUser, expectGqlOk, gql } from "../helpers/api.js";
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

    const schedule = expectGqlOk(
      await gql<{ createClassSchedule: { id: string; classId: string } }>(t, CREATE_SCHEDULE, {
        token: teacher.accessToken,
        variables: {
          input: {
            classId: ownedClass.id,
            frequency: "DAILY",
            interval: 1,
            startsAt: "2026-12-01T09:00:00.000Z",
            endsAt: "2026-12-04T09:00:00.000Z",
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
});
