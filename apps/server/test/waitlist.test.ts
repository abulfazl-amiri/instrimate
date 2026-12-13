import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { post } from "./helpers/api.js";
import { createTestApp, type TestApp } from "./helpers/test-app.js";

let t: TestApp;
const route = "/api/v1/waitlist";

beforeAll(async () => {
  t = await createTestApp();
});
beforeEach(async () => {
  await t.reset();
});
afterAll(async () => {
  await t?.close();
});

describe("POST /api/v1/waitlist", () => {
  it("persists public registrations and accepts duplicate requests without adding rows", async () => {
    await post(t, route, { email: " Teacher@example.com " }).expect(204);
    await post(t, route, { email: "teacher@example.com" }).expect(204);

    expect(await t.prisma.proWaitlistEntry.findMany()).toMatchObject([
      { email: "teacher@example.com" },
    ]);
  });

  it("rejects invalid emails without storing them", async () => {
    await post(t, route, { email: "not-an-email" }).expect(422);
    expect(await t.prisma.proWaitlistEntry.count()).toBe(0);
  });
});
