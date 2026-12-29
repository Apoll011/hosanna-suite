# Hosanna infrastructure architecture and services

## 1. Overview

Hosanna uses a managed, cloud-first infrastructure designed to keep fixed costs low while preserving a clear path to scale. The platform is split across specialised providers:

- **Cloudflare**: DNS, CDN, Workers hosting for Marketing, Music (Studio), and Planning, plus Turnstile bot protection.
- **Vercel**: Account/Auth app (Better Auth, notifications, billing, backups, suite catalog, cron) and Hosanna API (Express, Prisma, MCP, AI, replication). Both use Fluid compute and Vercel cron.
- **Supabase**: PostgreSQL database, Storage (S3-compatible API for avatars and church logos), and managed backups.
- **Firebase**: Cloud Firestore realtime signals for service notes and annotations, and Cloud Firestore/FCM push notifications.
- **Better Auth**: authentication, organizations, teams, invitations, roles, sessions, and MCP OAuth.
- **Resend**: transactional email.
- **Stripe**: organization subscriptions, trials, Customer Portal, and webhooks.
- **PostHog Cloud**: product analytics, funnels, retention, session recordings, and feature flags.
- **Cloudflare Turnstile, Have I Been Pwned, and Better Auth sentinel**: bot and password abuse protection.
- **Redis-compatible cache (optional)**: shared cache, Better Auth secondary storage, and distributed state when `REDIS_URL` is configured. The API and Auth fall back to in-memory storage locally and in single-instance environments.
- **AI providers (BYOK)**: OpenAI, Anthropic, Google, and DeepSeek through the Vercel AI SDK, plus Logos AI and MCP.
- **Apple and Google**: mobile app distribution for the Flutter Musician app.

## 2. Operating costs

These figures cover keeping the Hosanna application running for our church, IBAV. All amounts are operating costs for maintaining the application. **Hosanna is not run for profit** and IBAV is not charged for the service.

The application gives the worship team one place to plan services and organize music:

- A shared song library with lyrics and chords.
- Services prepared in advance with song order and notes.
- Per-musician transpose, text size, and chord visibility without affecting anyone else.
- Offline access to previously synchronized songs.

### Summary

| Item                            | Amount           |
| ------------------------------- | ---------------- |
| Monthly charges                 | **€59.14**       |
| Annual charges                  | **€121.00**      |
| Total for one year              | **€830.68**      |
| Average per month, all included | **about €69.22** |

### Monthly charges

| Item                             | What it covers                                                                | Per month  | Per year    |
| -------------------------------- | ----------------------------------------------------------------------------- | ---------- | ----------- |
| Server (VPS)                     | The internet server that runs our services                                    | €14.00     | €168.00     |
| Email                            | The application email address for contacts and messages                       | €1.00      | €12.00      |
| Supabase                         | The service that supports the application database                            | €22.00     | €264.00     |
| Claude Code (Claude Pro, 1 seat) | Programming assistant used by one developer to fix issues and improve the app | €22.14     | €265.68     |
| **Total**                        |                                                                               | **€59.14** | **€709.68** |

### Annual charges

| Item      | What it covers                                                 | Per year    | Monthly equivalent |
| --------- | -------------------------------------------------------------- | ----------- | ------------------ |
| Apple     | Apple Developer fee, required to publish an iPhone application | €99.00      | €8.25              |
| Domain    | Our internet address                                           | €22.00      | about €1.83        |
| **Total** |                                                                | **€121.00** | **about €10.08**   |

### Full-year breakdown

| Item         | Per year    | Share of total |
| ------------ | ----------- | -------------- |
| Claude Code  | €265.68     | 32%            |
| Supabase     | €264.00     | 32%            |
| Server (VPS) | €168.00     | 20%            |
| Apple        | €99.00      | 12%            |
| Domain       | €22.00      | 3%             |
| Email        | €12.00      | 1%             |
| **Total**    | **€830.68** | **100%**       |

### Cost notes

