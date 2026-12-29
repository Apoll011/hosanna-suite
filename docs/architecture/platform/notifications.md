# Notifications (inbox · push · email)

Hosanna’s notification system is a **unified multi-channel dispatcher** hosted on the **auth app** (`auth.hosanna.live`). Producers (Studio, Planning, auth UI, Flutter, Stripe hooks, agenda cron, domain events) call one API; delivery fans out through **inbox**, **push (FCM)**, and **email** according to type defaults, caller overrides, and per-user preferences.

Package: [`packages/notifications`](../../../packages/notifications) (`@hosanna/notifications`).

## Why it moved off the API

Identity-adjacent concerns (sessions, devices, prefs, Resend, org membership) already live on auth. Notifications, billing probes, backup, and agenda reminders now sit there too. The API keeps the music data plane and **`/api/cron/purge-trash`** only.

| Concern                                           | Host                                                                  |
| ------------------------------------------------- | --------------------------------------------------------------------- |
| `POST /api/notifications` (+ prefs, devices)      | **auth**                                                              |
| `GET /api/billing/pricing`, `/entitlement`        | **auth**                                                              |
| `GET/POST /api/backup*`                           | **auth**                                                              |
| `GET\|POST /api/cron/agenda-reminders`            | **auth**                                                              |
| `GET\|POST /api/cron/purge-trash`                 | **api**                                                               |
| Domain `notifyOrg`/`notifyUser` from API services | signed `POST {auth}/api/internal/notifications` (HMAC) |

## Mental model

```mermaid
flowchart TB
  Producers["Studio / Auth UI / Flutter / Stripe / Agenda cron / API domain"] --> Dispatch["NotificationService.dispatch"]
  Dispatch --> Resolve["Resolve recipients: user | org+roles | team+roles"]
  Resolve --> Prefs["Merge type defaults + user prefs + quiet hours"]
  Prefs --> Inbox["Inbox → better-inbox"]
  Prefs --> Push["Push → PushDevice → FCM"]
  Prefs --> Email["Email → Resend templates"]
  Dispatch --> Log["NotificationDelivery audit rows"]
```

1. **Target** resolves to a unique set of `userId`s.
2. An explicit channel selection takes precedence over user channel preferences; omitted channels use the type catalog and preferences. Quiet hours suppress push and email only when channels are not explicitly selected. Forced security channels cannot be turned off.
3. Each enabled channel delivers independently; failures are logged per channel.

## Channels

| Channel   | Mechanism                                | Notes                                                     |
| --------- | ---------------------------------------- | --------------------------------------------------------- |
| **inbox** | `better-inbox` via `auth.api.notify`     | In-app bell; read/mark stay on Better Auth client plugins |
| **push**  | Firebase Admin SDK → **PushDevice** FIDs | Deduped by identifier; invalid targets deleted            |
| **email** | Resend + Handlebars (auth email service) | Injected into the package as `sendEmail`                  |

The bell is `InboxButton` / `useInbox` in `@hosanna/ui` (copy in `@hosanna/i18n` `suite.inbox.*`). Studio mounts it in the address bar and Auth mounts it as `AuthInboxButton` in the home and account headers, both just before the Logos AI toggle. Hosts pass their Better Auth client and `language`.

Legacy request field `channel: "inbox" | "push" | "both"` is still accepted and mapped to the new `channels[]` array.

## Targeting

Exactly one primary target:

- `userId` — single user
- `organizationId` (+ optional `roles[]`) — org members
- `teamId` (+ optional `roles[]`) — team members, optionally filtered by org role

## Type catalog & preferences

Code-defined types live in `@hosanna/notifications` (`NOTIFICATION_TYPES`): defaults, forced channels, category, and whether the user may override.

Examples:

- `auth.verify_email` / `auth.otp` → email only, **not** overridable
- `agenda.reminder` → push + inbox, overridable
- `assignment.requested` / `assignment.accepted` / `assignment.declined` → inbox + push, overridable
- `billing.subscribed` → email + inbox, overridable
- Unknown types → product defaults (inbox + push)

**Preferences** (`notification_preference`):

- Global row: `type = null`, `category = null`
- Category row: e.g. `category = "agenda"`
- Type-specific row: e.g. `type = "agenda.reminder"`

Resolution order: type-specific → category → global → catalog defaults. Quiet hours suppress **push and email** only (inbox still created).

UI: personal preferences on **`/account`** (`NotificationSettingsSection`); the mention-aware organization sender is shared from `@hosanna/ui` and appears in the Auth dashboard widget and Members tab.

## Push reliability (PushDevice)

Previously FCM tokens lived on **`Session.fcm`**. Stale tokens survived logout, app updates, and expired sessions — which is why toggling notify “fixed” push (it re-synced a fresh token).

Canonical model:

