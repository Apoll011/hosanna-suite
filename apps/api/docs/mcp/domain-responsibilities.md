# Domain: responsibilities and event assignments

Responsibilities are organization-defined slots ("Worship Leader", "Sound", "Projection"). Each definition owns an eligible pool, a default assignment strategy, optional per-event rules, and instructions. Agenda events store the actual assignments in `responsibilities` as an array keyed by `definitionId`.

## Tool map

| Job                         | Tools                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Inspect definitions         | `responsibilities_list`, `responsibilities_get`, `teams_list`, `members_list`                                        |
| Configure definitions       | `responsibilities_create`, `responsibilities_update`, `responsibilities_archive`, `responsibilities_reorder`         |
| Suggest or fill an event    | `agenda_assignment_suggest`, `agenda_assignment_apply`, `agenda_auto_assign`                                         |
| Change individual assignees | `agenda_assignment_add`, `agenda_assignment_remove_assignee`, `agenda_assignment_update`, `agenda_assignment_remove` |
| Inspect conflicts/history   | `agenda_conflicts`, `agenda_history`                                                                                 |
| Notify / check delivery     | `notifications_send`, `notifications_status`, `notifications_retry`, `notifications_list`                            |

Read `hosanna://skills/responsibilities-availability` for the workflow.

## Definition fields

| Field                         | Notes                                                    |
| ----------------------------- | -------------------------------------------------------- |
| `label`                       | Unique among active definitions                          |
| `icon`, `color`               | UI keys; defaults `mic` / `amber`                        |
| `description`, `instructions` | Instructions are shown to assigned people                |
| `teamIds`, `memberIds`        | Eligible pool. Teams come from `teams_list`              |
| `strategy`                    | `manual`, `all`, `rotate`, `fixed`, `periodRotate`       |
| `strategyConfig`              | Strategy-specific settings                               |
| `assignmentRules`             | `{ version: 1, rules: [...] }`, first matching rule wins |
| `incompatibleDefinitionIds`   | Definitions that must never share a person in one event  |

## Strategies

| Strategy       | Behavior                                               | `strategyConfig`                                                                     |
| -------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `manual`       | No automatic suggestion                                | `{}`                                                                                 |
| `all`          | Everyone in the pool who is available                  | `{ avoidTogether }`                                                                  |
| `rotate`       | Least-recently-assigned first, then fewest assignments | `{ count, avoidTogether }`                                                           |
| `fixed`        | One specific member                                    | `{ memberId }`                                                                       |
| `periodRotate` | Member sequence by calendar period                     | `{ anchorDate, period: week \| month \| days, interval, sequence, skipUnavailable }` |

`avoidTogether` is `[memberId, memberId][]`. Blocked members are skipped by every automatic strategy. If the chosen person is blocked, the suggestion returns no one (`*_unavailable` reason). When every candidate is removed by a conflicting responsibility instead, the reason is `all_excluded`, `fixed_member_excluded`, or `period_member_excluded`, so dry runs distinguish exclusions from real unavailability. Set `skipUnavailable: true` on `periodRotate` to move to the next free person in the sequence instead, reported as `period_rotate_skipped`.

`incompatibleDefinitionIds` is the cross-responsibility counterpart. The API keeps both definitions' lists symmetric, and automatic suggestions skip anyone already assigned to an incompatible responsibility on the same event. Reassigning them is still allowed and reports a conflict with `reason: "exclusive"`. Two overlapping events always report a conflict with `reason: "overlap"`.

## Assignment rules

```json
{
  "version": 1,
  "rules": [
    {
      "id": "sunday-rotation",
      "name": "Sunday mornings",
      "conditionType": "weekday",
      "conditions": { "weekdays": [0], "startsOn": "2026-01-01", "endsOn": "2026-12-31" },
      "pool": { "teamIds": [], "memberIds": ["<member-id>"] },
      "strategy": "periodRotate",
      "strategyConfig": {
        "anchorDate": "2026-01-04",
        "period": "week",
        "interval": 1,
        "sequence": ["<member-id-a>", "<member-id-b>"]
      }
    }
  ]
}
```

- `conditionType`: `weekday`, `eventType`, or `dateRange`.
- `conditions.weekdays`: `0` = Sunday through `6` = Saturday.
- `conditions.eventTypes`: case-insensitive match against the event `type`.
- `conditions.startsOn` / `endsOn`: inclusive `YYYY-MM-DD` bounds.
- A rule may narrow the pool. Its members must also be in the definition pool.
- The first rule that matches is used. Put specific rules before broad ones.

