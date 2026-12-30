# Domain: notifications and delivery status

Assignment notifications reuse the existing Hosanna platform notification pipeline (inbox, push, and email preferences). MCP does not run a second delivery system. A notification dispatch ledger records who was notified, through which channels, and whether delivery was confirmed.

## Tool map

| Job                                                       | Tools                                                                                                                                                                                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Send assignment/change/removal/reminder notification      | `notifications_send`                                                                                                                                                                                                                              |
| Check delivery status by `dispatchId` or `idempotencyKey` | `notifications_status`                                                                                                                                                                                                                            |
| Retry only undelivered recipients                         | `notifications_retry`                                                                                                                                                                                                                             |
| Audit recent dispatches                                   | `notifications_list`                                                                                                                                                                                                                              |
| Assign and notify in one call                             | `agenda_assignment_apply`, `agenda_assignment_add`, `agenda_assignment_remove_assignee`, `agenda_assignment_update`, `agenda_assignment_remove`, `agenda_auto_assign`, `services_element_assign`, `services_element_unassign` with `notify: true` |

Read `hosanna://skills/responsibilities-availability` for the end-to-end workflow.

## Assignment saved vs notification delivered

These are separate facts:

- Assignment state is stored on the agenda event `responsibilities` or on a service element `assignees` array. `saved: true` or `notified: true` is returned only after the written entity is reloaded and confirmed.
- Notification delivery is reported separately as `notification.status`: `not_requested`, `queued`, `sent`, `partial`, or `failed`, together with `dispatchId`, `deliveredMemberIds`, `failedMemberIds`, and per-channel counts.
- `notified: true` is set on an assignee only after at least one notification channel accepted the message for that member. Saving an assignment never implies the person was notified.
- If the assignment saved but notification failed, the response reports the assignment as saved and the notification as failed. Use `notifications_status` to inspect, then `notifications_retry` to retry only failed recipients.
- External/name-only assignees cannot receive notifications because they have no linked org account. Responses report `reason: "no_linked_members"` rather than pretending delivery.

## Permissions and idempotency

- Sending and retrying requires the `notification.sent` permission and an active subscription (`entitled`).
- Reading status and listing dispatches requires `notification.sent`.
- Pass `idempotencyKey` (or `notificationIdempotencyKey` on assignment tools) and reuse it on retries. Replaying the same key returns the stored dispatch with `alreadyDispatched: true` and does not send duplicates.
- `notifications_retry` never resends recipients already marked delivered.

## Recipient rules

- `notifications_send` accepts `eventId` exactly as returned by `agenda_list` (including `evt-` prefixes), optional `definitionId`, and optional `memberIds` from `members_list` / `me`.
- Without `memberIds`, every linked member assigned to the event (or the given responsibility) is targeted.
- With `memberIds`, recipients must currently be assigned to that responsibility/event, except for `kind: "removal"` notices.
- Unknown or foreign organization member ids return `MEMBER_NOT_IN_ORGANISATION`.
- Notification kinds: `assignment`, `change`, `removal`, `reminder`.

## Status values

| Status          | Meaning                                                               |
| --------------- | --------------------------------------------------------------------- |
| `not_requested` | Assignment saved with `notify: false` (or dry run). Nothing was sent. |
| `queued`        | Dispatch row recorded, delivery not yet attempted/completed.          |
| `sent`          | Every recipient had at least one channel accept the message.          |
| `partial`       | Some recipients delivered, some failed or pending.                    |
| `failed`        | No recipient was confirmed delivered.                                 |

`summary.delivered` is true only when every recipient is confirmed delivered. Never tell a user people were notified based only on assignment save.
