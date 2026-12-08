// SPDX-License-Identifier: AGPL-3.0-only
import { env } from "@/lib/config/env";

export const dynamic = "force-dynamic";

// Values go to the function log only: the route itself is public.
export function GET() {
  console.log("[env] auth", JSON.stringify(env, null, 2));
  return Response.json({ ok: true, app: "auth" });
}
