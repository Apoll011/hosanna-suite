// SPDX-License-Identifier: AGPL-3.0-only
import type { CreateNotificationResult } from "@/lib/services/notifications-api";
import { getNotificationService } from "./service";
import { createNotificationSchema } from "./dispatchSchema";
import { AuthHttpError } from "./session";

export async function dispatchNotificationPayload(
  body: unknown,
): Promise<CreateNotificationResult> {
  const parsed = createNotificationSchema.safeParse(body);
  if (!parsed.success) {
    throw new AuthHttpError(400, parsed.error.issues[0]?.message ?? "Invalid body");
  }

  const data = parsed.data;
  const result = await getNotificationService().dispatch({
    userId: data.userId,
    userIds: data.userIds,
    organizationId: data.organizationId,
    teamId: data.teamId,
    teamIds: data.teamIds,
    roles: data.roles as never,
    type: data.type,
    title: data.title,
    body: data.body ?? data.description,
    href: data.href,
    data: data.data,
    channels: data.channels,
    channel: data.channel,
    push: data.push ?? data.fcm,
    email: data.email,
  });

  return {
    ok: true,
    recipientCount: result.recipientCount,
    inbox: result.inbox,
    push: {
      sent: result.push.sent,
      invalidTokensPruned: result.push.invalidTokensPruned,
    },
    email: result.email,
  };
}
