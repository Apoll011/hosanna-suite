# Hosanna Suite

Hosanna is a church worship platform that combines a ChordPro songbook, stage tools for musicians, and an operational planning workspace for staff. Everything shares one account system, one church organization, and one data plane.

This repository is the monorepo for the Hosanna web platform: the product apps, the API, and the shared packages they build on.

## What the suite does

| Surface            | What people use it for                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Music (Studio)** | Build and maintain the church ChordPro library, organize folders and collections, plan service setlists, manage teams, roles, and organization settings. |
| **Planning**       | Run the church calendar: services, events, availability, responsibilities, and the service order of worship.                                             |
| **Account (Auth)** | Sign in, create or join a church, manage the suite home, profile, security, billing, and notifications.                                                  |
| **Marketing**      | The public site at [hosanna.live](https://hosanna.live).                                                                                                 |
| **API**            | REST domain endpoints, replication sync, file storage, AI, and the MCP server for AI clients.                                                            |

The mobile musician app is a separate Flutter repository. Its ChordPro behavior mirrors `@hosanna/chordpro`.

## Apps

| Path            | Package             | Role                                                                                                                                                              |
| --------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/studio`   | `@hosanna/studio`   | Music web app at [studio.hosanna.live](https://studio.hosanna.live). ChordPro library, collections, service plans, org and team settings, Logos AI, MCP consent.  |
| `apps/planning` | `@hosanna/planning` | Planning workspace at `planning.hosanna.live`. Dashboard, calendar, events, services, availability, analytics, trash.                                             |
| `apps/auth`     | `@hosanna/auth-app` | Identity and account app at [auth.hosanna.live](https://auth.hosanna.live). Better Auth, `/home` suite hub, App Switcher, account center, billing, notifications. |
| `apps/api`      | `@hosanna/api`      | REST API, replication, storage, AI, and MCP at [api.hosanna.live](https://api.hosanna.live).                                                                      |
| `apps/saas`     | `@hosanna/saas`     | Marketing site at [hosanna.live](https://hosanna.live).                                                                                                           |

Studio and Planning are local-first browser apps. They keep organization data in IndexedDB and reconcile with the API through the shared replication protocol. Auth is server-rendered and owns sessions, organizations, billing, and notifications.

## Shared packages

| Package                   | Role                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `@hosanna/chordpro`       | ChordPro parser, linter, formatter, editor helpers, renderer, transpose, and instruments.                          |
| `@hosanna/workspace-data` | Shared local-first data layer: domain types, API client, hooks, organization scope, and replication configuration. |
| `@hosanna/replication`    | Generic push/pull replication engine used by the browser apps.                                                     |
| `@hosanna/db`             | Prisma schema, migrations, and generated client.                                                                   |
| `@hosanna/auth`           | Better Auth factory, RBAC, suite registry, personal settings, and auth client helpers.                             |
| `@hosanna/ui`             | Shared chrome and primitives: App Switcher, AccountMenu, icons, navigation, surfaces, and interaction hooks.       |
| `@hosanna/dashboard`      | Framework-independent dashboard engine, widget catalogs, and React renderers.                                      |
| `@hosanna/calendar`       | Day, week, month, year, and agenda calendar components shared by Planning and the personal calendar.               |
| `@hosanna/print`          | Print models, layouts, templates, preview behavior, and ChordPro print settings.                                   |
| `@hosanna/demo`           | Demo flags, fixtures, deterministic sample data, and seeding and cleanup.                                          |
| `@hosanna/i18n`           | Shared language model and suite-level copy.                                                                        |
| `@hosanna/notifications`  | Notification dispatch shared by the auth app and API.                                                              |
| `@hosanna/logos-ai`       | Logos AI client, prompts, and domain i18n.                                                                         |
| `@hosanna/analytics`      | PostHog helpers and event formatting.                                                                              |
| `@hosanna/storage`        | Tenant-scoped object storage over S3 and S3-compatible providers.                                                  |
| `@hosanna/cache`          | Redis and in-memory cache adapters.                                                                                |
| `@hosanna/metrics`        | Workspace source, test, and coverage metrics CLI.                                                                  |
| `@hosanna/types`          | OpenAPI contract and generated TypeScript types.                                                                   |
| `@hosanna/config`         | Shared TypeScript and Prettier configuration.                                                                      |

## Architecture at a glance

```text
saas / studio / planning / auth
              |
              v
        api.hosanna.live
   Express, Prisma, Postgres
              |
   replication, REST, MCP, storage
```

- **Identity:** Better Auth in `apps/auth` owns sessions, organizations, invitations, roles, and Stripe billing. `apps/api` validates the same sessions through the shared factory in `@hosanna/auth/server`.
- **Data:** Studio replicates the full library set (songs, folders, collections, services, and agenda events). Planning replicates a read-only song catalog plus the services and agenda events it writes. Flutter uses the same protocol through its own adapters.
- **Chrome:** the suite home and the App Switcher live in `apps/auth` and `@hosanna/ui`. Personal settings (`theme`, `language`, and per-app scopes) are shared across apps.
- **AI:** Logos AI and MCP both operate on the same server domain, then trigger client replication.

Deeper docs live in [`docs/architecture/`](./docs/architecture/README.md).

## Requirements

- Node.js **24+**
- [pnpm](https://pnpm.io) **11.24** (via Corepack: `corepack enable`)
- Postgres (local install or Supabase) for Auth and API

## Quick start

```bash
pnpm install

cp apps/api/.env.example apps/api/.env
cp packages/db/.env.example packages/db/.env
# copy DATABASE_URL / DIRECT_URL into packages/db/.env for the Prisma CLI

pnpm db:generate
pnpm db:migrate          # or db:migrate:dev while iterating
```

Run apps individually:

```bash
pnpm --filter @hosanna/api dev        # http://localhost:3000
pnpm --filter @hosanna/studio dev     # http://localhost:5173
pnpm --filter @hosanna/auth-app dev   # http://localhost:5174
pnpm --filter @hosanna/planning dev   # http://localhost:5175
pnpm --filter @hosanna/saas dev       # http://localhost:8080
```

Run everything through Turbo after packages have been built once:

```bash
pnpm dev
```

## Common scripts

| Command                  | What it does                                             |
| ------------------------ | -------------------------------------------------------- |
| `pnpm build`             | Build every workspace package and app.                   |
| `pnpm typecheck`         | Typecheck the workspace.                                 |
| `pnpm test`              | Package and API unit and contract tests.                 |
| `pnpm test:e2e`          | Playwright suites for saas, auth, and studio.            |
| `pnpm test:e2e:planning` | Planning browser suite.                                  |
| `pnpm lint`              | ESLint across the workspace.                             |
| `pnpm format`            | Prettier write.                                          |
| `pnpm fix`               | Tailwind canonical classes, ESLint fixes, then Prettier. |
| `pnpm db:generate`       | Generate the Prisma client.                              |
| `pnpm db:migrate`        | Apply migrations (`prisma migrate deploy`).              |
| `pnpm db:migrate:dev`    | Create and apply a migration in development.             |
| `pnpm openapi:generate`  | Rebuild the OpenAPI contract and `@hosanna/types`.       |
| `pnpm openapi:check`     | Fail if the generated contract is stale.                 |

Any API route, query parameter, request body, or response change must also update the OpenAPI generator definitions and regenerate the contract. See [`docs/openapi.md`](./docs/openapi.md).

## Brand assets

Each app owns its favicons, apple-touch icons, and Open Graph images under `apps/<app>/public`. Suite accents and per-app logos are registered in `@hosanna/auth` (`SUITE_APP_REGISTRY`, `applySuiteAppAccent`). Auth has its own mark. Studio and SaaS share the Music and Hosanna guitar set.

## Docs

- [`docs/`](./docs/README.md) covers architecture, data and sync, auth and billing, the visual language, and product direction.
- [`apps/api/docs/mcp/`](./apps/api/docs/mcp/README.md) holds the MCP tool and skill documentation that ships with the API build.
- Each app has a local README with its own routes, commands, and behavior.

## Deploy notes

- Point the Vercel or Cloudflare project root at `apps/saas`, `apps/studio`, `apps/planning`, `apps/api`, or `apps/auth`, or run filtered Turbo builds from the repo root.
- Run `pnpm db:migrate` before deploying API or auth changes that depend on the schema.
- Studio and Planning ship as installable PWAs with an update prompt. Planning serves from the origin root on `planning.hosanna.live`.
- Publishing `@hosanna/chordpro` is triggered by GitHub release tags starting with `chordpro-v` or `@hosanna/chordpro@` through `.github/workflows/publish-chordpro.yml`.

## Git history

The repository was assembled with `git subtree add` (no `--squash`) from the original saas, studio, server, and chordpro repositories. Commits, authors, and timestamps from those projects remain part of the history. There are no git submodules and no object alternates.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE.md)

Hosanna is licensed under AGPL-3.0-only. Churches may run and modify a copy under the license. If a modified copy is used over a network, users must be offered its corresponding source code. See [LICENSE.md](LICENSE.md) and [CONTRIBUTING.md](CONTRIBUTING.md).
