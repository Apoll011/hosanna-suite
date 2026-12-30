// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Organization scope for the local-first IndexedDB.
 *
 * The main data stores (songs/folders/…) are shared across workspaces on a
 * single device. This module keeps a durable record of which org slug that
 * data belongs to, and wipes everything when the active slug changes so
 * Org A rows can never leak into Org B (sync alone cannot remove them).
 */

import { idbDelete, idbGet, idbPut, isConnectionClosedError } from "@hosanna/replication";
import { isDemoDatabaseMode } from "./runtimeMode";
import type { HosanaDatabase } from "./database";

export const META_STORE = "meta";
export const META_ORG_SLUG_KEY = "orgSlug";

export interface MetaRow {
  key: string;
  value: string;
}

export type OrgScopeState = "matched" | "adopted" | "switched" | "unbound" | "demo";

export interface OrgScopeResult {
  /** True when local data is scoped to `orgSlug` and sync is allowed. */
  matched: boolean;
  /** True when collections / replication state were wiped. */
  cleared: boolean;
  state: OrgScopeState;
}

export type OrgScopeReadiness =
  | { state: "ready"; orgSlug: string }
  | { state: "demo" }
  | { state: "org_missing" }
  | { state: "org_unbound"; orgSlug: string }
  | { state: "org_mismatch"; orgSlug: string; stored: string }
  | { state: "db_unavailable"; orgSlug: string; error: unknown };

async function resolveIdb(db: HosanaDatabase): Promise<IDBDatabase> {
  if (db._connection) return db._connection.resolve();
  return db._idb;
}

async function withMetaConnection<T>(
  db: HosanaDatabase,
  operation: (idb: IDBDatabase) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let idb: IDBDatabase;
    try {
      idb = await resolveIdb(db);
    } catch (err) {
      if (isConnectionClosedError(err) && attempt === 0) continue;
      throw err;
    }
    try {
      return await operation(idb);
    } catch (err) {
      if (!isConnectionClosedError(err) || attempt === 1) throw err;
    }
  }
  throw new Error("[hosana-db] meta connection unavailable");
}

function hasLocalDocs(db: HosanaDatabase): boolean {
  return (
    db.songs.getAllRaw().length +
      db.folders.getAllRaw().length +
      db.collections.getAllRaw().length +
      db.services.getAllRaw().length +
      db.agendaEvents.getAllRaw().length +
      db.responsibilityDefinitions.getAllRaw().length +
      db.availabilityBlockouts.getAllRaw().length >
    0
  );
}

/** Read the org slug currently stamped onto local IDB data (if any). */
export async function getLocalOrgSlug(db: HosanaDatabase): Promise<string | null> {
  const row = await withMetaConnection(db, (idb) =>
    idbGet<MetaRow>(idb, META_STORE, META_ORG_SLUG_KEY),
  );
  const value = row?.value?.trim();
  return value ? value : null;
}

async function setLocalOrgSlug(db: HosanaDatabase, orgSlug: string): Promise<void> {
  await withMetaConnection(db, (idb) =>
    idbPut<MetaRow>(idb, META_STORE, {
      key: META_ORG_SLUG_KEY,
      value: orgSlug,
    }),
  );
}

async function deleteLocalOrgSlug(db: HosanaDatabase): Promise<void> {
  await withMetaConnection(db, (idb) => idbDelete(idb, META_STORE, META_ORG_SLUG_KEY));
}

/**
 * Wipe every domain collection. Does not touch the meta store — callers set
 * the new slug after clearing.
 */
export async function clearAllLocalCollections(db: HosanaDatabase): Promise<void> {
  const results = await Promise.allSettled([
    db.songs.remove(),
    db.folders.remove(),
    db.collections.remove(),
    db.services.remove(),
    db.agendaEvents.remove(),
    db.responsibilityDefinitions.remove(),
    db.availabilityBlockouts.remove(),
  ]);
  const failure = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  if (failure) throw failure.reason;
}

const scopeQueues = new WeakMap<HosanaDatabase, Promise<unknown>>();

function withScopeLock<T>(db: HosanaDatabase, operation: () => Promise<T>): Promise<T> {
  const previous = scopeQueues.get(db) ?? Promise.resolve();
  const next = previous.then(operation, operation);
  scopeQueues.set(
    db,
    next.then(
      () => undefined,
      () => undefined,
    ),
  );
  return next;
}

/**
 * Ensure local IDB data belongs to `orgSlug`.
 *
 * - Matching slug → no-op, sync allowed.
 * - Missing slug on first init → bind and stamp without deleting usable data.
 * - Different stored slug → delete all local collections + replication state,
 *   then stamp the new slug.
 * - No active org → clear leftovers and refuse sync (`matched: false`).
 * - Demo mode → skip (demo uses a separate IDB name).
 */
export function ensureOrgScopedData(
  db: HosanaDatabase,
  orgSlug: string | null | undefined,
): Promise<OrgScopeResult> {
  if (isDemoDatabaseMode()) {
    return Promise.resolve({ matched: true, cleared: false, state: "demo" });
  }
  const normalized = orgSlug?.trim() || null;
  return withScopeLock(db, async () => {
    const stored = await getLocalOrgSlug(db);

    if (!normalized) {
      if (stored !== null || hasLocalDocs(db)) {
        const { clearReplicationState } = await import("./replicationConfig");
        await clearAllLocalCollections(db);
        await clearReplicationState();
        await deleteLocalOrgSlug(db);
        return { matched: false, cleared: true, state: "unbound" };
      }
      return { matched: false, cleared: false, state: "unbound" };
    }

    if (stored === normalized) {
      return { matched: true, cleared: false, state: "matched" };
    }

    const { clearReplicationState } = await import("./replicationConfig");

    if (stored === null) {
      if (hasLocalDocs(db)) {
        console.warn(
          `[hosana-db] org slug missing (active=${normalized}); binding existing local data without clearing`,
        );
      }
      await setLocalOrgSlug(db, normalized);
      return { matched: true, cleared: false, state: "adopted" };
    }

    console.warn(
      `[hosana-db] org slug mismatch (stored=${stored}, active=${normalized}); clearing local data`,
    );
    await clearAllLocalCollections(db);
    await clearReplicationState();
    await setLocalOrgSlug(db, normalized);
    return { matched: true, cleared: true, state: "switched" };
  });
}

/** Explicit readiness check used by replication without mutating scope. */
export async function getOrgScopeReadiness(
  db: HosanaDatabase,
  orgSlug: string | null | undefined,
): Promise<OrgScopeReadiness> {
  if (isDemoDatabaseMode()) return { state: "demo" };
  const normalized = orgSlug?.trim() || null;
  if (!normalized) return { state: "org_missing" };

  try {
    const stored = await getLocalOrgSlug(db);
    if (stored === null) return { state: "org_unbound", orgSlug: normalized };
    if (stored === normalized) return { state: "ready", orgSlug: normalized };
    return { state: "org_mismatch", orgSlug: normalized, stored };
  } catch (error) {
    return { state: "db_unavailable", orgSlug: normalized, error };
  }
}

/**
 * Defense-in-depth gate used by replication: refuse to push/pull when the
 * durable local slug does not match the active workspace.
 */
export async function orgScopeAllowsSync(
  db: HosanaDatabase,
  orgSlug: string | null | undefined,
): Promise<boolean> {
  if (isDemoDatabaseMode()) return true;
  const readiness = await getOrgScopeReadiness(db, orgSlug);
  if (readiness.state === "db_unavailable") throw readiness.error;
  return readiness.state === "ready";
}