- Claude Code is a single-seat subscription used from one person's account. It is not shared. It is billed monthly, so it can be cancelled or changed from one month to the next.
- The Claude price is the monthly price in Portugal with 23% VAT, published in December 2026. It can change with exchange rates or vendor pricing.
- The other values are the team's current estimates. Taxes and price changes can alter them.
- These are operating costs only. Team time spent developing and supporting the application is not included.
- Percentages are rounded.
- One-time developer registrations and app store fees outside the recurring budget above are tracked separately.

## 3. High-level architecture

```text
                                  INTERNET
                                      │
                                      ▼
                             ┌──────────────────┐
                             │    Cloudflare    │
                             │ DNS / CDN / Edge │
                             │    Turnstile     │
                             └────────┬─────────┘
                                      │
                 ┌────────────────────┴────────────────────┐
                 │                                         │
                 ▼                                         ▼
      ┌─────────────────────┐                  ┌─────────────────────┐
      │   Cloudflare Workers│                  │       Vercel        │
      │                     │                  │                     │
      │ Marketing (saas)    │                  │ Account / Auth      │
      │ Music (Studio)      │                  │ api.hosanna.live    │
      │ Planning            │                  │ Hosanna API         │
      └─────────────────────┘                  └──────────┬──────────┘
                                                         │
                    ┌──────────────────┬────────────────┼──────────────────┐
                    │                  │                │                  │
                    ▼                  ▼                ▼                  ▼
           ┌─────────────────┐ ┌───────────────┐ ┌───────────────┐ ┌──────────────┐
           │    Supabase     │ │    Firebase   │ │    Resend     │ │    Stripe    │
           │ PostgreSQL      │ │ Firestore     │ │ Email         │ │ Billing      │
           │ Storage (S3)    │ │ FCM push      │ └───────────────┘ └──────────────┘
           │ Backups         │ └───────────────┘
           └─────────────────┘

           ┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐
           │    PostHog      │   │  Redis (opt.)   │   │  AI providers   │
           │ Analytics       │   │ Shared cache    │   │ BYOK via SDK    │
           └─────────────────┘   └─────────────────┘   └─────────────────┘
```

Clients talk to Auth for sessions and account operations and to the API for domain data. Studio and Planning also keep local IndexedDB copies and reconcile through the replication API. The Flutter Musician app uses Drift/SQLite and the same replication protocol.

## 4. Cloudflare

Cloudflare is the primary edge platform for Hosanna. It provides:

- DNS and HTTPS.
- CDN and global asset delivery.
- Frontend hosting through Cloudflare Workers for Marketing (`apps/saas`), Music (`apps/studio`), and Planning (`apps/planning`).
- Edge routing, caching, and redirects.
- Cloudflare Turnstile for bot and abuse protection.
- Lightweight edge workloads through Workers.

Marketing, Studio, and Planning deploy as Cloudflare Workers. Account/Auth and the API deploy as Vercel projects. Workers do not duplicate API business logic.

## 5. Domains

Hosanna uses one registered domain, `hosanna.live`, with subdomains for each surface. DNS is managed through Cloudflare.

```text
hosanna.live          -> Marketing (apps/saas)
auth.hosanna.live     -> Account / Auth (apps/auth)
studio.hosanna.live   -> Music / Studio (apps/studio)
planning.hosanna.live -> Planning (apps/planning)
api.hosanna.live      -> Hosanna API (apps/api)
```

Preview deployments use `dev.*` or preview hosts configured in `.github/deploy-apps.json`. Subdomains do not require separate domain purchases. The blog is a separate repository and deploy target.

## 6. Marketing site (Hosanna SaaS)

The public site at `https://hosanna.live` is the marketing application (`apps/saas`). It is a TanStack Start SSR site rendered by a Nitro Cloudflare Worker with static assets.

It holds no tenant data. It contains:

- Product, solution, pricing, about, contact, docs, and legal pages.
- Localized copy for Portuguese, English, and Spanish.
- Consent-gated PostHog analytics.
- The public contact form through Web3Forms.
- Public pricing fetched from Auth (`/api/billing/pricing`).

