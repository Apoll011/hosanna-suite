# Auth, RBAC, and billing

## Better Auth

Shared factory: `createAuth()` in `@hosanna/auth/server`.  
**HTTP + UI:** `apps/auth` (`auth.hosanna.live`).  
**Session validation:** `apps/api` imports the same factory (resource server).  
See [auth-app-migration.md](./auth-app-migration.md).

### Sign-in methods

- Email / password (min 8; reset + welcome emails via Resend)
- Google OAuth (`GOOGLE_CLIENT_ID` / `SECRET`)
- Captcha: Cloudflare Turnstile
- Optional 2FA (email OTP)
- HaveIBeenPwned + Better Auth Infra **sentinel**

### Session transport

| Mechanism                                                   | Used by                           |
| ----------------------------------------------------------- | --------------------------------- |
| Cookie prefix `hosanna` (cross-subdomain on `hosanna.live`) | Studio (primary), Flutter         |
| `Authorization: Bearer <session token>`                     | Flutter, MCP, API clients         |
| `set-auth-token` response header                            | Flutter TokenStore / SessionStore |
| JWE cookie cache (~15 min)                                  | Performance                       |

Session extras: `fcm`, `notify`, `activeOrganizationId`, `activeTeamId`.

**API rule:** after public health/cron/auth, `authenticate` requires a valid session **and** an active organization for domain routes.

### Plugins (server)

`i18n`, `dash`, `admin`, `inbox` (`better-inbox`), `bearer`, `jwt`, `mcp` (OAuth 2.1), `cimd` (Claude client metadata), `haveIBeenPwned`, `sentinel`, `captcha`, `twoFactor`, `organization` (teams + custom roles), `stripe`.

### MCP OAuth

- Login/consent UX on Auth (`AUTH_URL/login`, `/oauth/consent`)
- Resource audience must equal `MCP_RESOURCE_URL` (still on API)
- DCR + CIMD; scopes include `openid profile email offline_access`
- JWT verified via `{AUTH_URL}/api/auth/jwks`

## Organizations and roles

Organizations are the tenant boundary. Teams are optional subgroups.

### Printing defaults

Organization-wide print defaults are managed in Auth at `/account/organization/printing` and remain stored in `organization.metadata.settings.print`. Auth, Studio, and Planning use the shared `@hosanna/print` option model and metadata merge helper. Updates require `organization.update`; Better Auth enforces the permission on writes. Per-print `includeSongs` choices and ChordPro preview settings remain outside these organization defaults.

**Roles** (`packages/auth/src/authorization/roles.ts`, `@hosanna/auth`):

