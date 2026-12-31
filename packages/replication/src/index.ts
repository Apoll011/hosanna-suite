/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * `@hosanna/replication` — IndexedDB engine + configurable HTTP replication.
 *
 * Prefer subpaths when you only need one layer:
 * - `@hosanna/replication/engine` — IndexedDB helpers + `HosanaCollection`
 * - `@hosanna/replication/replication` — sync manager + wire utilities
 *
 * The root export remains the convenience barrel (backward compatible).
 */

export {
  HosanaCollection,
  openIDB,
  idbGet,
  idbGetAll,
  idbGetAllByIndex,
  idbBulkPut,
  idbPut,
  idbDelete,
  idbBulkDelete,
  idbClear,
  idbCount,
  isConnectionClosed,
  isConnectionClosedError,
  createConnectionClosedError,
  _registerResetDatabase,
  type ConnectionCloseReason,
  type OpenIDBOptions,
  subscribe,
  notify,
  notifyCollection,
  subscribeLocalChange,
  notifyLocalChange,
  subscribePushBaseline,
  notifyPushBaseline,
  type AnyDoc,
  type Selector,
  type FindOptions,
  type Subscription,
  type Observable,
  type LiveQuery,
  type LiveDocument,
  type HosanaDoc,
  type Listener,
} from "./engine";

export {
  createReplicationManager,
  resetReplicationManager,
  stopReplicationManager,
  drainReplicationManager,
  getReplicationManagerDiagnostics,
  clearReplicationState,
  clearReplicationCollectionState,
  deepEqual,
  diffNewDocumentState,
  stripNonReplicatedFields,
  omitVolatile,
  isSpuriousConflict,
  isTransientNetworkError,
  isPermissionDeniedSyncError,
  isDatabaseResetSyncError,
  attachReplicationErrorContext,
  describeReplicationError,
  type ReplicationErrorContext,
  type ReplicationErrorDetails,
  type ReplicationSyncState,
  type StatusSubject,
  type ReplicationManager,
  type ReplicationManagerDiagnostics,
  type ReplicationCollectionConfig,
  type ReplicationHttpClient,
  type ReplicationStorage,
  type ReplicationOptions,
  type SyncErrorRecovery,
  type SyncBlockReason,
  type SyncReadiness,
  type SyncReadinessCheck,
  type Checkpoint,
  type SyncableDoc,
} from "./replication";
