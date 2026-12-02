# Testing coverage findings

Log of bugs surfaced while expanding package test coverage. Each entry records the failing situation, the fix, and the test that now guards it.

## 2026-12-01

### `@hosanna/chordpro`: DiffEditor referenced an undeclared accessibility label

- **Situation:** the component rendered `aria-label={labels.title}`, but `ChordProDiffLabels` has no `title` property. TypeScript source tests passed while declaration generation during the workspace build failed.
- **Fix:** use the supplied string title when available, otherwise compose the accessible name from the localized original and modified labels.
- **Guard:** `pnpm build` runs the `@hosanna/chordpro` declaration build and exposed the mismatch.

### `@hosanna/studio`: auth URL fallback threw outside the Vite runtime

- **Situation:** `getAuthAppUrl` dereferenced `import.meta.env` unconditionally. Node-based tests and non-Vite callers had no `env` object, so even the production fallback could not be resolved.
- **Fix:** optional-chain the Vite environment before reading `VITE_AUTH_URL`.
- **Guard:** `apps/studio/test/lib/authUrl.test.ts` exercises the production fallback, relative paths, query preservation, and hard navigation with the Vite env absent.

### `@hosanna/auth-app`: empty base64 data URIs bypassed image-size validation

- **Situation:** the data-URI parser required at least one character after the base64 comma. An empty image URI therefore fell through to raw-base64 parsing, where its header text decoded into non-empty bytes.
- **Fix:** allow an empty payload to match the data-URI format so the existing minimum-size validation rejects it.
- **Guard:** `apps/auth/test/storage-images.test.ts` verifies that empty data URIs and unsupported image MIME types are rejected.

### `@hosanna/api`: zero MCP timing limit returned every sample

- **Situation:** `recentToolTimings(0)` used `slice(-0)`, which is `slice(0)` and returned the full buffer. Negative and non-finite limits also had surprising slicing behavior.
- **Fix:** normalize the limit to a finite, non-negative integer and explicitly return an empty list for zero.
- **Guard:** `apps/api/test/mcp/lib/pureHelpers.edge.test.ts` covers zero, negative, non-finite, and oversized limits.

### `@hosanna/studio`: local agenda validation accepted impossible dates, times, and infinite durations

- **Situation:** `validateAgendaEventRules` checked date/time shapes only, so dates such as `2026-02-31` and times such as `24:00` passed. It also accepted `Infinity` as a duration because global `isNaN` only rejects `NaN`.
- **Fix:** round-trip the date through UTC to validate the calendar day, bound hours/minutes to 23:59, and require finite durations.
- **Guard:** `apps/studio/test/db/validation.test.ts` covers leap days, impossible dates, malformed and out-of-range times, and non-finite durations.

### `@hosanna/auth-app`: duplicate notification mentions repeated in outgoing text

- **Situation:** `serializeComposerMessage` deduplicated mention targets but concatenated every chip label into the submitted message. Repeated chips could therefore duplicate recipient names in the message body.
- **Fix:** serialize each target's label once while preserving first occurrence and text ordering.
- **Guard:** `apps/auth/test/send-notification-model.test.ts` covers duplicate team chips and repeated recipient IDs.

### `@hosanna/auth-app`: notification titles retained whitespace before the body

- **Situation:** the title was taken from the first line after trimming the whole message, leaving spaces immediately before the line break in the title.
- **Fix:** trim the first line separately before title truncation.
- **Guard:** `apps/auth/test/send-notification-model.test.ts` checks title cleanup and the 255-character boundary.

### `@hosanna/saas`: client navigation retained the previous route's SEO keywords

- **Situation:** `applyRouteMeta` updated keywords when a route supplied them, but left the home page's keywords in the document when navigating to a route without a keywords field.
- **Fix:** remove the keywords meta element when the active route has no keywords.
- **Guard:** `apps/saas/test/seo.test.ts` checks initial tag creation, subsequent tag updates, canonical reuse, and stale keyword removal.

