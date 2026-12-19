/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Configurable HTTP replication manager.
 * Collections / storage keys / HTTP client are injected by the host app.
 */

import { subscribeLocalChange, subscribePushBaseline } from "../engine/bus";
import type { HosanaCollection } from "../engine/collection";
import { isConnectionClosedError } from "../engine/idb";
import {
  clearCheckpointDbHandle,
  clearCheckpointPersistence,
  getPopulationEpoch,
  markPopulationEpoch,
} from "./checkpoints";
import { countConfiguredDocs, runSyncCycle, type DbWithCollections } from "./cycle";
import { isTransientNetworkError } from "./network";
import { clearServerCacheModule, hydrateServerCache, rememberPushBaseline } from "./serverCache";
import { makeStatusSubject } from "./status";
import type {
  ReplicationManager,
  ReplicationOptions,
  ReplicationStorage,
  ReplicationSyncState,
  SyncableDoc,
  SyncReadiness,
} from "./types";

type AnyCollection = HosanaCollection<SyncableDoc & Record<string, unknown>>;

let replicationManagerInstance: ReplicationManager | null = null;

/** Tear down the existing singleton so a fresh one can be created. */
export function resetReplicationManager(): void {
  if (replicationManagerInstance) {
    replicationManagerInstance.stop();
    replicationManagerInstance = null;
  }
  clearServerCacheModule();
  clearCheckpointDbHandle();
}

/**
 * Wipe durable replication state (checkpoints, server-state cache, population
 * epoch) using the host-injected storage key getters.
 */
export async function clearReplicationState(storage: ReplicationStorage): Promise<void> {
  clearServerCacheModule();
  await clearCheckpointPersistence(storage);
  clearCheckpointDbHandle();
}

