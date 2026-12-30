# @hosanna/demo

`@hosanna/demo` owns the shared demo identities, sample organization, deterministic fixtures, app resource profiles, and local seeding for Studio and Planning.

Each app calls `startDemoSession` on its `/demo` route and redirects into the reserved `hosanna-demo` workspace. Browser storage is origin-scoped, so each app seeds its own demo IndexedDB (`hosana_idb_demo`) and never touches production data (`hosana_idb`).

## Package API

| Export                                                           | Purpose                                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| `startDemoSession(locale, search?, options?)`                    | Clear demo storage, enable demo mode, and seed the app's resources |
| `resetDemoSession(locale, options?)`                             | Wipe and reseed while staying in demo mode                         |
| `clearDemoData()`                                                | Leave demo mode, close the DB, and delete demo IDB and checkpoints |
| `generateDemoData(locale, now?)`                                 | Pure fixture generator with no storage access                      |
| `seedDemoDatabase(target, locale, resources)`                    | Idempotent seed and verification into a compatible collection bag  |
| `clearDemoCollections(target, resources?)`                       | Remove documents from the selected demo collections                |
| `DEMO_APP_CONFIGS`, `resolveDemoResources`, `getDemoLandingPath` | Registered app profiles, resources, and landing paths              |
| `DEMO_PEOPLE`, `DEMO_TEAMS`                                      | Canonical memberships, roles, and teams used by fixtures           |
| `isDemoMode`, `isDemoSeeded`, `DEMO_ORG_SLUG`                    | Demo flags and the reserved `hosanna-demo` workspace slug          |

`startDemoSession` returns a `DemoSeedResult` with per-resource counts and seeded IDs. A partial write throws `DemoSeedError`, so an initialization failure does not appear as an empty but successful demo.

## Seed data

`generateDemoData` returns documents shaped like the real workspace schemas:

- `folders`, `songs`, and `collections` for the music library, including ChordPro content with named variants.
- `services` with ordered elements, notes, durations, and dates relative to the current week.
- `agendaEvents` with reminders, linked services, and responsibility assignments.
- `responsibilityDefinitions` with member pools, rotation strategies, and assignment rules.
- `availabilityBlockouts` with weekly, monthly nth-weekday, and one-off recurrence.

All dates are relative to `now`, and IDs are stable across locales, reloads, and apps (`demo-song-1`, `demo-service-3`, and so on). `DEMO_PEOPLE` contains 14 members across three teams with real RBAC role IDs.

## App resources

Hosts seed only what they read. Configured landing paths omit the workspace slug; hosts supply `/${DEMO_ORG_SLUG}/`:

| App      | Resources                                                                                            | Landing path |
| -------- | ---------------------------------------------------------------------------------------------------- | ------------ |
| Studio   | `folders`, `songs`, `collections`                                                                    | `folders`    |
| Planning | `folders`, `songs`, `services`, `agendaEvents`, `responsibilityDefinitions`, `availabilityBlockouts` | `calendar`   |

Add a new app by extending `DEMO_APP_CONFIGS` and `DEMO_RESOURCES` in `src/resources.ts`, then call `startDemoSession(locale, search, { app: "mobile" })`. Hosts keep their own demo route, redirect, and presentation. Render `/demo` outside the normal auth and sync providers so a live database is never opened before demo mode is enabled.

## Reset and recovery

- Entering `/demo` starts from a clean demo workspace.
- The suite App Switcher hands off with `/demo?keep=1`. When the destination origin already has a seeded demo, that flag reuses it instead of reseeding, so switching between Studio and Planning keeps each app's edits.
- `resetDemoSession` is an in-app reset that keeps demo mode enabled.
- `clearDemoData` closes the open IndexedDB before deleting it; without closing, browsers can keep the delete request blocked.
- If demo storage is corrupted, clear the site's storage and open `/demo` again.

Demo records are local-only and never replicate. Edits persist in the demo IndexedDB until the next `/demo` entry or reset. Demo mode and seeded flags live in the tab's `sessionStorage`; entering `/demo` in a new tab seeds a fresh workspace.

## Adding an entity

1. Add the document to `DemoData` using the existing workspace schema type.
2. Generate it in `generateDemoData` with a deterministic ID and relative dates.
3. Add its resource to `DEMO_RESOURCES` and the relevant `DEMO_APP_CONFIGS`.
4. Seed it in `seedDemoDatabase` through `DemoSeedTarget`.
5. Extend the demo data tests with relationship and completeness assertions.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
