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

Run locally with `pnpm --filter @hosanna/planning dev`. The app starts at port 5175. Use `pnpm --filter @hosanna/planning typecheck`, `lint`, `test`, and
`build` for the app's validation commands.