The marketing site never connects directly to PostgreSQL or product data.

## 7. Music (Studio)

Music is the web app at `https://studio.hosanna.live` (`apps/studio`). It is a Preact + Vite PWA hosted on Cloudflare Workers.

It is the primary management interface for the church music library and service setlists:

- Song library, ChordPro editing, import, and export.
- Folders and collections.
- Services, service planning, and agenda events.
- Teams, roles, and permissions.
- Organization settings, onboarding, subscriptions, billing entry points, and Logos AI.
- MCP OAuth consent and organization administration.

Studio is local-first. It stores songs, folders, collections, services, and agenda events in IndexedDB through `@hosanna/workspace-data` and `@hosanna/replication`. It authenticates through the shared Better Auth client on the Auth origin and communicates with the API over HTTPS. It never accesses PostgreSQL directly.

## 8. Account and Auth app

The Account/Auth app at `https://auth.hosanna.live` (`apps/auth`) is a Next.js App Router application hosted on Vercel. It owns identity and account concerns:

- Better Auth server, sessions, invitations, organizations, teams, and roles.
- Login, registration, onboarding, password reset, two-factor authentication, and MCP OAuth consent.
- Post-login suite home dashboard and the suite catalog (`GET /api/suite/apps`).
- Stripe subscriptions, trials, Customer Portal, and billing webhooks.
- Unified notifications (inbox, push, email), preferences, and devices.
- Backup export and restore for organization workspace data.
- Agenda reminder cron and organization/profile media routes.
- Profile avatars and church logo storage through `@hosanna/storage`.

The API validates the same Better Auth sessions through the shared factory in `@hosanna/auth/server`. Authentication data is persisted in PostgreSQL.

## 9. Hosanna API

The API at `https://api.hosanna.live` (`apps/api`) is deployed as a Vercel project with Fluid compute and Vercel cron. It is the main domain backend and security boundary.

It handles:

- Session validation, authorization, organization isolation, and RBAC.
- Users, organizations, memberships, and teams access checks.
- Songs, folders, collections, services, agenda events, availability, responsibilities, and notes.
- Replication push and pull for workspace collections.
- Trash and restore operations.
- AI chat, BYOK provider configuration, and AI memory.
- Logos AI and MCP endpoints, including OAuth resource metadata.
- File storage access through `@hosanna/storage`.
- Firestore signals for service notes and song annotations.
- Validation, rate limiting, CORS, security headers, and subscription gates.
- Daily purge-trash cron.

Billing webhooks and notification delivery live on the Auth app, not the API. API domain events that need notifications call the Auth dispatcher through signed internal HTTP requests. Clients must never have direct unrestricted access to PostgreSQL.

## 10. Supabase PostgreSQL

Supabase provides the production PostgreSQL database. Prisma 7 with `@prisma/adapter-pg` and the `pg` pool is the ORM used by the API and Auth app.

The database contains:

- Users, sessions, accounts, verification records, organizations, teams, members, and invitations.
- Songs, folders, collections, services, service items, agenda events, availability blockouts, and responsibilities.
- Service notes, song annotations, and soft-delete metadata.
- Settings, subscriptions, AI configuration and memory, OAuth records, notifications, and push devices.
- Synchronization metadata and indexes.

Domain models use soft delete (`isDeleted` / `purgeAt` or server `_deleted` tombstones) and organization-scoped replication indexes. Migrations use `DIRECT_URL`; runtime traffic uses the pooled `DATABASE_URL`.

## 11. Multi-tenant data model

Organizations are the tenant boundary. Teams are optional subgroups inside an organization. One organization represents one Hosanna church workspace.

```text
User
 │
 └── Membership
       │
       ▼
   Organization
      ├── Teams
      ├── Songs
      ├── Folders
      ├── Collections
      ├── Services
      ├── Agenda events
      └── Billing / AI settings
```

All API operations must enforce organization-level authorization. A user may access only resources belonging to organizations and teams they are authorized to access. Prisma helpers such as `forOrganization(orgId)` scope domain queries. Object storage prefixes every key with the validated tenant ID, and Auth media routes map stable user and organization URLs to fixed object keys. Clients are never trusted to enforce permissions.

