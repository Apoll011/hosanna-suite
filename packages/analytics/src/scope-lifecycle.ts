// SPDX-License-Identifier: AGPL-3.0-only

import { getGlobalAnalyticsClient } from "./client.js";

export interface ScopeLifecycleProperties {
  phase: string;
  outcome?: string | null;
  org_slug?: string | null;
  previous_org_slug?: string | null;
  old_principal_hash?: string | null;
  new_principal_hash?: string | null;
  transition_generation?: number | null;
  db_generation?: number | null;
  replication_state?: string | null;
  replication_exists?: boolean | null;
  replication_running?: boolean | null;
  replication_in_flight?: boolean | null;
  recovery_outcome?: string | null;
  backed_up_docs?: number | null;
  error_name?: string | null;
}

export interface ScopeLifecycleContext {
  previousPrincipalId?: string | null;
  nextPrincipalId?: string | null;
  orgSlug?: string | null;
  previousOrgSlug?: string | null;
}

export interface ScopeLifecycleTracker {
  emit: (phase: string, extra?: Partial<ScopeLifecycleProperties>) => void;
}

function fallbackHash(value: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193);
    h2 = Math.imul(h2 ^ code, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

export async function hashAnalyticsIdentifier(
  value: string | null | undefined,
): Promise<string | null> {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      const data = new TextEncoder().encode(trimmed);
      const digest = await subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest))
        .slice(0, 8)
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {}
  return fallbackHash(trimmed);
}

export function createScopeLifecycleTelemetry(
  context: ScopeLifecycleContext = {},
): ScopeLifecycleTracker {
  let hashes: Promise<{ oldHash: string | null; newHash: string | null }> | null = null;
  const ensureHashes = () => {
    if (!hashes) {
      hashes = Promise.all([
        hashAnalyticsIdentifier(context.previousPrincipalId),
        hashAnalyticsIdentifier(context.nextPrincipalId),
      ]).then(([oldHash, newHash]) => ({ oldHash, newHash }));
    }
    return hashes;
  };

  return {
    emit(phase, extra = {}) {
      void ensureHashes()
        .then(({ oldHash, newHash }) => {
          const client =
            getGlobalAnalyticsClient<{ local_scope_lifecycle: ScopeLifecycleProperties }>();
          client?.track("local_scope_lifecycle", {
            phase,
            org_slug: context.orgSlug ?? null,
            previous_org_slug: context.previousOrgSlug ?? null,
            old_principal_hash: oldHash,
            new_principal_hash: newHash,
            ...extra,
          });
        })
        .catch(() => {});
    },
  };
}
