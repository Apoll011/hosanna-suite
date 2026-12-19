// SPDX-License-Identifier: AGPL-3.0-only
import {
  SERVICE_SIGNATURE_HEADER,
  SERVICE_TIMESTAMP_HEADER,
  verifyServiceRequest,
} from "@hosanna/auth/server";
import "@/lib/auth/server";
import { env } from "@/lib/config/env";
import { dispatchNotificationPayload } from "@/lib/notifications/dispatch";
import { AuthHttpError, jsonError } from "@/lib/notifications/session";

/** POST /api/internal/notifications — signed server-to-server dispatch from the API host. */
export async function POST(req: Request): Promise<Response> {
  try {
    const raw = await req.text();
    const verified = verifyServiceRequest(
      env.betterAuthSecret,
      {
        timestamp: req.headers.get(SERVICE_TIMESTAMP_HEADER),
        signature: req.headers.get(SERVICE_SIGNATURE_HEADER),
      },
      raw,
    );
    if (!verified) {
      throw new AuthHttpError(401, "Invalid service signature");
    }

    let json: unknown;
    try {
      json = raw ? JSON.parse(raw) : null;
    } catch {
      throw new AuthHttpError(400, "Invalid JSON body");
    }
    return Response.json(await dispatchNotificationPayload(json), { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