### `@hosanna/metrics`: direct-test matching missed TypeScript-extension imports

- **Situation:** the source matcher resolved tests importing `./module.js` to `module.ts`, but did not strip an explicit `.ts`, `.tsx`, `.mts`, or `.cts` suffix. Packages using TypeScript extension imports therefore reported false gaps in direct-test scope even when tests imported the source directly.
- **Fix:** normalize JavaScript and TypeScript import suffixes before trying source candidates.
- **Guard:** `packages/metrics/test/source.test.ts` verifies that a `.ts` import matches its source file and records the importing test.

### `@hosanna/auth`: malformed accent hex produced invalid CSS colors

- **Situation:** accent parsing used `parseInt` without validating six-digit hex characters. Invalid values such as `#gggggg` produced `#NaN`-like token values instead of the documented fallback.
- **Fix:** validate the normalized six-digit color before parsing and use the fallback RGB tuple for invalid values.
- **Guard:** `packages/auth/test/accent-edge.test.ts` covers short, padded, uppercase, malformed, and valid accent values.

### `@hosanna/ui`: suite catalog memory cache evicted other URLs

- **Situation:** the cache tracked `refreshedThisLoad` and in-flight requests per URL, but kept only one in-memory entry. Loading a second catalog URL evicted the first URL's result, so returning to it fetched again despite the per-URL refresh guard.
- **Fix:** retain in-memory catalog entries in a map keyed by URL.
- **Guard:** `packages/ui/test/pure-helpers.edge.test.ts` switches between two URLs, verifies each cached response remains isolated, and checks explicit refresh behavior.

### `@hosanna/calendar`: month event placement sorted caller-owned arrays in place

- **Situation:** `calculateMonthEventPositions` called `.sort()` directly on both `multiDayEvents` and `singleDayEvents`. Rendering a month could therefore reorder arrays held by the caller, changing subsequent agenda/list ordering.
- **Fix:** sort shallow copies of both input arrays before assigning positions.
- **Guard:** `packages/calendar/test/helpers.edge.test.ts` asserts that both arrays preserve their original order while long events receive the expected rows.

### `@hosanna/i18n`: dictionary lookup traversed inherited object properties

- **Situation:** `lookup` used the `in` operator, so a dictionary created with a prototype could resolve inherited keys such as `inherited`, and paths could traverse built-in object properties instead of own translation entries.
- **Fix:** require each path segment to be an own property with `Object.hasOwn`.
- **Guard:** `packages/i18n/test/edge-cases.test.ts` verifies that inherited entries do not resolve, while own entries still do.

### `@hosanna/analytics`: `formatError` leaked non-string messages into captured properties

- **Situation:** for plain object errors, `formatError` set string fields conditionally and then called `Object.assign(properties, errorObj)`, which overwrote them with the raw values. `formatError({ message: 42 })` produced `properties.message === 42`, while the type promises a string, and non-string `name`/`digest` leaked too.
- **Fix:** copy unknown fields first, then apply `message`, `name`, and `digest` only when they are strings. Non-string known fields are dropped and `message` stays `"Unknown error"`.
- **Guard:** `packages/analytics/test/analytics.edge.test.ts` covers number, object, and array messages plus non-string name and digest values.

### `@hosanna/dashboard`: default widget config was shared between instances

- **Situation:** `buildDefaultLayout`, `mergeNewEligibleWidgets`, and `addWidget` copied `definition.config.defaults` with a shallow spread. Any nested default (for example `{ nested: { value: 1 } }`) was shared between every instance and with the widget definition itself, so editing one widget's config mutated the defaults used by later instances and later layout builds.
- **Fix:** clone defaults with `structuredClone` before attaching them to a new instance.
- **Guard:** `packages/dashboard/test/core.edge.test.ts` mutates a nested default from a built layout and asserts the next build still starts from the original value.

### `@hosanna/storage`: S3 `upload` and `head` sliced tenant prefixes off the wrong string

