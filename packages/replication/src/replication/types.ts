/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { AnyDoc, HosanaCollection } from "../engine/collection";

export type ReplicationSyncState = "syncing" | "synced" | "offline" | "error";

/** Minimal Subject-like object so host SyncContext can subscribe with .subscribe() */
export interface StatusSubject {
  subscribe: (fn: (s: ReplicationSyncState) => void) => {
    unsubscribe: () => void;
  };
  next: (s: ReplicationSyncState) => void;
}

export interface ReplicationManagerDiagnostics {
  exists: boolean;
  status: ReplicationSyncState | null;
  running: boolean;
  inFlight: boolean;
  blockedPullCollections: string[];
  blockedPushCollections: string[];
}

export interface ReplicationManager {
  start: (opts?: { forceFullPull?: boolean }) => void;
  stop: () => void;
  drain: () => Promise<void>;
  replicateNow: () => Promise<void>;
  status$: StatusSubject;
  getStatus: () => ReplicationSyncState;
  getDiagnostics: () => ReplicationManagerDiagnostics;
}

/** Collection key on db, also used in `/replication/<name>/push|pull`. */
export type ReplicationCollectionConfig = {
  name: string;
  /** Lower waves run first; same wave runs in parallel. */
  wave: number;
  push?: boolean;
};

export type ReplicationHttpClient = {
  request: <T>(path: string, init?: RequestInit & { method?: string; body?: string }) => Promise<T>;
};

export type ReplicationStorage = {
  checkpointDbName: () => string;
  checkpointLsPrefix: () => string;
  epochLsKey: () => string;
  deleteCheckpointDb?: () => Promise<void>;
};

export type SyncErrorRecovery = "retry" | "handled" | "unhandled";

export type SyncBlockReason =
  | "blocked"
  | "unauthenticated"
  | "unauthorized"
  | "org_missing"
  | "org_unbound"
  | "org_mismatch"
  | "db_unavailable";

export type SyncReadiness =
  { ready: true } | { ready: false; reason: SyncBlockReason; orgSlug?: string; error?: unknown };

export type SyncReadinessCheck = () => boolean | SyncReadiness | Promise<boolean | SyncReadiness>;

/**
 * Host database bag. Must expose named `HosanaCollection`s for each configured
 * collection; may also carry unrelated fields (e.g. `_idb`).
 */
export type ReplicationOptions<TDb = Record<string, HosanaCollection<AnyDoc>>> = {
  db: TDb;
  /** Ordered/wave-configured collections the host wants to sync. */
  collections: ReplicationCollectionConfig[];
  orgSlug: string;
  http: ReplicationHttpClient;
  /** Gate: return false or an explicit readiness block to refuse sync. */
  canSync: SyncReadinessCheck;
  storage: ReplicationStorage;
  /** After a successful full sync cycle (all waves done). Use for derived counts. */
  onAfterSync?: (ctx: { db: TDb; forceFullPull: boolean }) => void | Promise<void>;
  onConflict?: (ctx: {
    collection: string;
    local: SyncableDoc;
    server: SyncableDoc;
  }) => void | Promise<void>;
  onSyncError?: (
    error: unknown,
    ctx: { canRetry: boolean },
  ) => SyncErrorRecovery | Promise<SyncErrorRecovery>;
  /** Default `"[replication]"`. */
  logPrefix?: string;
};

export interface Checkpoint {
  updatedAt: number;
  id: string;
}

export type SyncableDoc = {
  id: string;
  updatedAt: string;
  _deleted?: boolean;
};

/** Wire row for POST /push. */
export interface ChangeRow<T> {
  newDocumentState: WirePartial<T> & { _deleted?: boolean };
  assumedMasterState: { id: string; updatedAt: string } | null;
}

export type WirePartial<T> = { id: string; updatedAt: string } & Partial<T>;

/**
 * Local pending change. Full docs stay in memory for conflict retry /
 * spurious-conflict checks; only a compact delta is serialized to the wire.
 */
export interface PendingChange<T extends SyncableDoc> {
  fullNew: T & { _deleted: boolean };
  /** Last known server snapshot for this id, or null if never synced. */
  fullAssumed: (T & { _deleted: boolean }) | null;
}
