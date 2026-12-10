/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { DEMO_ORG_SLUG } from "@hosanna/demo";
import { resolveSuiteAppHref } from "@hosanna/ui/suite";

export interface StudioSongUrlOptions {
  demoMode?: boolean;
}

export function resolveStudioOrigin(opts?: {
  currentHost?: string;
  overrideUrl?: string | null;
}): string {
  const envOverride = (
    import.meta as ImportMeta & { env?: Record<string, string | undefined> }
  ).env?.VITE_STUDIO_URL?.trim();
  const studioOverride = opts?.overrideUrl?.trim() || envOverride;
  if (studioOverride) return studioOverride.replace(/\/+$/, "");

  const host = (
    opts?.currentHost ?? (typeof window !== "undefined" ? window.location.hostname : "")
  )
    .trim()
    .toLowerCase();

  if (host === "127.0.0.1") return "http://127.0.0.1:5173";
  if (host === "localhost" || host.endsWith(".local")) return "http://localhost:5173";

  return resolveSuiteAppHref("https://studio.hosanna.live", host).replace(/\/+$/, "");
}

export function buildStudioSongUrl(
  songId: string,
  organizationSlug?: string | null,
  studioOrigin = resolveStudioOrigin(),
  options?: StudioSongUrlOptions,
): string {
  const base = studioOrigin.replace(/\/+$/, "");
  const encodedSongId = encodeURIComponent(songId.trim());
  const slug = options?.demoMode ? DEMO_ORG_SLUG : organizationSlug?.trim();
  const path = slug
    ? `/${encodeURIComponent(slug)}/songs/${encodedSongId}`
    : `/songs/${encodedSongId}`;

  if (options?.demoMode) {
    const params = new URLSearchParams({ keep: "1", redirect: path });
    return `${base}/demo?${params.toString()}`;
  }

  return `${base}${path}`;
}