## 12. Database size

The planning assumptions for song content are:

- Approximately 3.5 KB per song.
- Approximately 700 songs per organization.
- Approximately 2.45 MB of song data per organization.

```text
700 × 3.5 KB ≈ 2.45 MB

1,000 organizations ≈ 2.45 GB
10,000 organizations ≈ 24.5 GB
```

Song content is not expected to be the primary database cost. Other records, indexes, authentication data, services, memberships, notifications, and synchronization metadata add storage and should be included in capacity planning.

## 13. Object storage

Supabase Storage exposes an S3-compatible API that `@hosanna/storage` uses through its S3 adapter. The Auth app owns profile avatars and church logos in a private `hosanna-assets` bucket. The storage package is provider-independent and supports AWS S3, Supabase Storage S3, MinIO, and an in-memory adapter for local development and tests.

Stored in object storage:

- User profile avatars, under a user scope.
- Church logos, under an organization scope.
- Future tenant-scoped files through the same package.

Stored in PostgreSQL:

- Stable public URLs on the Auth host (`/api/media/user/{userId}`, `/api/media/organization/{organizationId}`).
- Object metadata, application records, and small structured configuration.

Every operation uses `storage.forTenant(tenantId)`. The provider prepends the validated tenant ID and rejects traversal segments. Buckets can remain private; public image routes stream objects through the Auth app. Private documents should use authorization checks and short-lived download URLs instead of public URLs. S3 credentials are server-only and must never reach a browser.

## 14. Media upload flow

```text
User / Studio
      │
      ▼
Auth app (apps/auth)
      │  Better Auth session + permission check
      ▼
@hosanna/storage (tenant-scoped S3 adapter)
      │
      ▼
Supabase Storage (private hosanna-assets bucket)
      │
      ▼
Stable media URL on auth.hosanna.live
```

Auth normalizes avatar uploads in Better Auth hooks before user records are written. Church logo uploads check organization update permission, write the object, and save its stable URL. Deleting an avatar or logo removes the stored object after the user or organization update. The API controls or verifies authorization before granting storage access.

## 15. Database backups and recovery

Supabase managed backups are the base recovery layer. Production should have:

- Automated backups.
- Appropriate retention.
- Recovery capability and periodic restore checks.

The Auth app also provides workspace backup export and restore (`GET /api/backup` and `POST /api/backup/restore`, format v2.x) for songs, folders, collections, services, and agenda data. This complements replication for migrations and disaster recovery and is not a substitute for continuous sync.

Soft-deleted rows remain recoverable until their purge window expires (about 30 days). A daily cron hard-deletes expired rows. As Hosanna grows, the backup strategy should add longer retention, point-in-time recovery, off-site copies, and documented disaster recovery procedures. The goal is to prevent a single database failure from permanently losing church data.

## 16. Better Auth and sessions

Better Auth is Hosanna's authentication framework. The Auth app runs the full server; the API validates the same sessions through the shared `@hosanna/auth/server` factory.

It provides:

- Email/password authentication with verification and password reset.
- Google OAuth.
- Optional two-factor authentication (email OTP).
- Organizations, invitations, teams, and additive role management.
- Session management with cookie and Bearer transports.
- MCP OAuth 2.1 authorization, DCR, CIMD, and JWKS.

Session transport:

- Cookie prefix `hosanna` on `.hosanna.live` for Studio, Planning, Auth, and Marketing handoffs.
- `Authorization: Bearer <session token>` for Flutter, MCP, and API clients.
- `set-auth-token` response header for Flutter token storage.
- Short-lived JWE cookie cache to reduce session lookups.

Every domain API route after public health, cron, and auth endpoints requires a valid session and an active organization. Authentication data lives in PostgreSQL; optional Redis provides Better Auth secondary storage and shared caches.

## 17. Identity providers and abuse protection

