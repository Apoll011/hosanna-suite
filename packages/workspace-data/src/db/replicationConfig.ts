/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Shared workspace replication wiring.
 */

import {
  clearReplicationCollectionState,
  clearReplicationState as clearPkg,
  createReplicationManager,
  isConnectionClosedError,
  resetReplicationManager,
  type ReplicationCollectionConfig,
  type ReplicationManager,
  type ReplicationOptions,
  type SyncReadiness,
} from "@hosanna/replication";
import { getApiClient } from "../api";
import { recalculateAllDerivedCounts } from "./counts";
import type { HosanaDatabase } from "./database";
import {
  deleteIndexedDbByName,
  getCheckpointDbName,
  getCheckpointLsPrefix,
  getEpochLsKey,
} from "./dbNames";
import { getOrgScopeReadiness } from "./orgScope";

export const WORKSPACE_REPLICATION_COLLECTIONS = [
  { name: "services", wave: 0 },
  { name: "responsibilityDefinitions", wave: 0, push: false },
  { name: "availabilityBlockouts", wave: 0, push: false },
  { name: "songs", wave: 1 },
  { name: "folders", wave: 1 },
  { name: "collections", wave: 1 },
  { name: "agendaEvents", wave: 2 },
] as const;

export function createPlanningReplicationCollections(): ReplicationCollectionConfig[] {
  return [
    { name: "services", wave: 0 },
    { name: "responsibilityDefinitions", wave: 0, push: false },
    { name: "availabilityBlockouts", wave: 0, push: false },
    { name: "songs", wave: 1, push: false },
    { name: "agendaEvents", wave: 2 },
  ];
}

export function createStudioReplicationCollections(): ReplicationCollectionConfig[] {
  return [
    { name: "songs", wave: 0 },
    { name: "folders", wave: 0 },
    { name: "collections", wave: 0 },
  ];
}

const DATABASE_COLLECTIONS = [
  "songs",
  "folders",
  "collections",
  "services",
  "agendaEvents",
  "responsibilityDefinitions",
  "availabilityBlockouts",
] as const;

async function clearUnconfiguredCollections(
  db: HosanaDatabase,
  configured: ReadonlySet<string>,
  storage: ReturnType<typeof workspaceReplicationStorage>,
): Promise<void> {
  for (const name of DATABASE_COLLECTIONS) {
    if (configured.has(name)) continue;
    const collection = db[name];
    const ids = collection.getAllRaw().map((doc) => doc.id);
    if (ids.length > 0) await collection._purgeIds(ids);
    await clearReplicationCollectionState(storage, name);
  }
}

function workspaceReplicationStorage() {
  return {
    checkpointDbName: getCheckpointDbName,
    checkpointLsPrefix: getCheckpointLsPrefix,
    epochLsKey: getEpochLsKey,
    deleteCheckpointDb: () => deleteIndexedDbByName(getCheckpointDbName()),
  };
}

export async function getWorkspaceSyncReadiness(
  db: HosanaDatabase,
  orgSlug: string | null | undefined,
): Promise<SyncReadiness> {
  const normalized = orgSlug?.trim() || null;
  if (!normalized) {
    return { ready: false, reason: "org_missing" };
  }
  const scope = await getOrgScopeReadiness(db, normalized);
  switch (scope.state) {
    case "ready":
    case "demo":
      return { ready: true };
    case "org_unbound":
      return { ready: false, reason: "org_unbound", orgSlug: normalized };
    case "org_mismatch":
      return { ready: false, reason: "org_mismatch", orgSlug: normalized };
    case "org_missing":
      return { ready: false, reason: "org_missing", orgSlug: normalized };
    case "db_unavailable":
      return { ready: false, reason: "db_unavailable", orgSlug: normalized, error: scope.error };
  }
}

export function setupReplication(
  db: HosanaDatabase,
  orgSlug: string,
  options?: {
    onSyncError?: ReplicationOptions<HosanaDatabase>["onSyncError"];
    onConflict?: ReplicationOptions<HosanaDatabase>["onConflict"];
    collections?: ReplicationCollectionConfig[];
  },
): ReplicationManager {
  const collections = options?.collections ?? [...WORKSPACE_REPLICATION_COLLECTIONS];
  const configured = new Set(collections.map(({ name }) => name));
  let localScopePrepared = false;
  const storage = workspaceReplicationStorage();

  return createReplicationManager({
    db,
    collections,
    orgSlug,
    http: {
      request: <T>(path: string, init?: RequestInit & { method?: string; body?: string }) =>
        getApiClient().request(path, init) as Promise<T>,
    },
    canSync: async () => {
      const readiness = await getWorkspaceSyncReadiness(db, orgSlug);
      if (!readiness.ready) return readiness;
      if (!localScopePrepared) {
        try {
          await clearUnconfiguredCollections(db, configured, storage);
          localScopePrepared = true;
        } catch (err) {
          if (isConnectionClosedError(err)) {
            return { ready: false, reason: "db_unavailable", orgSlug, error: err };
          }
          throw err;
        }
      }
      return readiness;
    },
    storage,
    onAfterSync: async ({ db: syncedDb }) => {
      await recalculateAllDerivedCounts(syncedDb);
    },
    onSyncError: options?.onSyncError,
    onConflict: options?.onConflict,
    logPrefix: "[hosana-repl]",
  });
}

/** Tear down the package singleton (compat name used by Auth/Sync contexts). */
export function resetReplication(): void {
  resetReplicationManager();
}

/**
 * Wipe durable replication state for the active storage namespace
 * (demo vs prod checkpoint DB / LS keys).
 */
export async function clearReplicationState(): Promise<void> {
  await clearPkg(workspaceReplicationStorage());
}

export type { ReplicationManager };
