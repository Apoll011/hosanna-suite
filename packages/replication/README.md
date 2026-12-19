# `@hosanna/replication`

Local-first IndexedDB collection engine and configurable HTTP replication for Hosanna apps.

Private package — source exports only (no build step), same style as `@hosanna/logos-ai` / `@hosanna/ui`.

## Engine

- `HosanaCollection`: in-memory store + IndexedDB persistence
- `openIDB` / `idb*` helpers
- Reactive bus (`subscribe` / `notify` / local-change / push-baseline)

### Connection and persistence lifecycle

- Closed-connection IndexedDB operations reject with `ConnectionClosedError` (see `isConnectionClosedError`). They never resolve with fallback values or mutate the collection first.
- `openIDB` accepts a per-connection `onClose` handler. Closing a checkpoint database does not reset the main database connection.
- Collections accept `resolveDb`; a write that hits a closed connection reopens through the resolver and retries once. Only after durable IDB persistence succeeds does the collection update memory and notify subscribers.
- `_countStored()` reads durable record counts for wipe detection. Server merges keep a newer local document instead of replacing it with a stale server row.
- A collection write failure rejects to the caller and leaves both IndexedDB and in-memory state unchanged.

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
  onAfterSync: async ({ db }) => {
    // e.g. recalculate derived local-only counts
  },
});

manager.start();
```

Collections are never hard-coded in this package — the host app supplies wave-ordered configs.

## Sync readiness

`canSync` can return a boolean or an explicit readiness result:

```ts
type SyncReadiness =
  | { ready: true }
  | { ready: false; reason: SyncBlockReason; orgSlug?: string; error?: unknown };

type SyncBlockReason =
  | "blocked"
  | "unauthenticated"
  | "unauthorized"
  | "org_missing"
  | "org_unbound"
  | "org_mismatch"
  | "db_unavailable";
```

When readiness is `false`, the manager makes no HTTP request, sets an explicit error/offline status, and logs the reason and org once until it changes. `db_unavailable` (including a thrown `ConnectionClosedError`) retries with capped exponential backoff.

A sync cycle that hits a connection-closed error pauses and schedules recovery instead of issuing requests against the closed handle. Wipe detection compares the population epoch against durable `_countStored()` counts only when the in-memory view is empty, so a cold memory snapshot cannot trigger a false full pull. Concurrent `replicateNow()` calls share one in-flight cycle and coalesce one follow-up cycle.

## Manager API

`{ start, stop, replicateNow, status$, getStatus }`

Use `resetReplicationManager()` to tear down the singleton; `clearReplicationState(storage)` to wipe checkpoints, server-state cache, and population epoch.

Checkpoint and server-state persistence use a dedicated IndexedDB connection with its own close/versionchange handler, separate from the main workspace database.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