Google OAuth is supported for sign-in and account linking. Provider profile information can populate the Hosanna profile. Profile and organization images are stored in Hosanna's own Supabase Storage rather than relying permanently on third-party image URLs.

Apple sign-in is not currently implemented. The Apple Developer fee in the operating budget covers iOS distribution of the Flutter Musician app.

Cloudflare Turnstile provides bot and abuse protection on registration, login, password recovery, and other abuse-sensitive endpoints. It avoids running a dedicated CAPTCHA service.

Have I Been Pwned checks passwords against known breaches as part of password security. Better Auth sentinel provides additional challenge and bot hardening.

## 18. Resend

Resend handles transactional email for:

- Email verification.
- Password reset.
- Organization invitations.
- Security and authentication notifications.
- Billing lifecycle emails.
- Other transactional messages.

Resend runs from the Auth app. The initial low-tier plan is sufficient for the beta and early adoption stage and can be upgraded as email volume grows.

## 19. Notifications

Hosanna uses one unified multi-channel notification dispatcher hosted on the Auth app. Producers (Studio, Planning, Auth, Flutter, Stripe hooks, agenda cron, and API domain events) call one API; delivery fans out to:

- **Inbox**: `better-inbox` rows and the shared inbox bell.
- **Push**: Firebase Cloud Messaging devices in `PushDevice`.
- **Email**: Resend templates.

Delivery follows type defaults, user preferences, quiet hours, and forced security channels. Each enabled channel delivers independently and is audited. API domain events reach Auth through a signed internal dispatch endpoint using HMAC-SHA256 over the timestamp and raw body. Legacy request fields are mapped to the current channel list.

## 20. Firebase realtime and push

Firebase is used for client realtime signals and push notifications:

- **Cloud Firestore** stores service note pings and song annotation documents. Small canvases are inlined; large canvases stay in PostgreSQL and clients load bytes through the API. Clients read Firestore snapshots or pings and persist payloads through the API. Better Auth remains the identity layer, so Firestore rules allow open read with admin-only writes; this can be tightened with Firebase custom tokens later.
- **Firebase Cloud Messaging** delivers push notifications to registered `PushDevice` FIDs. Invalid targets are deleted. Flutter registers FIDs on login and token refresh and disables them on logout or notify-off.

Firebase Storage is not required. Studio, Planning, and Flutter can use Firebase SDKs directly for messaging and Firestore listeners.

## 21. PostHog Cloud

PostHog Cloud is the primary product analytics platform. It is used for:

- Product analytics and feature usage.
- Funnels, retention, and user behavior.
- Session recordings.
- Feature adoption and feature flags.
- Product experimentation where appropriate.

Analytics initialize only in production in Studio unless explicitly enabled for development, and Marketing respects user consent through `@hosanna/analytics`. Do not introduce another analytics system unless it covers a specific capability PostHog does not. The free/low tier should be sufficient during the initial stage.

## 22. Stripe billing

Stripe handles Hosanna's own organization subscriptions, not church donations. It is integrated through the Better Auth Stripe plugin in the Auth app.

The subscription model is:

```text
€12 / month
€120 / year
```

Each new organization starts a 14-day Stripe trial without a payment method. Stripe cancels at trial end if no payment method is added; adding one during the trial converts it to a paid subscription. Subscriptions are organization-scoped (`referenceId` = organization id). Checkout supports promo codes and terms consent; the Customer Portal manages payment methods and cancellation. Webhooks are handled under `/api/auth` on Auth.

```text
Studio / Auth UI
      │
      ▼
Account / Auth app (Better Auth Stripe plugin)
      │
      ▼
Stripe Checkout / Customer Portal
      │
      ▼
Stripe webhook -> Auth (/api/auth)
      │
      ▼
PostgreSQL subscription state -> entitlement
      │
      ▼
Hosanna API requireSubscription gate on domain writes
```

