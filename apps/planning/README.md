# Hosanna Planning

Planning is a separate Vite entry point with Planning-owned navigation and the
shared `@hosanna/ui` workspace shell. It uses Studio's existing auth, session,
permissions, local database, API client, and replication providers rather than
creating parallel implementations.

The default organization route is `/:org/calendar`. Events reuse Studio's
Agenda page, while Services reuses the existing service list and detail pages.
These pages keep their Studio hooks and API/data behavior, including the same
organization-scoped local data and five-collection sync lifecycle.

Run locally with `pnpm --filter @hosanna/planning dev`. The app starts at port
5175 and uses the same auth and API environment variables as Studio.
