# Domain: responsibilities and event assignments

Responsibilities are organization-defined slots ("Worship Leader", "Sound", "Projection"). Each definition owns an eligible pool, a default assignment strategy, optional per-event rules, and instructions. Agenda events store the actual assignments in `responsibilities` as an array keyed by `definitionId`.

## Tool map

| Job                      | Tools                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Inspect definitions      | `responsibilities_list`, `responsibilities_get`, `teams_list`, `members_list`                                |
| Configure definitions    | `responsibilities_create`, `responsibilities_update`, `responsibilities_archive`, `responsibilities_reorder` |
| Suggest or fill an event | `agenda_assignment_suggest`, `agenda_assignment_apply`, `agenda_auto_assign`, `agenda_assignment_remove`     |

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

## Workflow

1. `responsibilities_list` and `teams_list` / `members_list`.
2. Create or update the definition with the pool, strategy, and rules.
3. `agenda_assignment_suggest` for one slot, or `agenda_auto_assign` with `dryRun: true` for the whole event.
4. Show the suggestions and conflicts to the user.
5. After approval, call `agenda_assignment_apply` or `agenda_auto_assign` with `dryRun: false`.
6. Availability conflicts come from `availability_check`; time overlaps are returned as `conflicts`.

Automatic fills never overwrite manual assignees unless `replaceManual` / `overwriteManual` is true. Passing `memberIds` or `externalNames` to `agenda_assignment_apply` creates a manual assignment; `useSuggestion: true` ignores them and applies the computed suggestion.

## Concurrency and safety

- `responsibilities_update` needs the current `updatedAt`.
- Archiving keeps existing event assignments; it only removes the definition from future suggestions.
- Never invent member ids. Use `members_list` / `me`.
- Always preview auto assignment before writing when people are involved.
