# Personal calendar

Signed-in members see their own Hosanna schedule at `/account/calendar` in the
Auth app. This is a personal, read-only view, not an organization planning
surface: it never lists events the member is not assigned to, and it never
exposes another member's responsibilities.

## Data sources

- `GET /agenda-events/mine` returns the events where the authenticated member
  appears in `responsibilities[].assignees[]`. The server also strips co-assignees
  from shared responsibilities before responding.
- `GET /responsibilities` supplies definition labels for the detail view. If the
  request fails, the calendar still works and falls back to a generic role label.
- Organization settings (`locale`, `timezone`, `weekStartsOn`) come from the
  active organization metadata through `readOrgGeneral`.

The Auth page does not read or write Planning's local RxDB stores. It requests the
current visible month range on every navigation and refresh, so date, detail,
assignment, and cancellation changes appear the next time the range is loaded.

## Rendering

- `@hosanna/calendar` is embedded with `views={["month", "week", "agenda"]}`,
  `eventSelectionView={null}`, and `users={[]}`. The member cannot filter by user
  because the payload already contains only their assignments.
- `canCreate`, `canUpdate`, and `canDelete` are all `false`. Calendar chips cannot
  be dragged, time blocks are not drop targets, and no create dialog or edit
  affordances render.
- Selecting an event opens an Auth-owned detail modal with title, type, date,
  time, location, description, and the member's scoped responsibilities.
- Event dates and times are treated as organization wall-clock values. The page
  builds `Date` objects from the `yyyy-mm-dd` and `HH:mm` fields directly instead
  of parsing timestamps, so a browser in another timezone does not shift them.

## Calendar subscriptions

Members can subscribe to the same scoped schedule from Google Calendar, Apple
Calendar, Outlook, or any client that supports iCalendar (RFC 5545) feeds. The
feed is dynamic: every request reads the latest assignments from the database,
so there is no snapshot or generated file to invalidate.

### URL and token

- Each user has one row in `calendar_subscriptions` with a unique `userId`,
  a `tokenHash`, and a `tokenVersion`.
- The plaintext token is never stored. It is an HMAC-SHA-256 of
  `hosanna.calendar.v1:<subscriptionId>:<userId>:<tokenVersion>`, keyed by
  `CALENDAR_TOKEN_SECRET` (falls back to `BETTER_AUTH_SECRET`).
- The database stores only the SHA-256 hash, which is the lookup key. A valid
  URL can therefore be re-derived for the owner while the table holds no
  plaintext credential.
- `POST /calendar/subscription` creates the row on first use. Repeated calls
  return the same URL. `POST /calendar/subscription/rotate` increments
  `tokenVersion`, so the previous URL stops resolving immediately.
  `DELETE /calendar/subscription` deletes the row and revokes the URL.
- Rotating the signing secret also reissues URLs lazily: a stored hash that no
  longer matches the derived token is replaced on the next management read.

The public URL is:

```text
GET /calendar/subscriptions/{token}.ics
```

The route is mounted before the authenticated API router and does not use
cookies or headers for authorization. The token is the bearer credential and is
never accepted from a query parameter.

### Feed contents

- The subscription owner's live memberships are loaded, then filtered with the
  shared `agenda.access` permission. `org.member-viewer` has no agenda access and
  contributes no events.
- Events are selected for every allowed organization in one query. The feed
  covers the last 365 days and all future events, capped at 5,000 rows.
- Responsibility scoping reuses `scopeResponsibilitiesForMember`, so the feed
  contains only events where the member is assigned and never exposes
  co-assignees.
- Dates and times are wall-clock values from the organization metadata
  (`settings.general.timezone`). Luxon converts them to UTC with IANA timezone
  rules, so daylight-saving transitions stay correct. The feed emits UTC
  timestamps rather than a multi-organization `VTIMEZONE` block.
- The event UID is `<agendaEventId>@calendar.hosanna.live`. It stays stable
  across updates and timezone changes.
- `SEQUENCE` derives from `updatedAt`, and `LAST-MODIFIED`/`DTSTAMP` are set on
  every event. iCal clients can therefore detect changes.
- Deleted events are emitted as `STATUS:CANCELLED` tombstones for 30 days when
  the member is still in the event's responsibilities. Removed assignments and
  lost organization access simply disappear from the feed.
- `SUMMARY`, `DESCRIPTION`, and `LOCATION` are set. Events are left with the
  default public class so calendar clients show the title and details instead of
  rendering the feed as private busy blocks.
- `DESCRIPTION` contains the organization name and event type on the first line,
  then the member's responsibility labels, then the event notes.
- `CATEGORIES` carries the event type and the member's responsibility labels for
  clients that group events by category.
- `ical-generator` handles escaping, CRLF output, and line folding.

### Responses

- `200` returns `text/calendar; charset=utf-8` with an inline filename.
- The response uses `Cache-Control: private, no-cache, max-age=0,
  must-revalidate`, `Pragma: no-cache`, and `X-Robots-Tag: noindex`, so shared
  caches and search engines do not retain a personal feed.
- `ETag` is the SHA-256 of the generated body. `If-None-Match` returns `304`
  without a body. `Last-Modified` is the newest event update, or the
  subscription timestamp when the feed has no events.
- Unknown, malformed, and revoked tokens return `404`, never `200` with an empty
  or partial feed. Invalid token shapes are rejected as `400` before any
  database lookup.
- The public feed is rate limited by caller IP.

### UI

The third tab of `/account/calendar` ("Subscribe") manages the link: generate,
reveal, copy, rotate with confirmation, and disable with confirmation. The URL is
masked by default so the token is not exposed on screen. The tab also explains
the difference between subscribing and importing, and gives provider-specific
steps for Google Calendar, Apple Calendar, and Outlook.

## Availability

Member blockouts remain separate from the schedule. The old Availability tab on
`/account` now lives as the second tab of `/account/calendar`, including conflict
preferences and blockout management. See [availability.md](./availability.md).