| Table                            | Role                                                                     |
| -------------------------------- | ------------------------------------------------------------------------ |
| `push_device`                    | Unique `fid` per device; legacy `token` retained during client migration |
| `session.fcm` / `session.notify` | Legacy registration-token compatibility; sends use `push_device`         |

Lifecycle:

1. **Register / rotate** — `POST /api/notifications/devices` (Flutter on login, FID registration, notify enable).
2. **Disable** — `DELETE /api/notifications/devices` or toggle notify off.
3. **Logout / session delete** — Better Auth `onSessionRevoked` disables devices bound to that `sessionId`.
4. **Send** — Firebase Admin SDK targets FIDs; legacy registration tokens remain accepted during rollout. Invalid targets delete the device row.
5. Migration SQL copied `Session.fcm` where `notify = true` into `push_device`.

The Flutter app enables FID registration in Android's application manifest and iOS `Info.plist`. The auth dispatcher uses the Firebase Admin SDK `fid` target; legacy rows continue to use its deprecated `token` target until migrated.

## HTTP surface (auth host)

```
POST   /api/notifications              # dispatch (permission: notification.sent)
POST   /api/internal/notifications     # signed server-to-server dispatch from the API host
GET    /api/notifications/preferences  # catalog + user prefs
PATCH  /api/notifications/preferences  # upsert global/category/type prefs
POST   /api/notifications/devices      # register/rotate FID (legacy token accepted)
DELETE /api/notifications/devices      # disable FID, legacy token, or device
```

### API → auth internal dispatch

API services call `notifyOrg`, `notifyUser`, `notifyUserStrict`, and `inboxNotify` in `apps/api/src/utils/notify.ts`. Those wrap `dispatchAuthNotification` (`apps/api/src/lib/authNotifications.ts`), which signs the exact raw JSON body with `BETTER_AUTH_SECRET` (HMAC-SHA256 over `${timestamp}.${body}`). The API targets the explicitly configured `AUTH_URL`, so delivery does not depend on a hosting provider's project-linking or service-auth mechanism.

`POST /api/internal/notifications` on the auth host verifies the timestamp (five-minute window) and signature, validates the shared dispatch schema, and runs the same `NotificationService.dispatch` pipeline as the public route. This keeps push delivery on the auth host's valid FCM credentials and shares the inbox/push/email preferences and delivery audit.

- Headers: `x-hosanna-service-timestamp` (epoch ms), `x-hosanna-service-signature` (hex HMAC).
- Both hosts must share `BETTER_AUTH_SECRET`; the API's `AUTH_URL` must resolve to an Auth origin reachable by the API.
- `notifyUserStrict` rejects when no recipient channel accepted the message, so manual assignment-request callers can release their ledger claim and report failure instead of leaving a phantom claim.

Example dispatch body:

```json
{
  "organizationId": "org_…",
  "roles": ["owner", "org.admin"],
  "type": "backup.restored",
  "title": "Backup restored",
  "body": "…",
  "href": "/account/organization/profile",
  "channels": ["inbox", "email"]
}
```

Omit `channels` to use type defaults + prefs.

## Flutter (`../app`) changes

Yes — the musician app was updated:

| File                                            | Change                                                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `lib/features/auth/data/auth_repository.dart`   | `registerPushDevice` / `disablePushDevice` → auth `/api/notifications/devices`                      |
| `lib/features/auth/domain/auth_controller.dart` | Sync/register on login & token refresh; disable on logout; `setNotify` updates PushDevice + session |

Entitlement already targeted the auth host (`GET /api/billing/entitlement`); that route now exists on auth.

Domain REST (songs, replication, etc.) still uses `HOSANNA_API_URL`.

## Producers cheat sheet

| Producer                           | How it notifies                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| Studio / auth org UI               | `POST {auth}/api/notifications`                                              |
| Stripe / org hooks in `createAuth` | `notifyOrg` → `NotificationService`                                          |
| Agenda cron                        | auth `/api/cron/agenda-reminders` → dispatch `agenda.reminder`               |
| API domain (e.g. folder delete)    | Signed `POST {auth}/api/internal/notifications` via `notifyOrg`/`notifyUser` |
| Better Auth lifecycle emails       | Still Resend templates; security types are forced email in the catalog       |

## Env (auth Vercel)

- `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`
- `CRON_SECRET` (agenda reminders)
- `PLAN_PRICE_*` (public pricing probe)
- Shared with API: `BETTER_AUTH_SECRET` (internal service signatures)
- Existing: `RESEND_API_KEY`, `DATABASE_URL`, Better Auth / Stripe secrets

## Related docs

- [auth-and-billing.md](auth-and-billing.md) — Stripe + entitlement (probes on auth)
- [clients.md](../core/clients.md) — Studio / Flutter clients
- [external-integrations.md](external-integrations.md) — FCM / Resend
- [data-and-sync.md](../core/data-and-sync.md) — backup lives on auth now
