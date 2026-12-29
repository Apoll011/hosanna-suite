# @hosanna/replication

Local-first IndexedDB collection engine and configurable HTTP replication for Hosanna apps. This is a private source-only workspace package with three entry points: `@hosanna/replication`, `@hosanna/replication/engine`, and `@hosanna/replication/replication`.

## Engine

- `HosanaCollection`: in-memory store with durable IndexedDB persistence.
- `openIDB` and `idb*` helpers for reads, writes, counts, and deletes.
- Reactive bus helpers for collection, local-change, and push-baseline events.

Connection and persistence guarantees:

- IndexedDB operations on a closed connection reject with `ConnectionClosedError`; they do not resolve with fallback values or mutate memory first. Use `isConnectionClosed`, `isConnectionClosedError`, and `createConnectionClosedError` to handle them.
- `openIDB` accepts a per-connection `onClose` handler. Closing a checkpoint database does not reset the main workspace database.
- Collections accept `resolveDb`; a write that hits a closed connection reopens through the resolver and retries once. Memory and subscribers update only after durable IndexedDB persistence succeeds.
- A collection write failure rejects to the caller and leaves both IndexedDB and in-memory state unchanged.
- Server merges ignore a stale server row when the local document has a newer `updatedAt`. `_countStored()` supports wipe detection from durable counts.

## Replication

```ts
import { createReplicationManager } from "@hosanna/replication";

const manager = createReplicationManager({
  db,
  collections: [
    { name: "services", wave: 0 },
    { name: "songs", wave: 1 },
    { name: "folders", wave: 1 },
  ],
  orgSlug: "acme",
  http: { request: (path, init) => api.request(path, init) },
  canSync: () => true,
  storage: {
    checkpointDbName: () => "app_checkpoints",
    checkpointLsPrefix: () => "app_repl_checkpoint",
    epochLsKey: () => "app_repl_epoch",
  },
  onAfterSync: async ({ db, forceFullPull }) => {
    void db;
    void forceFullPull;
  },
});

manager.start();
```

Collections are never hard-coded in this package. The host supplies wave-ordered configs; lower waves run first and collections in the same wave run in parallel. A collection config can set `push: false` for read-only downloads.

## Sync readiness

`canSync` returns a boolean or an explicit `SyncReadiness` value:

```ts
type SyncBlockReason =
  | "blocked"
  | "unauthenticated"
  | "unauthorized"
  | "org_missing"
  | "org_unbound"
  | "org_mismatch"
  | "db_unavailable";
```

When readiness returns `{ ready: false }`, the manager makes no HTTP request, sets an explicit error or offline status, and logs the reason and organization once until they change. `db_unavailable`, including a thrown `ConnectionClosedError`, retries with capped exponential backoff.

A sync cycle that hits a connection-closed error pauses and schedules recovery instead of issuing requests against the closed handle. Wipe detection compares the population epoch against durable stored counts only when the in-memory view is empty, so a cold memory snapshot cannot trigger a false full pull. Concurrent `replicateNow()` calls share one in-flight cycle and coalesce one follow-up cycle.

## Manager API

`createReplicationManager` returns the singleton manager. Its API is `{ start, stop, replicateNow, status$, getStatus }`.

- `start({ forceFullPull?: boolean })` begins syncing.
- `stop()` stops background work.
- `replicateNow()` triggers a cycle and returns when it settles.
- `status$` and `getStatus()` expose sync state.

Use `resetReplicationManager()` to tear down the singleton. `clearReplicationState(storage)` wipes checkpoints, server-state cache, and the population epoch; `clearReplicationCollectionState(storage, collection)` clears one collection. Checkpoint and server-state persistence use a dedicated IndexedDB connection with its own close and versionchange handling.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
