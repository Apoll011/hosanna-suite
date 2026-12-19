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
- `hosanna://domain/notifications`
- `hosanna://skills/hosanna-safe-data`

## Discovery

1. `hosanna_permissions` and `hosanna_capabilities`. `org_roles` explains role permissions; `org_diagnostics` shows duplicate names and availability gaps.
2. `responsibilities_list` (definitions, pools, strategies, rules).
3. `teams_list`, `members_list`, `members_get`, `members_resolve` for ids. `me` for your own member id.
4. Event ids come from `agenda_list` exactly as returned (often `evt-<uuid>`). Member ids come from `members_list` / `me` (Better Auth ids, not always UUIDs). Never guess IDs or use a user id or name as `memberId`.
5. Duplicate display names: choose by `memberId`. If two people share a name, show their distinct member ids; never merge or delete accounts.
6. `availability_check` with the event id and member ids before proposing people. `unknown` does not mean available; report it as unknown.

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
2. `availability_check` for the event and candidate member ids, and `agenda_conflicts` for overlapping events or incompatible responsibilities.
3. `agenda_assignment_suggest` for one responsibility, or `agenda_auto_assign` with `dryRun: true` for all rule-driven slots. Suggestions are read-only (`saved: false`) and explain candidate eligibility, ranking, confidence, availability, history, and conflicts.
4. Present the proposed names (with member ids when duplicate names exist), rule ids, reasons, conflicts, and availability.
5. Wait for explicit approval.
6. Apply with `agenda_assignment_apply`, granular `agenda_assignment_add` / `agenda_assignment_remove_assignee` / `agenda_assignment_update` / `agenda_assignment_remove`, or `agenda_auto_assign` with `dryRun: false`.
7. Re-read `agenda_get` and report verified saved state. If `notify: true`, report assignment saved state and notification status separately (`sent`, `partial`, `failed`, `not_requested`); never say notified unless delivery was confirmed.

Rules:

- Never overwrite manual assignees unless the user explicitly approves `replaceManual` / `overwriteManual`.
- Never invent member ids.
- Name-only guests: pass `externalNames` to `agenda_assignment_apply` or `agenda_assignment_add` when someone has no org account. These assignees cannot receive notifications.
- Omit `memberIds` / `externalNames` on apply to apply the computed suggestion; `useSuggestion: true` ignores explicit assignees and uses the suggestion.
- Incompatible responsibilities are rejected unless `overrideIncompatible: true`; unavailable members blocked by `conflictBehavior: "block"` are rejected unless `overrideAvailability: true`. Surface conflicts and ask before overriding.
- A no-suggestion result is normal (pool empty, everyone blocked, fixed person unavailable). Explain why; do not force a random person.
- Pass `expectedUpdatedAt` / current `updatedAt` when available. Stale writes return `CONCURRENT_MODIFICATION`; reload and reapply only the intended change.
- `agenda_auto_assign` reports each definition as assigned/unchanged/skipped/rejected/no_suggestion with reasons and verifies the saved event before claiming success.

## Notifications

1. Notifications reuse the platform pipeline and need `notification.sent` plus an active subscription.
2. Prefer `notify: true` on the assignment tool or call `notifications_send` with the event id and optional `definitionId` / `memberIds` and an `idempotencyKey`.
3. Distinguish assignment saved from notification delivered. Check response `notification.status` and `dispatchId`. `notified: true` appears only after confirmed delivery.
4. If status is `partial` or `failed`, call `notifications_status` then `notifications_retry` (retry sends only to undelivered recipients). Reusing `idempotencyKey` prevents duplicates.
5. External/name-only assignees receive `not_requested` / no linked member rather than a fake success.

## Availability

- Omit `memberId` in `availability_create` to block yourself.
- `availability_update` and `availability_delete` identify the blockout; manage another member's row only with `availability.manage`.
- One-off ranges: `startDate` through inclusive `endDate`.
- Weekly: `recurrence: "weekly"`, `recurrenceConfig.weekdays` (0 = Sunday), optional `until`.
- Monthly nth weekday: `recurrence: "monthlyNthWeekday"`, `nth` (1 to 5 or -1), `weekday`.
- Dates are org-local calendar days (`org_get` timezone). Availability is date-only; no time-of-day slots.
- `availability_check` statuses: `unavailable` (matching blockout), `available` (blockout data exists and none matches), `unknown` (no data; never assume available).
- Confirm the dates back to the user, including the inclusive end.

## Hard rules

- Preview before writing when people are involved.
- Respect `updatedAt` on updates.
- Do not delete or archive a responsibility to remove one event assignment; use `agenda_assignment_remove`.
- Do not change another member's blockout without `availability.manage`.