`GET /api/billing/entitlement` on Auth reports `{ entitled }` to clients. `GET /api/billing/pricing` exposes plan display amounts from the `hosanna-cloud` Global Config key. The API keeps a `requireSubscription` middleware that blocks domain non-GET writes when an organization is not active or trialing. The mobile applications do not contain subscription purchasing. Stripe remains responsible for payment processing; Hosanna remains responsible for subscription state and organization access. Stripe transaction fees are variable and scale with revenue.

## 23. AI providers and Logos AI

AI features use organisation-managed provider credentials (BYOK) through the Vercel AI SDK. The API stores provider configuration and encrypted keys server-side (`AI_SETTINGS_ENCRYPTION_KEY`), exposes `/api/ai/chat` and MCP tools, and applies `ai.use` / `ai.manage` permissions. Provider choices include OpenAI, Anthropic, Google, and DeepSeek; DeepSeek balance lookup is available through `/api/ai/billing` when applicable.

AI provider keys never reach clients. MCP and Logos AI mutate the same server domain as product clients and then trigger client replication. The product direction for centrally managed Hosanna AI credits and billing is documented separately in [`../features/ai-credits-and-billing.md`](../architecture/features/ai-credits-and-billing.md).

## 24. Cloudflare Workers boundaries

Cloudflare Workers are used where edge execution provides a clear advantage. They do not duplicate the Hosanna API.

Current and suitable uses include:

- Hosting Marketing, Studio, and Planning frontend assets and SSR.
- Redirects, domain routing, simple request headers, and security rules.
- Caching public or non-sensitive resources where appropriate.
- Lightweight edge integrations that do not need a long-running database transaction.
- Future small asynchronous tasks that do not justify a dedicated worker service.

Private organization data must not be cached at the edge unless cache isolation is explicitly guaranteed. Stripe subscription logic remains in the Auth app and API/Auth business logic remains centralised.

Workers do not replace the API or Auth app. Authentication, organization permissions, database operations, billing state, business logic, synchronization, and sensitive user operations stay in the Auth app and API. If scale later makes Vercel unsuitable, the API can be migrated independently.

## 25. Mobile application

The Flutter Musician app lives in a separate repository. It communicates with the Auth app and the Hosanna API:

```text
Hosanna Musician (Flutter)
      │
      ├── auth.hosanna.live
      │     ├── Better Auth (cookies + Bearer)
      │     ├── Push device registration
      │     └── Billing entitlement
      │
      └── api.hosanna.live
            ├── Better Auth session validation
            ├── PostgreSQL (replication)
            ├── Storage
            └── Business logic
```

The app uses Drift/SQLite for offline operation and local-first storage, with pull-first replication and a push path for dirty rows. Org switches clear the local database and checkpoints before re-syncing. It uses Firebase for push and Firestore realtime signals, and a local `.fcv` cache for offline annotations. It does not contain subscription purchasing.

## 26. Synchronisation

The replication protocol is inspired by RxDB HTTP replication. Clients store local copies and reconcile with the API over HTTP.

Replicated collections:

- `songs`
- `folders`
- `collections`
- `services`
- `agendaEvents`

Studio replicates all five collections. Planning configures services, the full song catalog (read-only), and agenda events. Flutter has adapters for songs, folders, collections, and services; agenda events may follow the same protocol later.

Endpoints:

```text
POST /api/replication/:collection/pull
POST /api/replication/:collection/push
POST /api/replication/pull
```

Pull sends a checkpoint `{ updatedAt, id }` and a limit (often 100). The server returns documents changed after the checkpoint for the active organization. The client upserts or applies tombstones and advances the checkpoint. A server-side cache may skip database work when a tenant has no new changes.

Push sends `changeRows` with `assumedMasterState` for optimistic concurrency. Push requires a subscription entitlement. The server applies changes or returns conflicts, and clients typically resolve with the server master state. Studio keeps local and server snapshots available for an explicit editor choice on song conflicts.

Triggers include auth becoming ready, interrupted or app-resume cycles, periodic polling (about 15 seconds in Studio), browser `online`, debounced local changes, AI/MCP `studio_sync`, pull-to-refresh, and manual sync in Flutter. Studio pushes services before agenda events to respect dependencies. Soft deletes travel through replication as tombstones and expire through the trash purge cron.

