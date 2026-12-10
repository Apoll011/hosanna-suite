/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { DEMO_ORG_SLUG } from "@hosanna/demo";

export function resolveDemoRedirectPath(
  raw: string | null,
  origin = "https://studio.hosanna.live",
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, origin);
    if (parsed.origin !== origin) return null;
    if (!parsed.pathname.startsWith(`/${DEMO_ORG_SLUG}/`)) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}
