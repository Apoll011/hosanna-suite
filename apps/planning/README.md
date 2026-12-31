# Hosanna Planning

Planning is the operations workspace for churches: calendar, events, services, availability, and the order of worship. It is a standalone Vite PWA with its own routes, locales, and pages, built on shared Hosanna packages for auth, data, replication, dashboard, UI, and printing.

- Production: [planning.hosanna.live](https://planning.hosanna.live)
- Preview (`develop`): [dev.planning.hosanna.live](https://dev.planning.hosanna.live)

## Routes

- Public demo: `/demo`, which seeds the shared demo workspace with `{ app: "planning" }` and supports `?keep=1`.
- Auth routes (`/login`, `/register`, `/onboarding`, `/two-factor`, `/verify-email`, `/forgot-password`, `/reset-password`, `/accept-invitation`, `/auth/error`) redirect to the auth app.
- Protected workspace: `/:slug/home`, `/:slug/calendar`, `/:slug/events`, `/:slug/events/:id`, `/:slug/services`, `/:slug/services/:id`, `/:slug/availability`, `/:slug/availability/:memberId`, `/:slug/analytics`, `/:slug/trash`, and `/:slug/settings`.
- `/` and unknown paths redirect to the active organization's home page.

## What Planning does

- **Home dashboard:** a personal dashboard with a widget gallery, saved layouts per organization, and widgets for upcoming services and events, preparation, open roles, schedules, event details, activity, and todos.
- **Calendar and events:** month, week, day, year, and agenda calendar views, standalone events, linked services, and event detail pages.
- **Services:** a chronological service list grouped by month with search, period and type filters, and `draft`, `published`, and `archived` statuses. The planner at `/:slug/services/:id` has URL-backed Service, Event, and Responsibilities tabs for the order of worship, linked event, and assignment coverage.
- **Availability:** member availability calendars and blockouts with one-off, weekly, or monthly nth-weekday recurrence, scheduled assignment visibility, and `warn`/`block` conflict behavior in assignment flows.
- **Logos AI:** mounts the shared chat dock with the Planning host profile and service catalog, supporting chat and service proposals without song editing.
- **Print:** services and events print through `@hosanna/print`, including ChordPro preview settings.
- **Demo, trash, analytics, and settings:** trash and analytics pages plus settings tabs for the app, services, event types, responsibilities, and about information.
- **Product analytics:** consent-gated PostHog pageviews and typed events for services, events, availability, dashboard, settings, and command palette actions. Person properties carry every active role and profile fields, and org actions attach the `organization` group. Demo mode skips person and group identification.

## Local data

Planning configures `@hosanna/workspace-data` over `@hosanna/replication` with the collections it needs: services and agenda events are read and written, while songs, responsibility definitions, and availability blockouts are downloaded read-only. Folders and collections are excluded. Replication pushes then pulls on an interval, on `online`, and on local changes. Collections a host does not configure are cleared from that origin's local database after its organization scope is verified.

Demo sessions use `@hosanna/demo` fixtures with deterministic document IDs and keep remote replication off. Browser storage is origin-scoped, so each app seeds its own demo IndexedDB. The suite App Switcher links to `/demo?keep=1` so switching apps reuses the existing demo and keeps the session's edits.

## PWA and offline behavior

- Identity: **Hosanna Planning** / **Planning**, emerald accent (`#167c62`), light background (`#f4f6f8`).
- The service worker precaches built assets and serves the `index.html` shell for offline navigations, excluding `/api/*`.
- There is no runtime caching. API responses and auth data are never stored by the service worker; workspace records stay in IndexedDB.
- Updates use `registerType: "prompt"`. `PlanningLayout` shows a toast with a **Reload** action when a new version is waiting.
- The service worker is disabled in `vite dev`. Validate PWA behavior with `build` and `preview`.

## Develop

```bash
pnpm --filter @hosanna/planning dev        # http://localhost:5175
pnpm --filter @hosanna/planning typecheck
pnpm --filter @hosanna/planning lint
pnpm --filter @hosanna/planning test
pnpm --filter @hosanna/planning build
pnpm --filter @hosanna/planning preview
```

Set `VITE_API_URL` and `VITE_AUTH_URL` in `apps/planning/.env`. Optional PostHog variables use the same names as Studio, and `VITE_STUDIO_URL` / `localStorage.server_url` can override the Studio origin.

Root Playwright suite for Planning:

```bash
pnpm test:e2e:planning
```

## Deploy

CI deploys through `.github/workflows/deploy.yml` and `.github/deploy-apps.json`: `develop` publishes the preview to `dev.planning.hosanna.live`, and `main` or `master` publishes production to `planning.hosanna.live` on the Cloudflare Worker `hosanna-planning`.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