export function createReplicationManager<TDb>(
  options: ReplicationOptions<TDb>,
): ReplicationManager {
  if (replicationManagerInstance) return replicationManagerInstance;

  const {
    db,
    collections,
    orgSlug,
    http,
    canSync,
    storage,
    onAfterSync,
    onSyncError,
    onConflict,
    logPrefix = "[replication]",
  } = options;

  const status$ = makeStatusSubject();
  let currentStatus: ReplicationSyncState = "synced";
  let running = false;
  let interval: ReturnType<typeof setInterval> | null = null;
  let onlineListener: (() => void) | null = null;
  let offlineListener: (() => void) | null = null;
  const activeOrgSlug = orgSlug.trim();
  const collectionNames = collections.map((c) => c.name);

  // Coalescing sync lock — callers of replicateNow always await until the
  // in-flight sync AND any follow-ups queued while it ran have finished.
  let currentRun: Promise<void> | null = null;
  let syncQueued = false;
  let queuedForceFullPull = false;

  const SAVE_DEBOUNCE_MS = 800;
  let saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribeLocalChanges: Array<() => void> = [];
  const unsubscribePushBaselines: Array<() => void> = [];

  const dbBag = db as DbWithCollections;

  // Capture pre-write baselines for the lifetime of this manager (including
  // before start()), so an edit after refresh still gets a partial push.
  for (const name of collectionNames) {
    void hydrateServerCache(storage, name);
    const collection = dbBag[name] as unknown as AnyCollection | undefined;
    if (!collection) continue;
    unsubscribePushBaselines.push(
      subscribePushBaseline(name, (previousDoc) => {
        rememberPushBaseline(name, previousDoc, collection.getLocalFieldNames());
      }),
    );
  }

  const scheduleSyncOnSave = () => {
    if (!running) return;
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(() => {
      saveDebounceTimer = null;
      void doSync();
    }, SAVE_DEBOUNCE_MS);
  };

  const updateStatus = (s: ReplicationSyncState) => {
    if (currentStatus !== s) {
      currentStatus = s;
      status$.next(s);
    }
  };

  let lastBlockKey: string | null = null;
  let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
  let recoveryAttempt = 0;

  const clearRecoveryTimer = () => {
    if (recoveryTimer) clearTimeout(recoveryTimer);
    recoveryTimer = null;
  };

  function scheduleRecovery() {
    if (!running || recoveryTimer) return;
    const delay = Math.min(1_000 * 2 ** recoveryAttempt, 30_000);
    recoveryAttempt += 1;
    recoveryTimer = setTimeout(() => {
      recoveryTimer = null;
      if (running) void doSync();
    }, delay);
  }

  function handleReadinessBlocked(readiness: Extract<SyncReadiness, { ready: false }>): void {
    const key = `${readiness.reason}:${readiness.orgSlug ?? activeOrgSlug}`;
    if (key !== lastBlockKey) {
      lastBlockKey = key;
      const closure =
        isConnectionClosedError(readiness.error) ? " (IndexedDB connection closed)" : "";
      console.warn(
        `${logPrefix} sync blocked: reason=${readiness.reason} org="${readiness.orgSlug ?? activeOrgSlug}"${closure}`,
      );
    }
    updateStatus(navigator.onLine ? "error" : "offline");
    if (readiness.reason === "db_unavailable") scheduleRecovery();
  }

  async function normalizeReadiness(
    value: Awaited<ReturnType<ReplicationOptions<TDb>["canSync"]>>,
  ): Promise<SyncReadiness> {
    if (typeof value === "boolean") {
      return value
        ? { ready: true }
        : { ready: false, reason: "blocked", orgSlug: activeOrgSlug };
    }
    return value;
  }

  async function detectIdbWipe(): Promise<boolean> {
    if (getPopulationEpoch(storage) === 0) return false;
    if (countConfiguredDocs(dbBag, collections) > 0) return false;
    let durableCount = 0;
    for (const cfg of collections) {
      const collection = dbBag[cfg.name] as unknown as AnyCollection | undefined;
      if (!collection) continue;
      durableCount +=
        typeof collection._countStored === "function"
          ? await collection._countStored()
          : collection.getAllRaw().length;
      if (durableCount > 0) return false;
    }
    return durableCount === 0;
  }

  async function runSyncOnce(forceFullPull: boolean) {
    if (!navigator.onLine) {
      updateStatus("offline");
      return;
    }

    let readiness: SyncReadiness;
    try {
      readiness = await normalizeReadiness(await canSync());
    } catch (err) {
      if (!isConnectionClosedError(err)) throw err;
      readiness = {
        ready: false,
        reason: "db_unavailable",
        orgSlug: activeOrgSlug,
        error: err,
      };
    }
    if (!readiness.ready) {
      handleReadinessBlocked(readiness as Extract<SyncReadiness, { ready: false }>);
      return;
    }
    lastBlockKey = null;
    clearRecoveryTimer();
    recoveryAttempt = 0;

    updateStatus("syncing");
    const shouldAbort = () => !running;

    const idbWiped = forceFullPull || (await detectIdbWipe());
    if (shouldAbort()) return;
    if (idbWiped && !forceFullPull) {
      console.warn(
        `${logPrefix} IDB appears empty after previously being populated; ` +
          "forcing full pull to restore data.",
      );
    }

    await runSyncCycle(dbBag, collections, http, storage, idbWiped, shouldAbort, onConflict);
    if (shouldAbort()) return;

    // Only mark populated when we actually have data (avoids false wipe
    // detection for brand-new empty accounts).
    if (countConfiguredDocs(dbBag, collections) > 0) {
      markPopulationEpoch(storage);
    }

    try {
      await onAfterSync?.({ db, forceFullPull: idbWiped });
    } catch (err) {
      console.error(`${logPrefix} onAfterSync error:`, err);
    }

    updateStatus("synced");
  }

  function doSync(forceFullPull = false): Promise<void> {
    syncQueued = true;
    queuedForceFullPull = queuedForceFullPull || forceFullPull;

    if (currentRun) return currentRun;

    currentRun = (async () => {
      try {
        while (syncQueued) {
          if (!running) {
            syncQueued = false;
            queuedForceFullPull = false;
            break;
          }
          const force = queuedForceFullPull;
          syncQueued = false;
          queuedForceFullPull = false;
          let canRetry = true;
          for (;;) {
            try {
              await runSyncOnce(force);
              break;
            } catch (err) {
              if (isConnectionClosedError(err)) {
                const key = `db_unavailable:${activeOrgSlug}`;
                if (key !== lastBlockKey) {
                  lastBlockKey = key;
                  console.warn(
                    `${logPrefix} sync paused: IndexedDB connection closed; retrying after reconnect`,
                  );
                }
                updateStatus(navigator.onLine ? "error" : "offline");
                scheduleRecovery();
                break;
              }
              if (onSyncError) {
                let action: Awaited<ReturnType<NonNullable<typeof onSyncError>>> = "unhandled";
                try {
                  action = await onSyncError(err, { canRetry });
                } catch (hookErr) {
                  console.error(`${logPrefix} onSyncError error:`, hookErr);
                }
                if (action === "retry" && canRetry) {
                  canRetry = false;
                  if (!running) break;
                  continue;
                }
                if (action === "handled") {
                  break;
                }
              }

              if (isTransientNetworkError(err)) {
                console.warn(`${logPrefix} Sync paused while the network was unavailable.`);
              } else {
                console.error(`${logPrefix} Sync error:`, err);
              }
              updateStatus(navigator.onLine ? "error" : "offline");
              break;
            }
          }
        }
      } finally {
        const followUp = syncQueued && running;
        const force = queuedForceFullPull;
        currentRun = null;
        if (followUp) {
          await doSync(force).catch((err) => {
            console.error(`${logPrefix} Follow-up sync error:`, err);
          });
        }
      }
    })();

    return currentRun;
  }

  const start = (opts?: { forceFullPull?: boolean }) => {
    if (running) return;
    running = true;
    lastBlockKey = null;
    recoveryAttempt = 0;
    clearRecoveryTimer();

    void doSync(Boolean(opts?.forceFullPull));

    interval = setInterval(() => {
      if (running) void doSync();
    }, 15_000);

    onlineListener = () => {
      if (running) void doSync();
    };
    offlineListener = () => updateStatus("offline");
    window.addEventListener("online", onlineListener);
    window.addEventListener("offline", offlineListener);

    for (const name of collectionNames) {
      unsubscribeLocalChanges.push(subscribeLocalChange(name, scheduleSyncOnSave));
    }
  };

  const stop = () => {
    running = false;
    clearRecoveryTimer();
    lastBlockKey = null;
    recoveryAttempt = 0;
    if (interval) clearInterval(interval);
    interval = null;
    if (onlineListener) window.removeEventListener("online", onlineListener);
    if (offlineListener) window.removeEventListener("offline", offlineListener);
    onlineListener = null;
    offlineListener = null;

    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = null;
    syncQueued = false;
    queuedForceFullPull = false;
    while (unsubscribeLocalChanges.length) {
      unsubscribeLocalChanges.pop()!();
    }
    while (unsubscribePushBaselines.length) {
      unsubscribePushBaselines.pop()!();
    }
  };

  const replicateNow = async () => {
    if (!navigator.onLine) {
      updateStatus("offline");
      return;
    }
    const wasRunning = running;
    if (!wasRunning) running = true;
    try {
      await doSync();
    } finally {
      if (!wasRunning) running = false;
    }
  };

  replicationManagerInstance = {
    start,
    stop,
    replicateNow,
    status$,
    getStatus: () => currentStatus,
  };

  return replicationManagerInstance;
}