## Event assignment shape

```json
{
  "id": "<assignment-id>",
  "definitionId": "<responsibility-id>",
  "ruleId": "<matched-rule-id>",
  "assignees": [{ "type": "member", "memberId": "<member-id>", "notified": false }],
  "source": "auto:rotate",
  "status": "pending"
}
```

Sources are `manual` or `auto:<strategy>`. Status is `pending`, `accepted`, or `declined`. External people use `{ "type": "external", "name": "..." }`.

## Identifiers and duplicate names

- Event ids come from `agenda_list` exactly as returned (often `evt-<uuid>`). All agenda tools accept that exact id. Member ids come from `members_list`, `members_get`, or `me`; they are Better Auth organization member ids and are not always UUIDs. Never substitute a user id, email, or display name for `memberId`.
- Duplicate display names are possible (for example two members named "Tiago Inês"). `members_list` returns `duplicateNames` groups and flags `duplicateDisplayName`; suggestions include `duplicateNames`; `members_get` / `members_resolve` return ambiguous candidates. Always choose by `memberId`, never merge or delete accounts.

## Suggestions and eligibility

`agenda_assignment_suggest` is read-only (`readOnly: true`, `saved: false`) and considers directory membership, teams, eligible pool, assignment rules, availability (`available` / `unavailable` / `unknown`), existing assignments, history/fairness, incompatible responsibilities, and time/event conflicts. Each candidate includes `memberId`, display name, `eligible`, `eligibilityReason`, availability, conflicts, history count/last date, `selected`, `rank`, and `confidence`; the response returns `ranking`, overall `confidence`, `incompatibleMemberIds`, `unavailableMemberIds`, `blockedMemberIds`, `duplicateNames`, and `conflicts`.

Missing availability is `unknown`, never treated as available. `conflictBehavior: "warn"` surfaces warnings; `"block"` excludes/requires an explicit override.

## Manual, auto, and granular operations

- `agenda_assignment_apply` with `memberIds` and/or `externalNames` creates a manual assignment (`source: "manual"`). External/name-only assignees are supported and need no member account.
- `agenda_assignment_add` adds assignees to an existing responsibility without replacing others; `agenda_assignment_remove_assignee` removes one member or external name; `agenda_assignment_update` changes status/source/assignees as requested; `agenda_assignment_remove` removes the whole responsibility assignment from the event.
- Incompatible definitions are rejected consistently across suggest/apply/add/auto/update unless `overrideIncompatible: true`. Unavailable members with `conflictBehavior: "block"` require `overrideAvailability: true`. Duplicate assignees return `DUPLICATE_ASSIGNMENT`.
- Manual assignments are never overwritten by suggestion or auto-assign unless `replaceManual` / `overwriteManual` is explicitly true. `agenda_auto_assign` defaults to `dryRun: true`, filters by `definitionIds`, preserves manual assignees, skips conflicted candidates, verifies the saved event, and reports `assigned` / `unchanged` / `skipped_*` / `rejected_*` / `no_suggestion` results with reasons.
- All writes use `expectedUpdatedAt` / `updatedAt` optimistic checks where supplied; stale writes return `CONCURRENT_MODIFICATION` with `current`. Assignments report `saved: true` only after reload verification.
- Notifications are optional (`notify: true`) and use the platform pipeline. `saved` and notification delivery status are reported separately; `notified: true` is set only for confirmed deliveries. Use `notifications_status` / `notifications_retry` for status and retries.

## Workflow

1. `responsibilities_list`, `teams_list`, `members_list`, and `org_get` / `org_diagnostics`.
2. Create or update the definition with the pool, strategy, and rules.
3. `agenda_get` for event date/time/current assignments; `availability_check` with the event id and member ids; `agenda_conflicts` for overlaps/incompatibilities.
4. `agenda_assignment_suggest` for one slot, or `agenda_auto_assign` with `dryRun: true` for the whole event.
5. Show suggestions, eligibility reasons, conflicts, and availability to the user.
6. After approval, call `agenda_assignment_apply`, granular add/remove/update tools, or `agenda_auto_assign` with `dryRun: false`.
7. Re-read `agenda_get` and report saved state. Notify and verify delivery only if requested.

## Concurrency and safety

- `responsibilities_update` needs the current `updatedAt`.
- Archiving keeps existing event assignments; it only removes the definition from future suggestions.
- Never invent member ids. Use `members_list` / `me`.
- Always preview auto assignment before writing when people are involved.
