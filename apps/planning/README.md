# Hosanna Planning

Planning is a standalone Vite application with its own routes, locales,
authentication-aware providers, and page implementations. It uses the shared
`@hosanna/auth`, `@hosanna/replication`, and `@hosanna/workspace-data` packages
for the existing session system, local database, API client, and replication
engine. Its responsive shell uses `@hosanna/ui`.

The default organization route is `/:org/calendar`. Calendar, Events, and
Services pages and Planning's locale overlays are maintained in this app. The
shared workspace-data package keeps both applications on the same IndexedDB
schema, API conventions, organization scope, and five-collection sync
protocol.

Both applications use the `@hosanna/demo` fixtures and startup flow. Planning
opens demo users on `/:org/calendar`.

Run locally with `pnpm --filter @hosanna/planning dev`. The app starts at port 5175. Use `pnpm --filter @hosanna/planning typecheck`, `lint`, `test`, and
`build` for the app's validation commands.

Open `/demo` to start the same deterministic local demo fixture used by Studio.
Demo mode seeds the shared workspace schema and keeps remote replication off.

## Sidebar item counts

The sidebar reuses Studio's `Badge` treatment in `@hosanna/ui` nav items. Counts
come from `usePlanningNavCounts`, which subscribes to the organization-scoped
local database, so they follow workspace switches and mutations without
downloading records again. Semantics:

- **Calendar**: events starting in the current calendar month. This is the
  current month on the wall clock, not the month the user navigated to inside
  the calendar.
- **Events**: non-deleted events starting now or later.
- **Services**: non-archived services.
- **Trash**: soft-deleted services and events together, shown only to users with
  trash access.

Zero is displayed as `0`. Before the first snapshot the badge shows a short
placeholder, and if the local database cannot be read the badge is omitted.
Counts are hidden with the rest of the nav content when the sidebar is
collapsed, and the nav button's accessible name includes the localized count.

## UI QA checklist

Run `pnpm test:e2e:planning` for the Planning browser suite. For a manual pass,
open `/demo` at 1440x900, 768x1024, and 390x844:

1. Start at `/demo`. If no records are present, create a service and an event.
2. Check sidebar navigation, breadcrumbs, browser back/forward, and the command
   palette.
3. On Services, test grid and list modes, create and edit a service, and open it
   with pointer input and Enter.
4. In service detail, check the order, library, preview, reading mode, and save
   controls.
5. On Events and Calendar, check date navigation, event creation and editing,
   event selection, and linked-service navigation.
6. Check Trash navigation and its empty state.
7. Check keyboard focus visibility, Escape dismissal, loading and empty states,
   and horizontal overflow at each viewport.

The automated demo specs use the demo session and exercise shared navigation and
key service/event interactions without modifying live data.