Service notes, song annotations, notifications, AI configuration, and auth/membership/billing are not replicated through workspace replication. They use REST, Firestore signals, or dedicated endpoints documented in [../architecture/data-and-sync.md](../architecture/core/data-and-sync.md).

## 27. API security

The API remains the primary domain security boundary. It implements:

- Authentication through Better Auth sessions (Bearer preferred, cookie fallback).
- Organization and team authorization with RBAC permission checks.
- Request validation with Zod.
- CORS restricted to Hosanna origins and trusted AI hosts.
- Rate limiting on auth, sync, backup, AI, calendar feed, and general API routes.
- Cloudflare Turnstile where appropriate, with Have I Been Pwned and sentinel on auth flows.
- Secure authentication and session handling.
- HTTPS and security headers.
- Tenant isolation in queries, storage prefixes, and realtime payloads.
- Subscription gates on writes that require an active plan.
- Signed internal service-to-service notification dispatch.

No frontend or mobile client is trusted to enforce permissions by itself. Secrets stay server-side. Media URLs are public only for images meant to be visible; private files require authorization and short-lived signed URLs.

## 28. Rate limiting and caching

Rate limiting is implemented at the API and Auth layers. It protects:

- Authentication endpoints.
- Password recovery and privacy/export flows.
- Public endpoints and health checks.
- Expensive API and AI chat operations.
- Backup and synchronization endpoints.
- Calendar feed endpoints.
- Other abuse-sensitive operations.

`@hosanna/cache` provides memory and Redis backends. When `REDIS_URL` is set, the API and Auth share Redis for Better Auth secondary storage, scoped caches, JWKS caching, subscription entitlement caching, sync short-circuiting, and rate-limit/shared state. Without `REDIS_URL`, each process falls back to in-memory storage, which is suitable for local development and single-instance deployments. Redis is recommended when multiple API/Auth instances need shared cache coherence or distributed limits.

## 29. Monitoring and observability

Initial monitoring uses provider capabilities and PostHog:

- Vercel logs for Auth and API.
- Cloudflare logs and Worker analytics for Marketing, Studio, and Planning.
- Supabase monitoring for PostgreSQL and Storage.
- PostHog for product analytics, funnels, retention, session recordings, and feature flags.
- Application-level error logging and MCP/API audit logs.

As Hosanna grows, add monitoring for API uptime and latency, database performance, error rates, synchronization failures, storage failures, background tasks, and infrastructure alerts.

## 30. Scaling strategy

### Beginning: 0-100 organizations

```text
Cloudflare Workers (Marketing, Studio, Planning)
Cloudflare DNS / CDN / Turnstile
Vercel (Account/Auth + API)
Supabase (PostgreSQL + Storage + backups)
Firebase (Firestore + FCM)
Resend
PostHog
Stripe
```

No dedicated worker fleet, no separate search service, and no complicated edge architecture. Redis is optional until shared cache or multi-instance needs appear.

### Normal adoption: 100-1,000 organizations

- Increase Supabase resources and backup retention when required.
- Increase Vercel API/Auth capacity.
- Upgrade Resend when necessary.
- Improve monitoring and alerting.
- Improve synchronization and replication observability.
- Increase backup capabilities.
- Enable Redis for shared cache and secondary storage when multiple instances need it.
- Introduce Workers for specific lightweight edge workloads.
- Review database indexes and slow queries.

### Large adoption: 1,000-10,000+ organizations

- Scale API infrastructure and evaluate whether Vercel remains the best API platform.
- Optimize PostgreSQL; introduce read replicas if required.
- Introduce Redis if not already active.
- Introduce dedicated workers for background processing.
- Add point-in-time recovery, off-site copies, and tested disaster recovery.
- Improve observability and capacity planning.
- Optimize synchronization and storage lifecycle.
- Revisit CDN/storage strategy as media volume grows.

The infrastructure should evolve based on actual workload and cost rather than predetermined complexity.

## 31. Infrastructure principles

### Keep fixed costs low

