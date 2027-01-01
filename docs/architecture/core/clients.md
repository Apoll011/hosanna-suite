# Clients

## Hosanna Music (Studio)

**What it is:** Preact + Vite PWA for worship leaders and staff. Local-first; talks to the API with cookies. The suite catalog calls this product **Music**; it still serves from the Studio origin.

**Key capabilities**

- Drive / folder explorer, song library, ChordPro editor (`@hosanna/chordpro` + Ace)
- Collections, services (order of worship), agenda, teams, trash
- Organization settings: members, branding, notifications, billing, AI (“Logos”)
- MCP OAuth consent page (`/oauth/consent`)
- Demo mode (local-only DB, no replication)
- PostHog analytics (prod, consent-gated) with input-masked session replay, console/exception autocapture, performance + dead-click capture; 54 Studio events in the shared `@hosanna/analytics` catalog, person and organization group identity, source maps uploaded in CI; Cloudflare Turnstile on login

**Local data**

- `@hosanna/workspace-data` over `@hosanna/replication`
- Collections: `songs`, `folders`, `collections`, `services`, `agendaEvents`
- Replication: push then pull on a ~15s interval, on `online`, and on local change bus / AI `studio_sync`

**Auth client**

- `better-auth` with plugins: i18n, dash, sentinel (infra), inbox, twoFactor, stripe, organization (+ teams)
- Session via `credentials: "include"`; org must be active; trial/subscription gates onboarding
- Suite chrome: App Switcher + AccountMenu against auth `GET /api/suite/apps`; personal prefs via `@hosanna/auth` (core theme/language + registered `apps.studio` scope). See [suite-hub-and-preferences.md](../platform/suite-hub-and-preferences.md).

**API base**

- `VITE_API_URL` or `localStorage.server_url`, defaulting toward `/api`
- Auth baseURL strips trailing `/api` so Better Auth hits `{origin}/api/auth/...`

---

## Hosanna Planning

**What it is:** Preact + Vite application for calendar, events, and services.

Planning is a standalone app with its own routes, locale overlays, and page
implementations. It uses `@hosanna/ui` for workspace chrome,
`@hosanna/auth` for the shared Better Auth client and personal settings, and
`@hosanna/workspace-data` for the shared IndexedDB schema, API client, domain
types, and replication configuration.

**Routes:** `/:org/home` is the per-user dashboard, `/:org/calendar` is the
calendar, `/:org/events` is the agenda/events view, and `/:org/services` plus
`/:org/services/:id` provide the service list and planner. Planning also has
`/:org/availability`, `/:org/analytics`, `/:org/trash`, and `/:org/settings`.
`/demo` starts the shared local demo fixture and lands on the Planning dashboard.
Planning reports consent-gated PostHog analytics through `@hosanna/analytics`:
pageviews, typed `PlanningEventMap` events, and person plus organization group
context on sign-in and org switch.

Studio and Planning share the workspace schema, organization-scope rules,
replication protocol, and API infrastructure. Browser origin isolation gives
each app its own local database and checkpoints. Planning owns its page
components and locale overlays; common shell components and tokens stay in
`@hosanna/ui`.

Studio and Planning use `@hosanna/demo` for the same local demo organization,
deterministic fixtures, storage flags, and seeding flow. Browser storage is
origin-scoped, so edits remain local to each app's demo database. The suite App
Switcher links to each app's `/demo?keep=1` entry, which reuses an existing
seeded demo in that origin instead of reseeding, so switching apps keeps the
session's edits.

Shared personal settings and marquee selection hooks live in `@hosanna/ui`;
ChordPro preview settings and pitch overlays live in `@hosanna/print`. Planning
also mounts Logos AI with the shared `/api/ai` client and service catalog. Its
host profile supports standard chat and service proposals, without custom tools
or song editing.

---

## Hosanna Flutter app (`Hosanna`)

**What it is:** Musician-facing app (formerly Capacitor). Offline-first with Drift/SQLite.

**Shell branches**

Songs → Services → Metronome → Circle of fifths → Folders → Settings

**Auth**

- Hand-rolled Better Auth client over Dio
- Cookies (`PersistCookieJar`) **and** Bearer (`set-auth-token` → secure storage)
- Email + Turnstile (WebView to Studio captcha page) or native Google ID token → `/api/auth/sign-in/social`
- Sentinel identification is awaited before `/api/auth/*` calls. Flutter persists a per-install visitor ID, sends the modern `X-Sentinel-*` identification headers after KV identify succeeds, and solves/retries PoW challenges. Configure `HOSANNA_SENTINEL_IDENTIFY_URL` to the project-scoped KV ingestion URL for production. Every proxy/CDN must preserve `X-Sentinel-Request-Id` and the relevant `X-Sentinel-*` headers.
- Push devices: `POST/DELETE /api/notifications/devices` on the **auth** host (canonical `PushDevice` registry); Flutter registers FIDs, while legacy registration tokens remain accepted during rollout
- Entitlement: `GET /api/billing/entitlement` on the **auth** host

**Sync**

- `SyncController` + `ReplicationEngine` + adapters for songs/folders/collections/services
- Pull-first today; push path exists for dirty rows
- Org switch clears local DB + checkpoints then re-syncs
- Resume / pull-to-refresh / settings manual sync triggers

**Realtime extras**

- Firestore: annotation docs + notes ping; REST for payload
- Local `.fcv` annotation cache offline

**ChordPro**

- Dart port under `lib/features/songs/domain/chordpro/` (parser, transpose, instruments, renderer widgets)
- Does **not** import the npm package

**Configured but idle**

- `supabase_flutter` is initialized; features currently use the API / Drift / Firebase instead

---

## Marketing (`hosanna-saas`)

TanStack Start SSR site rendered by a Nitro Cloudflare Worker with static assets. CTAs point at the auth app (`VITE_DASHBOARD_URL` / `VITE_AUTH_URL`). Uses shared `@hosanna/analytics` consent gating and PostHog after opt-in. Its only product API call is the public Account pricing endpoint (`/api/billing/pricing`). ChordPro **guide** page is narrative only.

## Blog (`hosanna-blog`)

Astro MDX content site. Deploy via Wrangler (Cloudflare) or Netlify. GTM wired but disabled by default. Linked from marketing; no auth/API.

---

## MCP clients

External AI tools connect to `POST /mcp` (Streamable HTTP) or stdio (`npm run mcp`).

1. Discover OAuth protected resource / AS metadata
2. Authorize in Studio (`/login` → `/oauth/consent`)
3. Call MCP with audience = `MCP_RESOURCE_URL`

ChordPro tools can work without org context; library/service tools need session + permissions (+ subscription for writes). See [MCP docs](../../../apps/api/docs/mcp/README.md).

---

## Client comparison

| Concern        | Studio                    | Planning                       | Flutter                            | MCP                 |
| -------------- | ------------------------- | ------------------------------ | ---------------------------------- | ------------------- |
| Primary UX     | Library & edit            | Calendar, events & services    | Perform & read                     | Automate via AI     |
| Local store    | IndexedDB                 | Own IndexedDB on its origin    | Drift/SQLite                       | None                |
| Sync           | Full 5 collections        | Services, agenda, song catalog | songs/folders/collections/services | N/A                 |
| Auth transport | Cookies                   | Shared Better Auth client      | Cookies + Bearer                   | OAuth / Bearer      |
| ChordPro       | `@hosanna/chordpro`       | Shared service/song data       | Dart port                          | Server-side package |
| AI             | Logos UI → `/api/ai/chat` | Logos UI → `/api/ai/chat`      | —                                  | MCP tools           |
