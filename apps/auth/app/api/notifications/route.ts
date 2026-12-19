// SPDX-License-Identifier: AGPL-3.0-only
import { withAuthCors } from "@hosanna/auth/server";
import { dispatchNotificationPayload } from "@/lib/notifications/dispatch";
import {
  AuthHttpError,
  assertPermission,
  jsonError,
  requireAuthSession,
} from "@/lib/notifications/session";

/** POST /api/notifications — unified multi-channel dispatch. */
async function createNotification(req: Request): Promise<Response> {
  try {
    const ctx = await requireAuthSession();
    assertPermission(ctx, "notification.sent");

    let json: unknown;
    try {
      json = await req.json();
    } catch {
      throw new AuthHttpError(400, "Invalid JSON body");
    }
    const result = await dispatchNotificationPayload(json);
    return Response.json(result, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

const handler = withAuthCors(createNotification);

export const POST = handler;
/** Preflight for Studio / other *.hosanna.live origins. */
export const OPTIONS = handler;
