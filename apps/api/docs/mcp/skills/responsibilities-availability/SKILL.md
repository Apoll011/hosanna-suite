---
name: responsibilities-availability
description: Configure responsibility definitions, assignment rules, auto-assignment, and member availability blockouts safely.
---

# Responsibilities and availability

## Goal

Fill church service teams predictably, respect people's unavailable dates, and never overwrite manual assignment decisions without permission.

## Read first

- `hosanna://domain/responsibilities`
- `hosanna://domain/availability`
- `hosanna://skills/hosanna-safe-data`

## Discovery

1. `hosanna_permissions` and `hosanna_capabilities`.
2. `responsibilities_list` (definitions, pools, strategies, rules).
3. `teams_list` and `members_list` for ids. `me` for your own member id.
4. `availability_check` for the event date before proposing people.

## Create or configure a responsibility

Required input: `label`. Useful fields: `icon`, `color`, `description`, `instructions`, `teamIds`, `memberIds`, `strategy`, `strategyConfig`, `assignmentRules`.

Guidance:

- Keep the pool explicit. Prefer `memberIds` for small teams and `teamIds` for rotating groups.
- `manual` means people are chosen per event.
- `rotate` balances by history and supports `count` plus `avoidTogether`.
- `fixed` requires `strategyConfig.memberId`.
- `periodRotate` requires `anchorDate`, `period`, `interval`, and optionally `sequence`.
- Put specific rules first. A rule may narrow the pool and override the strategy for matching weekday, event type, or date range.

Always read back with `responsibilities_get` after creating or updating.

## Assign an event

1. `agenda_get` to confirm the event date, time, and current assignments.
2. `agenda_assignment_suggest` for one responsibility, or `agenda_auto_assign` with `dryRun: true` for all rule-driven slots.
3. Present the proposed names, rule ids, reasons, time conflicts, and availability blocks.
4. Wait for explicit approval.
5. Apply with `agenda_assignment_apply` or `agenda_auto_assign` with `dryRun: false`.
6. Re-read the event and report what changed.

Rules:

- Never overwrite manual assignees unless the user explicitly approves `replaceManual` / `overwriteManual`.
- Never invent member ids.
- Name-only guests: pass `externalNames` to `agenda_assignment_apply` when someone has no org account.
- Omit `memberIds` / `externalNames` to apply the computed suggestion; `useSuggestion: true` ignores explicit assignees and uses the suggestion.
- A no-suggestion result is normal (pool empty, everyone blocked, fixed person unavailable). Explain why; do not force a random person.
- If someone is blocked, offer an alternative or ask before overriding.

## Availability

- Omit `memberId` in `availability_create` to block yourself.
- `availability_update` and `availability_delete` identify the blockout; manage another member's row only with `availability.manage`.
- One-off ranges: `startDate` through inclusive `endDate`.
- Weekly: `recurrence: "weekly"`, `recurrenceConfig.weekdays` (0 = Sunday), optional `until`.
- Monthly nth weekday: `recurrence: "monthlyNthWeekday"`, `nth` (1 to 5 or -1), `weekday`.
- Confirm the dates back to the user, including the inclusive end.

## Hard rules

- Preview before writing when people are involved.
- Respect `updatedAt` on updates.
- Do not delete or archive a responsibility to remove one event assignment; use `agenda_assignment_remove`.
- Do not change another member's blockout without `availability.manage`.
