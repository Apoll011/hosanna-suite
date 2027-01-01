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
  drainReplicationManager,
  getReplicationManagerDiagnostics,
  isConnectionClosedError,
  resetReplicationManager,
  stopReplicationManager,
  type ReplicationCollectionConfig,
  type ReplicationManager,
  type ReplicationManagerDiagnostics,
  type ReplicationOptions,
  type SyncReadiness,
} from "@hosanna/replication";
import { can, type RoleSource } from "@hosanna/auth";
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

export function createPlanningReplicationCollections(
  roles?: RoleSource,
): ReplicationCollectionConfig[] {
  const canPush = (permission: "service.create" | "agenda.create") =>
    roles === undefined ? true : can(roles, permission);
  return [
    { name: "services", wave: 0, push: canPush("service.create") },
    { name: "responsibilityDefinitions", wave: 0, push: false },
    { name: "availabilityBlockouts", wave: 0, push: false },
    { name: "songs", wave: 1, push: false },
    { name: "agendaEvents", wave: 2, push: canPush("agenda.create") },
  ];
}

export function createStudioReplicationCollections(
  roles?: RoleSource,
): ReplicationCollectionConfig[] {
  const canPush = (permission: "song.create" | "folder.create" | "collection.create") =>
    roles === undefined ? true : can(roles, permission);
  return [
    { name: "songs", wave: 0, push: canPush("song.create") },
    { name: "folders", wave: 0, push: canPush("folder.create") },
    { name: "collections", wave: 0, push: canPush("collection.create") },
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

/** Stop new replication cycles while keeping the manager available to drain. */
export function stopReplication(): void {
  stopReplicationManager();
}

/** Stop replication and wait for any in-flight cycle before closing/resetting IDB. */
export async function drainReplication(): Promise<void> {
  await drainReplicationManager();
}

export function getReplicationDiagnostics(): ReplicationManagerDiagnostics {
  return getReplicationManagerDiagnostics();
}

/**
 * Wipe durable replication state for the active storage namespace
 * (demo vs prod checkpoint DB / LS keys).
 */
export async function clearReplicationState(): Promise<void> {
  await clearPkg(workspaceReplicationStorage());
}

export type { ReplicationManager, ReplicationManagerDiagnostics };
