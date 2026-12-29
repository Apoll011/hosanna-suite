# CCLI reporting

Hosanna can capture reportable song usage and prepare a monthly CSV for a church to review before submitting through CCLI's official reporting channel. Hosanna does **not** submit reports to CCLI.

## What this solves

A service setlist is a plan, not proof of use. The reporting model therefore separates:

- **Planned services**: published services are listed for review but never counted automatically.
- **Confirmed usage**: explicit records created when an administrator confirms that a service's songs were used.
- **Manual usage**: explicit records for activity a setlist cannot prove, such as rehearsal copies, Streaming Plus details, or music reproduction.

Only confirmed records are counted. Draft, archived, and soft-deleted services are surfaced as warnings and excluded.

## Data model

| Model                           | Purpose                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------- |
| `OrganizationReportingSettings` | Territory, IANA timezone, enabled licence categories, optional CCLI reference |
| `SongUsageRecord`               | One reportable use of one song under one category, with snapshotted metadata  |
| `CcliReportBatch`               | Immutable export snapshot with a content hash and `exported` status           |

`Song.ccliSongNumber` is the canonical CCLI identifier and is distinct from `Song.song_number` (the Hosanna/hymnal number). When the canonical field is empty, the reporter falls back to ChordPro `{ccli: ...}` metadata. The migration backfills existing metadata into the new column.

Each `SongUsageRecord` snapshots title, authors, and CCLI number at capture time, so later library edits do not rewrite historical exports. A unique `idempotencyKey` (`service:<serviceId>:<elementId>:<category>`) prevents double-counting when a service is confirmed repeatedly.

## Usage categories

`church_copyright`, `streaming`, `streaming_plus`, `rehearsal`, `music_reproduction`.

Auto-confirmation from a published setlist is limited to `church_copyright` and `streaming`. CCLI's auto-reporting covers Church Copyright and Streaming setlists; Streaming Plus, Rehearsal, and Music Reproduction require detail that a plan cannot supply, so they are manual-only.

## Flow

1. An administrator opens **Account → Organization → CCLI reports**.
2. Reporting settings seed from the organization timezone/locale, then can be overridden per organization.
3. The page reviews a month or custom range: confirmed rows, totals, planned services, and warnings.
4. Published services can be confirmed, producing one record per song element per category. Repeated songs in one service produce multiple records.
5. Manual usage can be added for activity outside a service plan.
6. Export returns a CSV preparation aid and stores an immutable `CcliReportBatch` with a SHA-256 content hash.
7. Exporting never marks usage as submitted. Batch status remains `exported`.

## Counting rules

- One record per song element per category. A song used twice in one service counts twice.
- Totals are by category, then by song identity (`songId` when present, otherwise normalized title + author).
- Periods are calendar dates compared at UTC midnight; the organization timezone controls month boundaries.
- Query bounds are inclusive `from`, exclusive `to + 1 day`.
- Missing, partial, and conflicting CCLI numbers become warnings and remain visible in the export.

## API

All routes live under `/reporting` and require `reporting.access`; writes require `reporting.manage`; export requires `reporting.export`.

| Route                                    | Purpose                           |
| ---------------------------------------- | --------------------------------- |
| `GET /reporting/settings`                | Read reporting settings           |
| `PUT /reporting/settings`                | Update reporting settings         |
| `GET /reporting/report`                  | Review grouped usage and warnings |
| `GET /reporting/usage`                   | List usage records                |
| `POST /reporting/usage`                  | Add manual usage                  |
| `PUT /reporting/usage/:id`               | Correct manual usage              |
| `DELETE /reporting/usage/:id`            | Delete manual usage               |
| `POST /reporting/services/:id/confirm`   | Confirm a published service       |
| `DELETE /reporting/services/:id/confirm` | Remove a service's confirmation   |
| `GET /reporting/exports`                 | List export batches               |
| `POST /reporting/exports`                | Prepare and download a CSV export |

## Deliberate limits

- No CCLI API submission. CCLI has no documented public self-service developer API for this flow; direct auto-reporting stays gated on partner confirmation.
- SongSelect lyric/chord import is not part of reporting and does not imply submission.
- CSV is the MVP format. XLSX or PDF templates can be added later without changing the usage ledger.
- Territories are not hard-coded. Defaults are `PT` / `Europe/Lisbon`, but every organization can change them.

## Tests

`apps/api/test/services/ccliReporting.test.ts` covers period boundaries and timezones, month lengths, repeated songs, multiple services, draft/archived/deleted exclusion, missing and conflicting CCLI numbers, stable hashes, and CSV output.

`apps/api/test/services/reporting.service.test.ts` covers idempotent confirmation, stale record cleanup after edits, draft/manual-only rejection, snapshotted CCLI metadata, and immutable confirmed usage.
