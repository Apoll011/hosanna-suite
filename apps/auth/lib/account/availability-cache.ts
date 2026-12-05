// SPDX-License-Identifier: AGPL-3.0-only
import type { AvailabilityBlockout, AvailabilitySettings } from "@/lib/services/availability-api";
import { readJson, writeJson } from "@/lib/utils/local-storage";

export type CachedAvailability = {
  blockouts: AvailabilityBlockout[];
  settings: AvailabilitySettings | null;
};

function availabilityKey(userId: string, organizationId: string): string {
  return `hosanna.auth.cached_availability.${userId}.${organizationId}`;
}

export function readCachedAvailability(
  userId: string,
  organizationId: string,
): CachedAvailability | null {
  const parsed = readJson<CachedAvailability>(availabilityKey(userId, organizationId));
  if (!parsed || !Array.isArray(parsed.blockouts)) return null;
  return parsed;
}

export function writeCachedAvailability(
  userId: string,
  organizationId: string,
  value: CachedAvailability,
): void {
  writeJson(availabilityKey(userId, organizationId), value);
}
