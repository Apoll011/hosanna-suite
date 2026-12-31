# Data model and sync

Hosanna is **local-first**: Studio keeps a full local library copy, while Planning replicates its services, events, and song catalog. Clients reconcile with the server over HTTP replication. Auth, billing, notes, annotations, and AI config use normal REST (plus Firestore for live signals).

## Local stores

| Client   | Engine                                                | Collections                                         |
| -------- | ----------------------------------------------------- | --------------------------------------------------- |
| Studio   | `@hosanna/workspace-data` over `@hosanna/replication` | songs, folders, collections, services, agendaEvents |
| Planning | `@hosanna/workspace-data` over `@hosanna/replication` | songs, services, agendaEvents                       |
| Flutter  | Drift / SQLite                                        | songs, folders, collections, services               |

Studio and Planning both replicate `agendaEvents`. Flutter’s sync adapters today cover the four library/service collections; agenda may follow the same protocol when added on mobile.
The browser apps import one workspace-data package, so they share the local schema, organization-scope rules, and replication protocol. Browser origin isolation gives each app its own IndexedDB database and replication checkpoints.

Demo sessions use the shared `@hosanna/demo` fixtures with deterministic document IDs. Each app seeds its own isolated demo IndexedDB because browser storage is scoped to the app origin. Demo mode does not start remote replication.

### Local persistence and recovery

- Collections write to IndexedDB before mutating memory or notifying UI subscribers. A failed write rejects to the caller and leaves the prior local document intact.
- A transient IndexedDB closure does not force a page reload. Operations reject with a connection-closed error, the main connection reopens through the shared resolver, and collections rebind and retry once. The database singleton survives the closure.
- Checkpoint and server-state IndexedDB use a separate connection and close handler, so checkpoint cleanup cannot reset the main database.
- `resetDatabase()` / `closeDatabase()` discard the main singleton. Logout closes the open connection before deleting databases so the delete is not blocked by the same tab. Demo cleanup uses the same close-before-delete path.
- Sync wipe detection compares the population epoch with durable record counts (`_countStored`) when the in-memory view is empty. A false empty view does not trigger a full pull.

### Organization scope and sync readiness

The main database stores a durable `meta.orgSlug` stamp. Readiness is explicit instead of a boolean:

- First initialization with usable local data and no slug adopts the active slug without deleting data.
- A different stored slug clears every local collection and replication checkpoint/cache, then stamps the new slug.
- No active org clears leftover collections and removes the stamp.
- Database read failures surface as `db_unavailable`; they never clear data or masquerade as a missing slug.

Replication uses the same readiness states (`blocked`, `unauthenticated`, `unauthorized`, `org_missing`, `org_unbound`, `org_mismatch`, `db_unavailable`). When blocked, the manager performs no HTTP calls, logs the reason and org once per change, and recovers `db_unavailable` with capped exponential backoff. A connection-closed error during a cycle pauses sync and schedules recovery. Concurrent sync requests coalesce into one in-flight cycle plus one follow-up cycle.

### Song editor saves

The Studio song editor tracks an explicit save state: `saved`, `dirty`, `saving`, or `failed`. Saves persist through IndexedDB before the editor reports success, and `song_saved` analytics fire only after durable persistence. Edits made during an in-flight save are written before the save resolves as saved. Autosave, visibility/pagehide, and unmount flushes protect unsaved chord content; failed saves remain dirty with a retry action. Remote pulls skip the editor while local content is dirty or saving, and stale save completions do not clear newer edits. Navigating between songs flushes the previous song's pending dirty content.

### Local row flags

Typical fields on replicated docs:

- Domain payload (title, content, elements JSON, …)
- Service song elements may include `variantId` to select a ChordPro version; omitted values keep the song's default version.
- `updatedAt`, `id` — checkpoint / conflict identity
- Soft-delete: `isDeleted` / `purgeAt` (or server `_deleted` tombstone)
- Flutter: `dirty` marks rows waiting for push

## Replication resources

Each host passes an explicit collection configuration to the shared replication manager. Omitting the configuration preserves the complete workspace collection set for existing clients. Planning configures services, the full song catalog, and agenda events. Song sync is read-only in Planning, while folders and collections are excluded.