Roles are a single additive list stored on `member.role` / `invitation.role` as
comma-joined tokens (Better Auth's native multi-role model). Each role carries
one area of responsibility; the effective permission set is the union.

| Role                     | Grants                                                             |
| ------------------------ | ------------------------------------------------------------------ |
| `owner`                  | Everything, billing, backup import. Exclusive role token           |
| `admin` / `org.admin`    | Governance: members, invitations, teams, settings, AI, audits      |
| `org.member`             | Read-only baseline (songs, folders, services, collections, agenda) |
| `org.member-viewer`      | Read member profiles                                               |
| `org.inviter`            | Create and resend invitations                                      |
| `music.contributor`      | Create/update/import songs                                         |
| `music.editor`           | Contributor + folders/collections + library health                 |
| `music.librarian`        | Editor + song/folder/collection deletion                           |
| `planning.participant`   | Update services and agenda                                         |
| `planning.coordinator`   | Create/access/update services and agenda                           |
| `planning.administrator` | Coordinator + service/agenda deletion                              |
| `team.viewer`            | Read teams and their members                                       |
| `team.editor`            | Read member profiles; edit any team's name and membership          |
| `team.manager`           | Read member profiles; create/edit/delete any team                  |
| `platform.ai-user`       | `ai.use`                                                           |
| `platform.notifier`      | `notification.sent`                                                |

Every non-owner assignment is normalized to include `org.member`. Owner is
stored alone. Invites default to `org.member`; unknown tokens are ignored, and
an empty result falls back to `org.member`, never to elevated access. Legacy
`admin` rows keep working as an alias of `org.admin`. `planning.lead` and
`planning.manager` were removed from the role catalog.

Helpers live in `packages/auth/src/authorization/access.ts`:
`parseRoles`, `resolveRoles`, `normalizeAssignedRoles`, `effectivePermissions`,
`can` / `canAll` / `canAny`, `canAssignRole`, `canManageTeam`, plus
`whereMemberHasAnyRole` (`roleQuery.ts`) for exact CSV-token Prisma filters.
Organization hooks in `createAuth.ts` enforce baseline insertion, owner
exclusivity, last-member-manager protection, invitation escalation checks,
role-change audit events, cache invalidation, and role-change email. The Auth
app's `POST /api/organization/transfer-ownership` is the only UI ownership
transfer path: it requires the active owner, atomically promotes another current
member and leaves the former owner as `org.admin` plus `org.member`.

Middleware: `requirePermission` / `requireAll` / `requireAny` / `requireRole`
check the union of roles. API request context exposes `roles` (authoritative)
and a deprecated single `role` for display compatibility.

### Team management

The Auth account page at `/account/organization/teams` manages the Better Auth
team records for the active organization. Its `/api/organization/teams` routes
scope reads and writes by the authenticated session's `activeOrganizationId`
and verify each added person is already an organization member.

The `team` resource uses the shared role statements. Owners, governance
admins, and `team.manager` can create, edit, and delete any team. `team.editor`
can edit any team's name and membership; `team.viewer` is read-only. The editor
and manager roles also grant member-profile access for the team member picker.
The Auth page caches each org's team list locally and refreshes it from the
server on entry and after writes. Better Auth's organization read endpoints
filter member and team data by these permissions.

## Billing (Stripe)

Via `@better-auth/stripe`:

- Plan name: **`cloud`** (monthly + annual price IDs)
- Every newly created organization starts a 14-day Stripe trial without a payment method. Stripe cancels the subscription at trial end if no payment method is on file; adding a payment method during the trial lets Stripe convert it to a paid subscription.
- Subscriptions are **org-scoped** (`referenceId` = organization id)
- Checkout: promo codes, ToS consent
- Webhooks handled under `/api/auth` (`STRIPE_WEBHOOK_SECRET`)
- Lifecycle emails + org notifications (trial start/end/expire, subscribe, cancel)

### Entitlement gate

- `GET /api/billing/entitlement` → `{ entitled }` on **auth.hosanna.live** (Flutter already hit the auth host)
- `GET /api/billing/pricing` → public plan display amounts on **auth**, read from Vercel Global Config key **`hosanna-cloud`** (`GLOBAL_CONFIG` connection string)
- Period fields are stable ids (`month` | `year`); clients localize via shared `@hosanna/i18n` (`billing.period.*` / `billingPeriodLabel`)
- API `requireSubscription` middleware still gates **domain** non-GET writes when the org is not active/trialing (reads shared `Subscription` rows)
- Studio `ProtectedRoute` sends orgs with **no** subscription row (any status) to auth `/onboarding`. Newly created organizations receive their trial from Stripe at creation; the subscription row appears through the Stripe webhook. Existing organizations without a subscription can still start a subscription through Checkout. "Skip", checkout cancel, and the social sign-in fallback land on `/home`, never back on a Studio URL that re-gates

Studio client uses `authClient.subscription.*` (list, upgrade, portal); display prices fetch from auth `/api/billing/pricing`.

## Suite hub and personal preferences

Auth also hosts the post-login **home** (`/home`), session-gated **suite app catalog** (`GET /api/suite/apps`), and the shared store for **theme / language** plus per-app preference scopes under `user.metadata`.

See [suite-hub-and-preferences.md](./suite-hub-and-preferences.md) for App Switcher, AccountMenu, caching, and how to `registerAppSettingsScope` for a new suite app.

Account and organization deletion state, intended full-erasure workflow, and store coverage are documented in [data-erasure.md](./data-erasure.md). The official Hosanna Cloud provider list and configured regions are in [subprocessors-draft.md](../subprocessors-draft.md).

Expected `hosanna-cloud` Global Config JSON:

```json
{
  "plan": "cloud",
  "currency": "eur",
  "monthly": { "amountCents": 1200, "amountDisplay": "€12", "period": "month" },
  "annual": { "amountCents": 12000, "amountDisplay": "€120", "period": "year" }
}
```

## Flutter / Studio session lifecycle (summary)

1. Sign in → session cookie ± bearer token
2. Register FCM via auth `/api/notifications/devices` (Flutter)
3. List / create org → `setActive`
4. Check entitlement on auth
5. Start replication against org-scoped data on the API
6. On logout: disable push device, clear session + wipe local DB
7. On org switch: reset local store + checkpoints, then sync again

## Email & notifications

Transactional mail still goes through **Resend** + Handlebars on the auth app. Product and org fan-out (inbox / push / email) go through the unified dispatcher — see [notifications.md](./notifications.md).
