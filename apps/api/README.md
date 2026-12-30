# Hosanna API

Part of the **hosanna-suite** monorepo (`apps/api`). See the [root README](../../README.md).

REST, replication, AI, and MCP backend for Hosanna Studio, Planning, Auth, and the mobile app. It does not serve product frontend assets. It uses PostgreSQL via Prisma (`@hosanna/db`), Better Auth sessions and bearer tokens, Zod validation, and `@hosanna/chordpro`.

## Architecture

- [Architecture docs](../../docs/architecture/README.md)
- [System diagrams](../../docs/architecture/core/diagram.md)
- [Clients](../../docs/architecture/core/clients.md) and [backend internals](../../docs/architecture/core/backend-internals.md)
- [Data and sync](../../docs/architecture/core/data-and-sync.md) and [auth and billing](../../docs/architecture/platform/auth-and-billing.md)
- [Availability](../../docs/architecture/workspace/availability.md) and [service responsibilities](../../docs/architecture/workspace/service-responsibilities.md)
- [External integrations](../../docs/architecture/platform/external-integrations.md) and [object storage](../../docs/architecture/platform/storage.md)

## Routes

- Public: `GET /api/health`, `/api/openapi.json`, `/api/docs`, and public calendar feeds under `/api/calendar`.
- Cron: `/api/cron/purge-trash` (`GET` or `POST`) requires `Authorization: Bearer <CRON_SECRET>`.
- Authenticated: `/api/replication`, `/api/songs`, `/api/songs/import`, `/api/folders`, `/api/collections`, `/api/services`, `/api/agenda-events`, `/api/calendar` subscriptions, `/api/responsibilities`, `/api/assignment-requests`, `/api/availability`, `/api/reporting`, `/api/cifra`, `/api/youtube`, `/api/bible`, `/api/ai`, `/api/trash`, and `/api/annotation`.
- MCP: `/mcp` is mounted outside `/api` as a Streamable HTTP endpoint. OAuth protected resource metadata is served at `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp`.

Domain routes use Better Auth sessions, and several plan-backed routes also check the organization subscription.

## MCP server

Hosanna exposes songs, services, responsibilities, availability, notifications, and ChordPro tooling to MCP clients.

- Authentication is optional for ChordPro tools. Organization-scoped tools enforce Better Auth permissions.
- OAuth 2.1 resource metadata points clients to `AUTH_URL/api/auth` for authorization, token, registration, and OIDC endpoints. Session bearer tokens also work.
- `MCP_RESOURCE_URL` defaults to `http://127.0.0.1:<PORT>/mcp`. In production or on Vercel it must be a public `https://.../mcp` URL without credentials, query string, or fragment.
- Resources are served under `hosanna://`, including the ChordPro guide, domain docs, examples, and workflow skills. Skills also live in `docs/mcp/skills/` and are exposed as `hosanna://skills/{name}`.
- stdio mode: `HOSANNA_BEARER_TOKEN=<token> pnpm run mcp`.

MCP docs live in `apps/api/docs/mcp/` and are copied to `dist/mcp/docs/` by the build. The Prisma schema, migrations, and generated client live in [`@hosanna/db`](../../packages/db), and RBAC roles and statements live in [`@hosanna/auth`](../../packages/auth).

## Running locally

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp packages/db/.env.example packages/db/.env
pnpm --filter @hosanna/api run prisma:migrate
pnpm --filter @hosanna/api dev
```

The API listens on `http://localhost:3000` by default.

## Environment

Required at startup:

| Variable             | Purpose                                           |
| -------------------- | ------------------------------------------------- |
| `DATABASE_URL`       | Postgres connection (Supabase pooler recommended) |
| `AUTH_URL`           | Auth app origin and Better Auth issuer            |
| `BETTER_AUTH_SECRET` | Session signing (`openssl rand -hex 32`)          |
| `PUBLIC_APP_URL`     | Public API origin                                 |

Optional variables include `PORT`, `NODE_ENV`, `REDIS_URL`, `CALENDAR_TOKEN_SECRET`, `CRON_SECRET`, `FCM_*`, `AI_SETTINGS_ENCRYPTION_KEY`, `MCP_RESOURCE_URL`, `YOUTUBE_API_KEY`, `PLVICTOR_BIBLE_API_KEY`, `CORS_ORIGIN`, `RATE_LIMIT_DISABLED`, `DB_POOL_MAX`, and `DEV_MODE`. See `.env.example` for local values. The Prisma CLI reads `packages/db/.env` for `DATABASE_URL` and `DIRECT_URL`. Configure `PLVICTOR_BIBLE_API_KEY` on the API hosting project (Preview and Production); it stays server-side and must never use a `VITE_*` name or be added to frontend build output.

For live note pings and song annotation sync, configure `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, and `FCM_PRIVATE_KEY`, enable Firestore, and deploy `firestore.rules`. Firebase Storage is not required. See [data and sync](../../docs/architecture/core/data-and-sync.md#annotations-and-notes-live-path).

## Scripts

From `apps/api` or with `pnpm --filter @hosanna/api run <script>`:

- `dev`: watch mode with tsx
- `build` / `start`: compile to `dist/` and run
- `mcp`: run the stdio MCP server
- `test`, `typecheck`, `lint`
- `prisma:generate`, `prisma:migrate`, `prisma:migrate:dev`, `prisma:push`
- `openapi:generate`: rebuild the OpenAPI contract

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
