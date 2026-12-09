# Member availability

Members can mark days they cannot serve. Planning surfaces those days when a
planner assigns responsibilities, and members manage their own entries from the
Availability tab of the Auth [personal calendar](./personal-calendar.md).

## Model

`AvailabilityBlockout` is org-scoped and stored in Postgres. Dates are local
calendar keys (`yyyy-mm-dd`), never timestamps, so they match `AgendaEvent.date`
across time zones.

- `recurrence: "none"` uses an inclusive `startDate` to `endDate` range.
- `recurrence: "weekly"` uses `recurrenceConfig.weekdays` (0 = Sunday).
- `recurrence: "monthlyNthWeekday"` uses `recurrenceConfig.nth` and `weekday`;
  `nth: -1` means the last weekday of the month.
- `recurrenceConfig.until` optionally ends a recurring series.
- `reason` is an optional short note.

`AvailabilitySettings` is keyed by `[orgId, memberId]` and stores the member's
`conflictBehavior` (`warn` default, or `block`) and `conflictNotifications`
toggle.

Recurrence math is duplicated intentionally: `apps/api/src/lib/availability.ts`
resolves conflicts on the server, and `@hosanna/workspace-data/availability`
does the same offline for the Planning calendar.

## Permissions

- Every organization role has `availability.self`.
- `availability.view` lets planners read other members' blockouts.
- `availability.manage` lets planners and admins create, update, and delete on
  behalf of a member.

## API

- `GET /availability` lists blockouts for the caller or, with permission, a
  `memberId`. `from`/`to` filter the listing.
- `POST /availability`, `PUT /availability/{id}`, `DELETE /availability/{id}`
  manage blockouts. Writes accept `memberId` for manager edits.
- `GET|PUT /availability/settings` read and write conflict preferences.

The OpenAPI contract is generated from `apps/api/src/openapi/domains/availability.ts`.

## Planning and replication

Blockouts replicate read-only to Studio and Planning through the existing
`replication` pipeline (`availabilityBlockouts` collection, push disabled).
The Planning availability page reads them from RxDB, so the month calendar keeps
working offline. Planner edits made online are overlaid locally until the next
replication pull.

`useAgenda` exposes `getUnavailableMemberIds(date)`. Responsibility pickers and
drawers use it to warn before assigning a blocked member. When the member's
`conflictBehavior` is `block`, `useAgenda` rejects newly added assignments on a
blocked day in `setResponsibilities`, `addResponsibility`, and
`updateResponsibilityAssignees`. Existing assignments keep working, so notifying
or re-saving an unchanged assignment is never rejected.

## Notifications

When a planner notifies assignees and a member is blocked on the event date,
Planning sends an `assignment_conflict` notification. The member's
`conflictNotifications` setting is checked first, so a member can opt out.
Delivery uses the unified inbox/push dispatcher, so user-level notification
preferences and quiet hours still apply.
