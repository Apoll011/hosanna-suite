# Hosanna Planning

Planning is the operations workspace for churches: calendar, events, services, availability, and the order of worship. It is a standalone Vite application with its own routes, locale overlays, and page implementations, built on the shared Hosanna packages for auth, data, replication, UI, and printing.

- Landing page: `/:org/home`
- Main routes: `/:org/calendar`, `/:org/events`, `/:org/services`, `/:org/services/:id`, `/:org/availability`, `/:org/analytics`, `/:org/trash`, `/:org/settings`
- Legacy `/:org/agenda` redirects to Events
- Demo: `/demo`, which seeds the shared deterministic demo workspace and lands on Planning

Planning shares the workspace schema, organization scope, API client, and replication protocol with Studio, but owns its routes, page components, locale overlays, and dashboard composition. Browser origin isolation gives each app its own IndexedDB database and replication checkpoints.

## What Planning does

**Home dashboard.** A per-user dashboard with a widget gallery, saved layouts, and per-organization configuration. Widgets include the next service, the next event, preparation status, open roles, a month overview, a schedule chart, event details, the service queue, upcoming activity, and personal todos. Layouts and todos are private to the signed-in user and scoped by the active organization.

**Calendar and events.** Month, week, day, year, and agenda calendar views with event creation and editing, linked service navigation, and mobile fallbacks. Standalone events (retreats, rehearsals, conferences) use the same event model without a service link.

**Services.** The Services page is an operational agenda, not a file explorer. It shows a chronological list grouped by month with the next service and preparation counts above it. Each row combines the service record with its linked event: start and end time, location, event type, plan-item and song counts, and responsibility completion. Status is derived from real data: `Draft` when the plan has no items, `Needs attention` when a linked event has responsibilities without assignees, `Ready` otherwise, and `Archived` when the service is archived.

**Service planner.** The workspace at `/…/services/:id` has three URL-backed tabs (`tab` query parameter): Service, Event, and Responsibilities.

- **Service**: the order is the primary surface. The song library and item inspector are collapsible panes on wide viewports and slide over the order below `xl`. The inspector opens on an item preview and switches into an inline edit form saved through the service autosave path. Scripture items embed passage lookup. Songs keep their title and chords read-only. Timing controls show elapsed plan duration, the linked event clock window, items without a duration, and overrun against the event length. Drafts publish from the header; published services can return to draft with `service.update`.
- **Event**: edits the linked agenda event inline and autosaves on pause. The event title mirrors the service name and the event date mirrors the service date. A service without an event can create one from the tab, guarded so reopening never duplicates events. The tab shows an avatar stack of everyone assigned.
- **Responsibilities**: reads the linked event's responsibilities, coverage, and assignees. Add opens a right-side drawer that combines area selection and assignees; assignment edits and removal stay in the tab. Changes save immediately.

**Availability.** Members mark days they cannot serve. Planners see blockouts while assigning responsibilities, and members manage their own entries from the Availability tab of the Auth personal calendar. Blockouts support one-off, weekly, and monthly nth-weekday recurrence, plus `warn` or `block` conflict behavior.

**Navigation counts.** Sidebar badges come from `usePlanningNavCounts`, which subscribes to the organization-scoped local database so counts follow workspace switches and mutations without downloading records again. Calendar counts events in the current wall-clock month, Events counts non-deleted standalone events, Services counts non-archived services, and Trash counts soft-deleted services and events for users with trash access.

**Logos AI.** Planning mounts the shared Logos AI panel with the `/api/ai` client and service catalog. Its host profile supports standard chat and service proposals, without custom tools or song editing.

**Print.** Service and event print use `@hosanna/print`, including ChordPro preview settings and pitch overlays.

## Local data

Planning configures `@hosanna/workspace-data` over `@hosanna/replication` with the collections it needs: services and agenda events are read and written, and the song catalog is read-only. Folders and collections are excluded. Replication pushes then pulls on an interval, on `online`, and on local changes. Collections a host does not configure are cleared from that origin's local database after its organization scope is verified, so old local copies do not linger.

Demo sessions use `@hosanna/demo` fixtures with deterministic document IDs and keep remote replication off. Each app seeds its own demo IndexedDB because browser storage is origin-scoped. The suite App Switcher links to each app's `/demo?keep=1` entry so switching apps reuses the existing demo and keeps the session's edits.

## PWA and offline behavior

Planning is installable as a standalone app. `vite-plugin-pwa` generates the manifest and service worker during `pnpm build`.

- Identity: **Hosanna Planning** / **Planning**, emerald accent (`#167c62`), light background (`#f4f6f8`), and Planning icons under `public/`.
- Shell: the service worker precaches built JS, CSS, HTML, icons, and the brand image. Offline navigations fall back to the cached `index.html` shell, and `/api/*` navigations are excluded.
- Data boundary: no runtime caching. API responses, auth callbacks, and organization data are never stored by the service worker. Workspace records stay in the replication IndexedDB.
- Updates: `registerType: "prompt"` registers a waiting worker. `PlanningLayout` shows a toast with a **Reload** action, so users move to the new bundle only after accepting it. `cleanupOutdatedCaches` removes stale Workbox caches.
- Deployment: Planning serves from the origin root (`/`) on `planning.hosanna.live`. Deploying under a subpath would require setting Vite's `base` and updating the manifest `start_url` and `scope`.
- Development: the service worker is disabled in `vite dev`. Validate PWA behavior with `pnpm --filter @hosanna/planning build` and `pnpm --filter @hosanna/planning preview`, then confirm the manifest, install prompt, and an offline reload.

Chromium desktop and Android expose the native install prompt. Safari on iOS and macOS install manually (Share > Add to Home Screen, or File > Add to Dock). Firefox desktop does not install PWAs. External auth redirects still open the auth app.

## Development

```bash
pnpm --filter @hosanna/planning dev        # http://localhost:5175
pnpm --filter @hosanna/planning typecheck
pnpm --filter @hosanna/planning lint
pnpm --filter @hosanna/planning test
pnpm --filter @hosanna/planning build
```

Browser suite from the repo root:

```bash
pnpm test:e2e:planning
```

The demo specs use the demo session and exercise shared navigation plus key service and event interactions without modifying live data. For manual checks, open `/demo` at 1440x900, 768x1024, and 390x844 and cover navigation and back/forward, the command palette, service list filters and reloads, the planner panes and tabs, event creation and editing, trash, keyboard focus, and horizontal overflow.
