/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type {
  ReplicationSyncState,
  StatusSubject,
  ReplicationManager,
  ReplicationCollectionConfig,
  ReplicationHttpClient,
  ReplicationStorage,
  ReplicationOptions,
  SyncErrorRecovery,
  SyncBlockReason,
  SyncReadiness,
  SyncReadinessCheck,
  Checkpoint,
  SyncableDoc,
  ChangeRow,
  WirePartial,
  PendingChange,
} from "./types";

export { makeStatusSubject } from "./status";
export { isTransientNetworkError } from "./network";

export {
  VOLATILE_FIELDS,
  omitVolatile,
  deepEqual,
  isSpuriousConflict,
  stripNonReplicatedFields,
  diffNewDocumentState,
  toAssumedMasterState,
  chunkArray,
} from "./wire";

export {
  createReplicationManager,
  resetReplicationManager,
  clearReplicationState,
} from "./createManager";
export { clearReplicationCollectionState } from "./checkpoints";

export { pushWithConflictRetry } from "./push";
export { pullCollection, PULL_BATCH } from "./pull";
export {
  replicateCollection,
  runSyncCycle,
  groupCollectionsByWave,
  countConfiguredDocs,
  PUSH_BATCH,
} from "./cycle";
