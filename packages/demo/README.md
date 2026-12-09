# Hosanna demo

`@hosanna/demo` is the canonical source for demo identities, the sample
organisation, deterministic fixtures, app resource profiles, and local seeding.

Studio and Planning each call `startDemoSession` on `/demo`, then reload into the
reserved `hosanna-demo` workspace. Browser storage is origin-scoped, so every app
seeds its own isolated IndexedDB (`hosana_idb_demo`) and never touches production
data (`hosana_idb`).

## Package API

| Export                                     | Purpose                                                             |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `startDemoSession(locale, search?, opts?)` | Clear demo storage, enable demo mode, seed the app's resources      |
| `resetDemoSession(locale, opts?)`          | Wipe and reseed while staying in demo mode                          |
| `clearDemoData()`                          | Leave demo mode, close the DB, delete demo IDB and checkpoints      |
| `generateDemoData(locale, now?)`           | Pure fixture generator (no storage access)                          |
| `seedDemoDatabase(target, locale, res)`    | Idempotent upsert + verification into any compatible collection bag |
| `clearDemoCollections(target, res?)`       | Remove all docs from the selected demo collections                  |
| `DEMO_APP_CONFIGS`                         | Registered app profiles (resources + landing path)                  |
| `resolveDemoResources(app, extra?)`        | Effective resource list for an app                                  |
| `DEMO_PEOPLE`, `DEMO_TEAMS`                | Canonical memberships used by fixtures and assignees                |

`startDemoSession` returns a `DemoSeedResult` with per-resource counts and seeded
ids. A partial write throws `DemoSeedError` with actionable issues, so an
initialisation failure never presents as an empty but successful demo.

## Seed structure

`generateDemoData` returns documents typed with the real workspace schemas:

- `folders`, `songs`, `collections` — Studio's music library. Folders nest one
  level deep, songs carry ChordPro content (including `{start_of_version}`
  variants), metadata, folder and collection membership.
- `services` — past, current and upcoming services with ordered elements
  (`welcome`, `song`, `scripture`, `announcement`, `message`, `custom`), notes,
  durations and dates relative to the current week. Mix includes drafts,
  published services, archived history, one trashed service and song elements
  pinned to a non-default variant.
- `agendaEvents` — past and upcoming events, reminders, colours, linked
  services and responsibility assignments. Assignees carry
  `responseStatus` / `responseAt` / `assignedByUserId`, so the aggregate
  assignment status covers accepted, pending and declined cases. One event sits
  in the trash.
- `responsibilityDefinitions` — active definitions with team/member pools,
  rotation strategies, a conditional assignment rule, incompatible partners and
  archived definitions.
- `availabilityBlockouts` — weekly, monthly `nth` weekday and one-off blockouts
  for demo members, plus one soft-deleted entry.

All dates are relative to `now`, and every id is index-based (`demo-song-1`,
`demo-service-3`, …), so ids stay stable across locales, reloads and apps.
`DEMO_PEOPLE` provides ten members across three teams with real role ids.

## App resources

Apps seed only what they read:

| App      | Resources                                                                                | Landing     |
| -------- | ---------------------------------------------------------------------------------------- | ----------- |
| Studio   | folders, songs, collections                                                              | `/folders`  |
| Planning | folders, songs, services, agendaEvents, responsibilityDefinitions, availabilityBlockouts | `/calendar` |

Add a new app by extending `DEMO_APP_CONFIGS` in `src/resources.ts`:

```ts
export const DEMO_APP_CONFIGS = {
  // …
  mobile: {
    label: "Mobile",
    resources: ["songs", "services", "agendaEvents"],
    landingPath: "home",
  },
} as const;
```

Then call `startDemoSession(locale, search, { app: "mobile" })`. Hosts keep their
own demo route, redirect and presentation. They should render the `/demo` entry
outside their normal auth/sync providers so a live database is never opened
before demo mode is enabled.

## Reset and recovery

- Entering `/demo` starts from a clean demo workspace.
- The suite App Switcher hands off with `/demo?keep=1`. When the destination
  origin already has a seeded demo in this tab, that flag reuses it instead of
  reseeding, so switching Studio ↔ Planning keeps edits made in each app. The
  same origin's demo survives because browser storage is origin-scoped.
- `resetDemoSession` is available for an in-app "reset demo" action.
- `clearDemoData` closes the open IndexedDB before deleting it; without closing,
  browsers keep the delete request blocked and stale data survives.
- If demo storage is corrupted, clear the site's storage and open `/demo` again.

Demo records are local-only and never replicate. Editing them is safe: changes
persist in the demo IndexedDB until the next `/demo` entry or reset. A refresh or
app switch keeps the seeded records; a new tab seeds its own demo workspace.

## Adding entities

1. Add the document to `DemoData` using the existing workspace schema type.
2. Generate it in `generateDemoData` with a deterministic id and relative dates.
3. Add its resource to `DEMO_RESOURCES` and to the relevant `DEMO_APP_CONFIGS`.
4. Seed it in `seedDemoDatabase` through the `DemoSeedTarget` collection map.
5. Extend `demoData.test.ts` with relationship and completeness assertions.
