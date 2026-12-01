// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getPreferencesForUsers,
  resolveChannelsForUser,
  upsertPreference,
} from "../src/preferences.js";

describe("preference boundary cases", () => {
  it("keeps the exact quiet-hours start inclusive and end exclusive", () => {
    const preference = {
      inbox: true,
      push: true,
      email: true,
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      timezone: "UTC",
    };
    assert.deepEqual(
      resolveChannelsForUser({
        type: "agenda.reminder",
        preference,
        now: new Date("2026-05-10T22:00:00Z"),
      }),
      { inbox: true, push: false, email: false },
    );
    assert.deepEqual(
      resolveChannelsForUser({
        type: "agenda.reminder",
        preference,
        now: new Date("2026-05-11T07:00:00Z"),
      }),
      { inbox: true, push: true, email: true },
    );
  });

  it("evaluates quiet hours in the configured timezone", () => {
    const channels = resolveChannelsForUser({
      type: "agenda.reminder",
      preference: {
        push: true,
        email: true,
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
        timezone: "America/Los_Angeles",
      },
      now: new Date("2026-05-11T05:30:00Z"),
    });
    assert.deepEqual(channels, { inbox: true, push: false, email: false });
  });

  it("ignores incomplete or invalid timezone quiet-hour settings", () => {
    for (const preference of [
      { push: true, email: true, quietHoursStart: "22:00" },
      { push: true, email: true, quietHoursEnd: "07:00" },
      {
        push: true,
        email: true,
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
        timezone: "Not/A_Timezone",
      },
    ]) {
      assert.deepEqual(
        resolveChannelsForUser({
          type: "agenda.reminder",
          preference,
          now: new Date("2026-05-11T05:30:00Z"),
        }),
        { inbox: true, push: true, email: true },
      );
    }
  });

  it("does not apply per-user preferences when a caller requests channels", () => {
    assert.deepEqual(
      resolveChannelsForUser({
        type: "service_updated",
        requested: ["email"],
        preference: { inbox: true, push: true, email: false },
      }),
      { inbox: false, push: false, email: true },
    );
  });

  it("chooses the highest-ranked preference independently for each user", async () => {
    let query: unknown;
    const rows = [
      { userId: "u1", type: null, category: null, push: false },
      { userId: "u1", type: null, category: "agenda", push: true },
      { userId: "u1", type: "agenda.reminder", category: "agenda", push: false },
      { userId: "u2", type: null, category: null, email: true },
      { userId: "u2", type: null, category: "agenda", email: false },
      { userId: "u3", type: null, category: null, inbox: false },
    ];
    const result = await getPreferencesForUsers(
      {
        notificationPreference: {
          findMany: async (args: unknown) => {
            query = args;
            return rows;
          },
        },
      },
      ["u1", "u2", "u3"],
      "agenda.reminder",
    );
    assert.deepEqual((query as { where: { userId: { in: string[] } } }).where.userId.in, [
      "u1",
      "u2",
      "u3",
    ]);
    assert.equal(result.get("u1")?.push, false);
    assert.equal(result.get("u2")?.email, false);
    assert.equal(result.get("u3")?.inbox, false);
  });

  it("applies nullish defaults when creating preference rows", async () => {
    let created: Record<string, unknown> | undefined;
    const result = await upsertPreference(
      {
        notificationPreference: {
          findFirst: async () => null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            created = data;
            return data;
          },
        },
      },
      {
        userId: "user",
        inbox: false,
        push: null,
        email: null,
        quietHoursStart: null,
        quietHoursEnd: "07:00",
        timezone: null,
      },
    );
    assert.equal(created?.userId, "user");
    assert.equal(created?.inbox, false);
    assert.equal(created?.push, true);
    assert.equal(created?.email, false);
    assert.equal(created?.quietHoursStart, null);
    assert.equal(created?.quietHoursEnd, "07:00");
    assert.equal(created?.timezone, null);
    assert.ok(result.id);
  });
});
