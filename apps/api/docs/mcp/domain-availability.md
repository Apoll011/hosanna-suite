# Domain: availability and member blockouts

Availability blockouts mark a member as unavailable for calendar days. Planning uses them to avoid suggesting or assigning people who are away. Dates are local calendar days (`YYYY-MM-DD`) in the organization timezone (from `org_get`), matching agenda events; they are never timezone-shifted.

`availability_check` returns one of three statuses per member:

- `unavailable`: a matching blockout covers the checked date/range.
- `available`: availability blockout data exists for that member, and no blockout matches.
- `unknown`: no blockout or settings data exists for the member. Missing availability is never treated as available.

Each result includes `available` (`null` for unknown), `unavailable`, `availabilityKnown`, `matchedBlockoutCount`, and optional settings. The response also returns `timezone`, `timePrecision: "date-only"`, `timeSpecificSupported: false`, and `availableMemberIds` / `unavailableMemberIds` / `unknownMemberIds`. Time-of-day conflicts are not evaluated by availability; check `agenda_conflicts` for event time overlaps. `eventId` accepts the exact id from `agenda_list`; multi-member checks accept up to 200 `memberIds`, all validated against the active organization (`MEMBER_NOT_IN_ORGANISATION` for unknown/foreign ids).

## Tool map

| Job                    | Tools                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| List dates             | `availability_list`                                                                                                                               |
| Block yourself         | `availability_create` with no `memberId`                                                                                                          |
| Manage another member  | `availability_create` with `memberId`, or `availability_update` / `availability_delete` on their blockout id, when you have `availability.manage` |
| Check before assigning | `availability_check`                                                                                                                              |
| Preferences            | `availability_settings_get`, `availability_settings_update`                                                                                       |

Read `hosanna://skills/responsibilities-availability` for the workflow.

## Blockout shape

```json
{
  "id": "<blockout-id>",
  "memberId": "<member-id>",
  "startDate": "2026-08-01",
  "endDate": "2026-08-15",
  "recurrence": "none",
  "recurrenceConfig": {},
  "reason": "Vacation"
}
```

- `endDate` is inclusive for one-off ranges.
- Recurring rows ignore `endDate`; use `recurrenceConfig.until` as the last occurrence.
- `updatedAt` is required by `availability_update`.

## Recurrence

| `recurrence`        | Config                                                                |
| ------------------- | --------------------------------------------------------------------- |
| `none`              | `{}`                                                                  |
| `weekly`            | `{ "weekdays": [0, 6], "until": "2026-12-31" }` (0 = Sunday)          |
| `monthlyNthWeekday` | `{ "nth": 2, "weekday": 3, "until": "2026-12-31" }`; `nth: -1` = last |

## Settings

```json
{ "conflictBehavior": "warn", "conflictNotifications": true }
```

- `conflictBehavior`: `warn` or `block`.
- `conflictNotifications`: send scheduling warnings for conflicts.

## Permissions

- Every member can manage their own blockouts (`availability.self`).
- Viewing other members needs `availability.view`.
- Creating, updating, or deleting another member's blockouts needs `availability.manage`.

## Workflow

1. `me` to know your `memberId`; omit `memberId` for "block me out".
2. `availability_create` for your own dates, or pass `memberId` when managing someone else.
3. Before `agenda_assignment_apply` / `agenda_auto_assign`, call `availability_check` with the event id.
4. Report blocked members and ask before overriding.

Automatic responsibility strategies skip blocked members. Manual assignment is allowed but should surface the blockout to the user.

## Examples

Block myself for a vacation:

```json
{
  "startDate": "2026-08-01",
  "endDate": "2026-08-15",
  "reason": "Vacation"
}
```

Block every Sunday and Saturday for the rest of the year:

```json
{
  "startDate": "2026-08-01",
  "endDate": "2026-08-01",
  "recurrence": "weekly",
  "recurrenceConfig": { "weekdays": [0, 6], "until": "2026-12-31" },
  "reason": "Weekend rest"
}
```
