// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { PushDeviceTarget, RegisterDeviceInput } from "./types.js";

/**
 * Upsert a push device by Firebase Installation ID or legacy registration token.
 */
export async function registerPushDevice(prisma: any, input: RegisterDeviceInput) {
  const fid = input.fid?.trim();
  const token = input.token?.trim();
  let target: PushDeviceTarget;
  if (input.fid !== undefined) {
    if (!fid || input.token !== undefined) {
      throw new Error("Provide exactly one non-empty push target.");
    }
    target = { fid };
  } else if (token) {
    target = { token };
  } else {
    throw new Error("Provide exactly one non-empty push target.");
  }
  const targetWhere = "fid" in target ? { fid: target.fid } : { token: target.token };

  const now = new Date();
  const enabled = input.enabled ?? true;

  const existing = await prisma.pushDevice.findUnique({ where: targetWhere });
  const targetData = {
    fid: "fid" in target ? target.fid : null,
    token: "token" in target ? target.token : null,
  };
  const data = {
    ...targetData,
    userId: input.userId,
    sessionId: input.sessionId ?? existing?.sessionId ?? null,
    platform: input.platform ?? existing?.platform ?? "unknown",
    appId: input.appId ?? existing?.appId ?? "unknown",
    enabled,
    lastSeenAt: now,
  };

  const device = existing
    ? await prisma.pushDevice.update({
        where: targetWhere,
        data,
      })
    : await prisma.pushDevice.create({
        data: {
          id: randomUUID(),
          ...data,
        },
      });

  if (input.sessionId) {
    await prisma.pushDevice.updateMany({
      where: {
        sessionId: input.sessionId,
        ...(fid ? { token: { not: null } } : { fid: { not: null } }),
      },
      data: { enabled: false },
    });
  }

  return device;
}

/** Disable / detach devices bound to a session (logout / revoke). */
export async function revokeDevicesForSession(prisma: any, sessionId: string): Promise<number> {
  const result = await prisma.pushDevice.updateMany({
    where: { sessionId },
    data: { enabled: false, sessionId: null },
  });
  return result.count;
}

/** Disable a specific device target for a user. */
export async function disablePushDevice(
  prisma: any,
  opts: { userId: string; fid?: string; token?: string; deviceId?: string },
): Promise<number> {
  if (!opts.fid && !opts.token && !opts.deviceId) {
    throw new Error("Provide a push target or device ID.");
  }
  const where: Record<string, unknown> = { userId: opts.userId };
  if (opts.fid) where.fid = opts.fid;
  if (opts.token) where.token = opts.token;
  if (opts.deviceId) where.id = opts.deviceId;
  const result = await prisma.pushDevice.updateMany({
    where,
    data: { enabled: false },
  });
  return result.count;
}

/** Delete dead push devices. */
export async function deletePushDevicesByIds(prisma: any, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await prisma.pushDevice.deleteMany({ where: { id: { in: ids } } });
  return result.count;
}

/** Enabled devices for a set of users, deduped by identifier. */
export async function listEnabledDevicesForUsers(prisma: any, userIds: string[]) {
  if (userIds.length === 0) {
    return [] as Array<{ id: string; userId: string } & PushDeviceTarget>;
  }
  const devices = await prisma.pushDevice.findMany({
    where: { userId: { in: userIds }, enabled: true },
    select: { id: true, userId: true, fid: true, token: true },
  });
  const seen = new Set<string>();
  const unique: Array<{ id: string; userId: string } & PushDeviceTarget> = [];
  for (const d of devices) {
    let target: PushDeviceTarget;
    if (d.fid) {
      target = { fid: d.fid };
    } else if (d.token) {
      target = { token: d.token };
    } else {
      throw new Error(`Push device ${d.id} has no target.`);
    }
    const key = "fid" in target ? `fid:${target.fid}` : `token:${target.token}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ id: d.id, userId: d.userId, ...target });
  }
  return unique;
}

/**
 * One-time migration helper: copy Session.fcm (+ notify) into PushDevice.
 * Idempotent — skips tokens that already exist.
 */
export async function migrateSessionFcmToDevices(prisma: any): Promise<{ migrated: number }> {
  const sessions = await prisma.session.findMany({
    where: { fcm: { not: null }, notify: true },
    select: { id: true, userId: true, fcm: true },
  });

  let migrated = 0;
  for (const session of sessions) {
    if (!session.fcm) continue;
    const existing = await prisma.pushDevice.findUnique({ where: { token: session.fcm } });
    if (existing) continue;
    await prisma.pushDevice.create({
      data: {
        id: randomUUID(),
        userId: session.userId,
        token: session.fcm,
        sessionId: session.id,
        platform: "unknown",
        appId: "musician",
        enabled: true,
        lastSeenAt: new Date(),
      },
    });
    migrated++;
  }
  return { migrated };
}
