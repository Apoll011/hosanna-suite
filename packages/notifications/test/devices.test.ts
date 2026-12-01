// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deletePushDevicesByIds,
  disablePushDevice,
  listEnabledDevicesForUsers,
  migrateSessionFcmToDevices,
  registerPushDevice,
  revokeDevicesForSession,
} from "../src/devices.js";

describe("registerPushDevice", () => {
  it("requires exactly one non-empty target", async () => {
    await assert.rejects(() => registerPushDevice({}, { userId: "u1" }), /exactly one/);
    await assert.rejects(
      () => registerPushDevice({}, { userId: "u1", token: " ", fid: "fid" }),
      /exactly one/,
    );
  });

  it("updates an existing FID row", async () => {
    const prisma = {
      pushDevice: {
        findUnique: async () => ({
          fid: "fid",
          sessionId: "old",
          platform: "android",
          appId: "musician",
        }),
        update: async (args: any) => args.data,
        create: async () => {
          throw new Error("should not create");
        },
      },
    };
    const row = await registerPushDevice(prisma, {
      userId: "u2",
      fid: "fid",
      platform: "ios",
      appId: "studio",
    });
    assert.equal(row.userId, "u2");
    assert.equal(row.platform, "ios");
    assert.equal(row.appId, "studio");
    assert.equal(row.enabled, true);
  });

  it("creates a new device when token is unknown", async () => {
    const prisma = {
      pushDevice: {
        findUnique: async () => null,
        create: async (args: any) => args.data,
      },
    };
    const row = await registerPushDevice(prisma, {
      userId: "u1",
      token: "new-token",
    });
    assert.equal(row.token, "new-token");
    assert.equal(row.platform, "unknown");
    assert.equal(row.appId, "unknown");
    assert.ok(row.id);
  });

  it("creates a FID row and disables legacy tokens for the same session", async () => {
    let created: any;
    let disabledQuery: any;
    const prisma = {
      pushDevice: {
        findUnique: async () => null,
        create: async ({ data }: any) => {
          created = data;
          return data;
        },
        updateMany: async (args: any) => {
          disabledQuery = args;
          return { count: 1 };
        },
      },
    };

    await registerPushDevice(prisma, {
      userId: "u1",
      sessionId: "s1",
      fid: "fid-123",
    });

    assert.equal(created.fid, "fid-123");
    assert.equal(created.token, null);
    assert.deepEqual(disabledQuery.where, {
      sessionId: "s1",
      token: { not: null },
    });
    assert.deepEqual(disabledQuery.data, { enabled: false });
  });
});

describe("device lifecycle helpers", () => {
  it("revokeDevicesForSession disables bound devices", async () => {
    const prisma = {
      pushDevice: {
        updateMany: async (args: any) => {
          assert.equal(args.where.sessionId, "s1");
          assert.equal(args.data.enabled, false);
          return { count: 2 };
        },
      },
    };
    assert.equal(await revokeDevicesForSession(prisma, "s1"), 2);
  });

  it("disablePushDevice filters by FID", async () => {
    const prisma = {
      pushDevice: {
        updateMany: async (args: any) => {
          assert.equal(args.where.userId, "u1");
          assert.equal(args.where.fid, "fid");
          return { count: 1 };
        },
      },
    };
    assert.equal(await disablePushDevice(prisma, { userId: "u1", fid: "fid" }), 1);
  });

  it("requires a target when disabling a device", async () => {
    await assert.rejects(
      () => disablePushDevice({}, { userId: "u1" }),
      /push target or device ID/i,
    );
  });

  it("deletePushDevicesByIds no-ops on empty input", async () => {
    assert.equal(await deletePushDevicesByIds({}, []), 0);
  });

  it("deletePushDevicesByIds deletes matching ids", async () => {
    const prisma = {
      pushDevice: {
        deleteMany: async (args: any) => {
          assert.deepEqual(args.where.id, { in: ["a", "b"] });
          return { count: 2 };
        },
      },
    };
    assert.equal(await deletePushDevicesByIds(prisma, ["a", "b"]), 2);
  });

  it("listEnabledDevicesForUsers dedupes FIDs and tokens separately", async () => {
    const prisma = {
      pushDevice: {
        findMany: async () => [
          { id: "1", userId: "u1", token: "same", fid: null },
          { id: "2", userId: "u2", token: "same", fid: null },
          { id: "3", userId: "u3", token: null, fid: "same" },
        ],
      },
    };
    const devices = await listEnabledDevicesForUsers(prisma, ["u1", "u2", "u3"]);
    assert.equal(devices.length, 2);
    assert.deepEqual(devices[0], { id: "1", userId: "u1", token: "same" });
    assert.deepEqual(devices[1], { id: "3", userId: "u3", fid: "same" });
  });

  it("listEnabledDevicesForUsers returns [] for empty users", async () => {
    assert.deepEqual(await listEnabledDevicesForUsers({}, []), []);
  });

  it("migrateSessionFcmToDevices skips existing tokens", async () => {
    const created: string[] = [];
    const prisma = {
      session: {
        findMany: async () => [
          { id: "s1", userId: "u1", fcm: "tok-a" },
          { id: "s2", userId: "u2", fcm: "tok-b" },
          { id: "s3", userId: "u3", fcm: null },
        ],
      },
      pushDevice: {
        findUnique: async ({ where }: any) => (where.token === "tok-a" ? { id: "existing" } : null),
        create: async ({ data }: any) => {
          created.push(data.token);
          return data;
        },
      },
    };
    const result = await migrateSessionFcmToDevices(prisma);
    assert.equal(result.migrated, 1);
    assert.deepEqual(created, ["tok-b"]);
  });
});