Collections not configured by a host are cleared from that app origin's local database after its organisation scope is verified, along with their local checkpoints. This removes stale local copies left by older configurations; it does not change server data. New apps should declare their required collections and dependency order in their host configuration.

## Replication protocol

Inspired by **RxDB HTTP replication**.

### Endpoints

- `POST /api/replication/:collection/pull`
- `POST /api/replication/:collection/push`
- `POST /api/replication/pull` — multi-collection pull

**Collections:** `songs` | `folders` | `collections` | `services` | `agendaEvents`

### Pull

1. Client sends checkpoint `{ updatedAt, id }` + `limit` (often 100)
2. Server returns documents changed after the checkpoint for the active org
3. Client upserts or applies tombstones; advances checkpoint
4. `syncCache` may skip DB work if the tenant has no new changes

### Push

1. Client sends `changeRows` with `assumedMasterState` (optimistic concurrency)
2. Requires **subscription** entitlement
3. Server applies or returns **conflicts** (client typically server-wins)
4. Flutter marks pushed rows clean; Studio clears pending diffs

### Triggers

| Studio                     | Flutter                       |
| -------------------------- | ----------------------------- |
| Auth → start replication   | First active org → `syncAll`  |
| ~15s interval              | App resume if last sync > 60s |
| `window` `online`          | Pull-to-refresh on lists      |
| Debounced local change bus | Settings → manual sync        |
| AI / MCP `studio_sync`     | Org switch → wipe + resync    |

### Order

Studio pulls/pushes with **services before agendaEvents** (FK / dependency).

## Soft delete and trash

1. User deletes → soft-delete (`isDeleted`, `purgeAt` ≈ 30 days) still visible in trash APIs
2. Deleting a service also soft-deletes its linked agenda events (`linkedServiceId`) in the same flow
3. Replication distributes the soft-delete / later `_deleted` tombstone
4. Cron `purge-trash` hard-deletes expired rows server-side
5. Clients also purge local rows past `purgeAt`

Restore: `POST /api/trash/{songs|folders|services}/:id/restore` (then sync).

## What is _not_ replicated

| Data                       | Why / how instead                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Service notes              | Privacy (private notes); REST `/api/services/:id/notes` + Firestore ping                                               |
| Song annotations           | Large canvas + live presence; REST + Firestore + local `.fcv`                                                          |
| Notifications              | Auth-hosted unified dispatcher (inbox + PushDevice/FCM + email) — see [notifications.md](../platform/notifications.md) |
| AI settings / memory       | Org-scoped REST                                                                                                        |
| Auth / membership / Stripe | Better Auth + Stripe plugins                                                                                           |

## Conflict model

- Identity: `(id, updatedAt)` optimistic lock
- On conflict, the server returns its master document. Studio keeps the local song and server snapshot available for an explicit editor choice; other clients retain their existing conflict behavior.
- Partial field diffs on Studio push reduce payload size

## Backup

`GET /api/backup` / `POST /api/backup/restore` on **auth.hosanna.live** export or restore folders, songs, services, collections, and agenda (format v2.2). It complements replication for migrations and disaster recovery; it is not a substitute for continuous sync.

## Annotations and notes (live path)

```
Client --PUT/GET--> API --persist--> Postgres
                      |--signal--> Firestore
Client <--snapshot-- Firestore
Client <--poll REST-- API (fallback)
```

Song annotations live in `services/{serviceId}/annotations/{songId}` in Firestore. Small canvases (up to roughly 700KB) inline `canvasDataBase64` in the document so clients can apply them from a snapshot. Larger payloads stay in Postgres (`ServiceSongAnnotation`) and Firestore stores metadata only, with clients loading bytes from the REST route. Team text notes stay in Postgres; only a small ping at `services/{serviceId}/realtime/notes` uses Firestore for presence.

Clients read annotation documents but do not write them. Better Auth, not Firebase Auth, is the identity layer, so Firestore rules allow open read with admin-only writes. This is the same pragmatic model as note pings and can be tightened with Firebase custom tokens later. Flutter keeps a local `.fcv` cache for offline annotations, loads Firestore first when `syncAnnotations` is enabled, and pushes through the API.
