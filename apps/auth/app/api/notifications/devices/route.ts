// SPDX-License-Identifier: AGPL-3.0-only
import { disablePushDevice, registerPushDevice } from "@hosanna/notifications";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AuthHttpError, jsonError, requireAuthSession } from "@/lib/notifications/session";

const registerSchema = z
  .object({
    token: z.string().min(8).max(4096).optional(),
    fid: z.string().min(1).max(4096).optional(),
    platform: z.enum(["android", "ios", "web", "unknown"]).optional(),
    appId: z.enum(["musician", "studio", "auth", "unknown"]).optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Boolean(value.token) !== Boolean(value.fid), {
    message: "Provide exactly one of fid or token.",
  });

const disableSchema = z.object({
  token: z.string().min(8).max(4096).optional(),
  fid: z.string().min(1).max(4096).optional(),
  deviceId: z.string().min(1).optional(),
  enabled: z.literal(false).optional(),
});

/** POST /api/notifications/devices — register / rotate FCM token. */
export async function POST(req: Request) {
  try {
    const ctx = await requireAuthSession();
    const json = await req.json();
    const parsed = registerSchema.safeParse(json);
    if (!parsed.success) {
      throw new AuthHttpError(400, parsed.error.issues[0]?.message ?? "Invalid body");
    }

    const device = await registerPushDevice(prisma, {
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      token: parsed.data.token,
      fid: parsed.data.fid,
      platform: parsed.data.platform,
      appId: parsed.data.appId ?? "musician",
      enabled: parsed.data.enabled ?? true,
    });

    const sessionUpdate = parsed.data.fid
      ? { fcm: null, notify: parsed.data.enabled ?? true }
      : { fcm: parsed.data.token, notify: parsed.data.enabled ?? true };
    await prisma.session
      .update({
        where: { id: ctx.sessionId },
        data: sessionUpdate,
      })
      .catch(() => undefined);

    return Response.json({ device }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

/** DELETE /api/notifications/devices — disable a device for the current user. */
export async function DELETE(req: Request) {
  try {
    const ctx = await requireAuthSession();
    const json = await req.json().catch(() => ({}));
    const parsed = disableSchema.safeParse(json);
    if (!parsed.success) {
      throw new AuthHttpError(400, parsed.error.issues[0]?.message ?? "Invalid body");
    }
    if (!parsed.data.fid && !parsed.data.token && !parsed.data.deviceId) {
      throw new AuthHttpError(400, "Provide fid, token, or deviceId.");
    }

    const count = await disablePushDevice(prisma, {
      userId: ctx.userId,
      fid: parsed.data.fid,
      token: parsed.data.token,
      deviceId: parsed.data.deviceId,
    });

    if (parsed.data.token) {
      await prisma.session
        .updateMany({
          where: { userId: ctx.userId, fcm: parsed.data.token },
          data: { fcm: null, notify: false },
        })
        .catch(() => undefined);
    }

    return Response.json({ ok: true, disabled: count });
  } catch (err) {
    return jsonError(err);
  }
}
