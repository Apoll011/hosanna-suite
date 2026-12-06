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

## Availability

Member blockouts remain separate from the schedule. The old Availability tab on
`/account` now lives as the second tab of `/account/calendar`, including conflict
preferences and blockout management. See [availability.md](./availability.md).