Do not pay for infrastructure the current user base does not require.

### Prefer managed services

Use managed database, storage, email, and analytics when the cost difference is reasonable. Self-host only where it clearly improves cost or control.

### Keep the API and Auth central

Business logic, permissions, billing state, and tenant isolation stay controlled by the API and Auth app.

### Avoid unnecessary services

Redis, dedicated workers, and extra infrastructure are introduced only when there is a concrete requirement.

### Scale progressively

Infrastructure grows alongside adoption. Do not distribute the architecture prematurely.

### Protect church data

Backups, authentication security, tenant isolation, audit history, and secure storage are priorities.

### Keep operating costs visible

The cost breakdown in section 2 is maintained alongside the architecture so the team and church can see what the application costs to run.

## 32. Final service stack

| Area                | Service                                 | Purpose                                               |
| ------------------- | --------------------------------------- | ----------------------------------------------------- |
| Frontend hosting    | **Cloudflare Workers**                  | Marketing, Studio, and Planning                       |
| DNS                 | **Cloudflare**                          | Domain and subdomain management                       |
| CDN                 | **Cloudflare**                          | Global asset delivery                                 |
| Edge functions      | **Cloudflare Workers**                  | Hosting and lightweight edge workloads                |
| Bot protection      | **Cloudflare Turnstile**                | Anti-abuse on auth flows                              |
| App hosting         | **Vercel**                              | Account/Auth app and Hosanna API                      |
| Database            | **Supabase PostgreSQL**                 | Persistent application data via Prisma                |
| File storage        | **Supabase Storage (S3 API)**           | User avatars and church logos via `@hosanna/storage`  |
| Realtime signals    | **Cloud Firestore**                     | Service note pings and song annotations               |
| Push notifications  | **Firebase Cloud Messaging**            | Push devices via Auth dispatcher                      |
| Authentication      | **Better Auth**                         | Authentication, organizations, teams, roles, sessions |
| Email               | **Resend**                              | Transactional email                                   |
| Analytics           | **PostHog Cloud**                       | Product analytics, recordings, flags                  |
| Payments            | **Stripe**                              | Organization subscriptions via Auth                   |
| Cache / Redis       | **Optional Redis via `@hosanna/cache`** | Shared cache and Better Auth secondary storage        |
| Mobile distribution | **Apple / Google**                      | App distribution for Hosanna Musician                 |

## 33. Final architecture

```text
                           ┌──────────────────────┐
                           │      CLOUDFLARE      │
                           │                      │
                           │ DNS / CDN            │
                           │ Marketing (Worker)   │
                           │ Studio (Worker)      │
                           │ Planning (Worker)    │
                           │ Turnstile            │
                           └──────────┬───────────┘
                                      │
                         HTTPS / API requests
                                      │
                                      ▼
                           ┌──────────────────────┐
                           │        VERCEL        │
                           │                      │
                           │  Account / Auth app  │
                           │  Hosanna API         │
                           │  Better Auth         │
                           └──────────┬───────────┘
                                      │
        ┌──────────────┬──────────────┼──────────────┬──────────────┐
        │              │              │              │              │
        ▼              ▼              ▼              ▼              ▼
 ┌─────────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌─────────────┐
 │  SUPABASE   │ │ FIREBASE  │ │  RESEND   │ │  STRIPE   │ │  POSTHOG    │
 │             │ │           │ │           │ │           │ │             │
 │ PostgreSQL  │ │ Firestore │ │ Email     │ │ Billing   │ │ Analytics   │
 │ Storage S3  │ │ FCM push  │ │           │ │           │ │ Flags       │
 │ Backups     │ │           │ │           │ │           │ │ Recordings  │
 └─────────────┘ └───────────┘ └───────────┘ └───────────┘ └─────────────┘

                     ┌─────────────────┐
                     │ Redis (optional)│
                     │ Shared cache    │
                     └─────────────────┘
```

This architecture keeps Hosanna simple and inexpensive at launch while preserving a clear migration path toward larger infrastructure when adoption actually requires it.