- **Situation:** `ObjectMetadata` is produced by slicing the tenant prefix from the fully qualified S3 key. `upload` passed the caller's relative key (`"upload.bin"`) and `head` passed the caller's relative key too, so `parse` sliced `tenant.length + 1` characters off the relative key. Results: `upload(...).key` became `"bin"`, and `head(...).key` became `"ne.txt"` for tenant `tenant` and key `songs/one.txt`. `copy` inherits the bad source metadata. `list` and `completeMultipartUpload` had the same off-by-prefix risk in the fallback path.
- **Fix:** pass `keyOf(key)` (the tenant-qualified key) into `parse` from `upload`, `head`, and the `completeMultipartUpload` fallback. `list` already used the fully qualified `item.Key`.
- **Guard:** `packages/storage/test/s3.edge.test.ts` runs the adapter against a local HTTP S3 stand-in and asserts uploaded/head keys, metadata, streams, listing, and signing.

### `@hosanna/storage`: memory `downloadNode` streamed individual byte numbers

- **Situation:** `Readable.from(get(key).bytes)` treats the `Uint8Array` as an iterable of numbers, so `downloadNode` emitted one numeric chunk per byte instead of byte buffers. Consumers reading chunks as binary data received zeros and wrong lengths.
- **Fix:** wrap the bytes in a single-element array and convert to `Buffer` before constructing the stream.
- **Guard:** `packages/storage/test/memory.edge.test.ts` reads the Node stream and compares the concatenated bytes with the upload.

### `@hosanna/storage`: memory `head` and `upload` returned live metadata references

- **Situation:** `upload` returned the same metadata object stored in the map, and `head` returned the internal entry. Mutating `stored.metadata` or `head().metadata` changed what later reads saw, unlike `list`, which already copied metadata.
- **Fix:** store and return cloned metadata from both paths.
- **Guard:** `packages/storage/test/memory.edge.test.ts` mutates upload and head results and asserts later reads are unchanged.

### `@hosanna/cache`: explicit `redisUrl: null` fell back to `REDIS_URL`

- **Situation:** `createCache` and `createSecondaryStorage` resolved the Redis URL with `opts.redisUrl ?? process.env.REDIS_URL`. Because `??` treats `null` as missing, passing `redisUrl: null` to deliberately force the in-memory backend still connected to Redis whenever `REDIS_URL` was set in the environment. Tests using `createSecondaryStorage({ redisUrl: null })` started a real connection and left the process hanging.
- **Fix:** check `!== undefined` instead of `??`, so an explicit `null` overrides the environment while an omitted option still falls back to it.
- **Guard:** `packages/cache/test/cache.edge.test.ts` covers explicit null with `REDIS_URL` set, empty-string URLs, and lazy Redis failures without a URL.

### `@hosanna/types`: whitespace-only export source identifiers passed validation

- **Situation:** `parseHosannaExport` rejected whitespace-only folder names, collection names, and song titles because those fields use `z.string().trim().min(1)`. `source.app` and `source.orgId` used plain `z.string().min(1)`, so `{ source: { app: "  " } }` and `{ source: { orgId: " " } }` were accepted and preserved verbatim. Export metadata could therefore carry blank provenance.
- **Fix:** trim both source fields before the non-empty check. Padded values are normalized (`" org_1 "` becomes `"org_1"`) and whitespace-only values are rejected with `invalid_schema`.
- **Guard:** `packages/types/test/hosannaExport.edge.test.ts` covers blank, padded, and tab-only source identifiers.

### `@hosanna/db`: `Collection` was missing the soft-delete purge index

- **Situation:** every soft-deletable model (`Folder`, `Collection`, `Song`, `Service`, `AgendaEvent`) stores `_deleted` and `purge_at`, but `Collection` had no composite index. Purge queries filtering on both columns could scan the whole table.
- **Fix:** add `@@index([deleted, purgeAt])` and a PostgreSQL migration creating `collections__deleted_purge_at_idx`.
- **Guard:** `packages/db/test/schema-contract.test.ts` asserts every soft-deletable model has the index and checks that the migration creates it without destructive SQL.
