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
export const META_PRINCIPAL_ID_KEY = "principalId";
export const META_PENDING_BACKUP_PREFIX = "pendingBackup:";

export interface MetaRow {
  key: string;
  value: string;
}

export type OrgScopeState =
  | "matched"
  | "adopted"
  | "switched"
  | "principal_switched"
  | "unbound"
  | "demo";

export interface OrgScopeResult {
  /** True when local data is scoped to `orgSlug` and sync is allowed. */
  matched: boolean;
  /** True when collections / replication state were wiped. */
  cleared: boolean;
  state: OrgScopeState;
  /** Meta key holding a snapshot of local docs discarded on a principal switch. */
  backupKey?: string;
  /** Number of local docs preserved in the principal-switch snapshot. */
  backedUpDocs?: number;
}

export interface EnsureOrgScopeOptions {
  /** Authenticated principal (user id) that owns the local scope. */
  principalId?: string | null;
  /** Clear local data when the stored principal is unbound but the caller knows the principal changed. */
  clearOnUnboundPrincipal?: boolean;
  /** Abort before committing scope mutations when a newer identity transition started. */
  shouldAbort?: () => boolean;
}

export class LocalScopeAbortedError extends Error {
  constructor(message = "[hosana-db] local scope transition aborted") {
    super(message);
    this.name = "LocalScopeAbortedError";
  }
}

export function isLocalScopeAbortedError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      (error as { name?: unknown }).name === "LocalScopeAbortedError",
  );
}

function assertNotAborted(shouldAbort?: () => boolean): void {
  if (shouldAbort?.()) throw new LocalScopeAbortedError();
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

/** Read the user id currently stamped onto local IDB data (if any). */
export async function getLocalPrincipalId(db: HosanaDatabase): Promise<string | null> {
  const row = await withMetaConnection(db, (idb) =>
    idbGet<MetaRow>(idb, META_STORE, META_PRINCIPAL_ID_KEY),
  );
  const value = row?.value?.trim();
  return value ? value : null;
}

async function setLocalPrincipalId(db: HosanaDatabase, principalId: string): Promise<void> {
  await withMetaConnection(db, (idb) =>
    idbPut<MetaRow>(idb, META_STORE, {
      key: META_PRINCIPAL_ID_KEY,
      value: principalId,
    }),
  );
}

async function deleteLocalPrincipalId(db: HosanaDatabase): Promise<void> {
  await withMetaConnection(db, (idb) => idbDelete(idb, META_STORE, META_PRINCIPAL_ID_KEY));
}

function readCollectionDocs(db: HosanaDatabase): Record<string, unknown[]> {
  const names = [
    "songs",
    "folders",
    "collections",
    "services",
    "agendaEvents",
    "responsibilityDefinitions",
    "availabilityBlockouts",
  ] as const;
  const snapshot: Record<string, unknown[]> = {};
  for (const name of names) {
    snapshot[name] = db[name].getAllRaw();
  }
  return snapshot;
}

async function preserveLocalSnapshot(
  db: HosanaDatabase,
  context: {
    orgSlug: string;
    previousPrincipalId: string | null;
    nextPrincipalId: string;
  },
): Promise<{ backupKey: string; docs: number } | null> {
  const collections = readCollectionDocs(db);
  const docs = Object.values(collections).reduce((total, list) => total + list.length, 0);
  if (docs === 0) return null;

  const backupKey = `${META_PENDING_BACKUP_PREFIX}${context.orgSlug}:${context.previousPrincipalId ?? "unknown"}:${Date.now()}`;
  const value = JSON.stringify({
    orgSlug: context.orgSlug,
    previousPrincipalId: context.previousPrincipalId,
    nextPrincipalId: context.nextPrincipalId,
    createdAt: new Date().toISOString(),
    collections,
  });
  await withMetaConnection(db, (idb) =>
    idbPut<MetaRow>(idb, META_STORE, { key: backupKey, value }),
  );
  console.warn(
    `[hosana-db] preserved ${docs} local docs from previous principal in a meta backup before clearing`,
  );
  return { backupKey, docs };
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
  options?: EnsureOrgScopeOptions,
): Promise<OrgScopeResult> {
  if (isDemoDatabaseMode()) {
    return Promise.resolve({ matched: true, cleared: false, state: "demo" });
  }
  const normalized = orgSlug?.trim() || null;
  const normalizedPrincipal = options?.principalId?.trim() || null;
  const shouldAbort = options?.shouldAbort;
  return withScopeLock(db, async () => {
    const stored = await getLocalOrgSlug(db);
    assertNotAborted(shouldAbort);
    const storedPrincipal = await getLocalPrincipalId(db);
    assertNotAborted(shouldAbort);

    if (!normalized) {
      if (stored !== null || storedPrincipal !== null || hasLocalDocs(db)) {
        const { clearReplicationState } = await import("./replicationConfig");
        assertNotAborted(shouldAbort);
        await clearAllLocalCollections(db);
        await clearReplicationState();
        assertNotAborted(shouldAbort);
        await deleteLocalOrgSlug(db);
        await deleteLocalPrincipalId(db);
        return { matched: false, cleared: true, state: "unbound" };
      }
      return { matched: false, cleared: false, state: "unbound" };
    }

    if (stored === normalized) {
      if (normalizedPrincipal && storedPrincipal !== normalizedPrincipal) {
        const { clearReplicationState } = await import("./replicationConfig");
        if (storedPrincipal !== null || options?.clearOnUnboundPrincipal) {
          if (storedPrincipal !== null) {
            console.warn("[hosana-db] principal mismatch within org; clearing local data");
          }
          assertNotAborted(shouldAbort);
          const backup = await preserveLocalSnapshot(db, {
            orgSlug: normalized,
            previousPrincipalId: storedPrincipal,
            nextPrincipalId: normalizedPrincipal,
          });
          assertNotAborted(shouldAbort);
          await clearAllLocalCollections(db);
          await clearReplicationState();
          assertNotAborted(shouldAbort);
          await setLocalPrincipalId(db, normalizedPrincipal);
          return {
            matched: true,
            cleared: true,
            state: "principal_switched",
            ...(backup ? { backupKey: backup.backupKey, backedUpDocs: backup.docs } : {}),
          };
        }
        assertNotAborted(shouldAbort);
        await setLocalPrincipalId(db, normalizedPrincipal);
        return { matched: true, cleared: false, state: "adopted" };
      }
      return { matched: true, cleared: false, state: "matched" };
    }

    const { clearReplicationState } = await import("./replicationConfig");

    if (stored === null) {
      if (hasLocalDocs(db)) {
        console.warn(
          `[hosana-db] org slug missing (active=${normalized}); binding existing local data without clearing`,
        );
      }
      assertNotAborted(shouldAbort);
      await setLocalOrgSlug(db, normalized);
      if (normalizedPrincipal) {
        await setLocalPrincipalId(db, normalizedPrincipal);
      } else {
        await deleteLocalPrincipalId(db);
      }
      return { matched: true, cleared: false, state: "adopted" };
    }

    console.warn(
      `[hosana-db] org slug mismatch (stored=${stored}, active=${normalized}); clearing local data`,
    );
    assertNotAborted(shouldAbort);
    await clearAllLocalCollections(db);
    await clearReplicationState();
    assertNotAborted(shouldAbort);
    await setLocalOrgSlug(db, normalized);
    if (normalizedPrincipal) {
      await setLocalPrincipalId(db, normalizedPrincipal);
    } else {
      await deleteLocalPrincipalId(db);
    }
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
