# Hosanna API

> Part of the **hosanna-suite** monorepo (`apps/api`). Prisma lives in `@hosanna/db`. MCP docs stay in `docs/mcp/` and ship with the build. See the [root README](../../README.md).

Production REST API for Hosanna Music (Studio), Planning, and the Flutter musician app: songs, folders, collections, worship services, agenda events, availability, replication sync, AI, storage, and MCP. Backed by PostgreSQL (Supabase) via Prisma. Auth is **Better Auth** (cookies and Bearer), not legacy JWT admin tokens.

This project is API-only. No frontend assets are served. Studio, Planning, and the Flutter app talk to this server over HTTP.

## Architecture

End-to-end system docs:

- **[Architecture docs](../../docs/architecture/README.md)**: index
- [System diagrams](../../docs/architecture/core/diagram.md)
- [Clients](../../docs/architecture/core/clients.md) · [Backend internals](../../docs/architecture/core/backend-internals.md)
- [Data and sync](../../docs/architecture/core/data-and-sync.md) · [Auth and billing](../../docs/architecture/platform/auth-and-billing.md)
- [Availability](../../docs/architecture/workspace/availability.md) · [Service responsibilities](../../docs/architecture/workspace/service-responsibilities.md)
- [External integrations](../../docs/architecture/platform/external-integrations.md) · [Object storage](../../docs/architecture/platform/storage.md)

## Stack

Node.js, TypeScript, Express, Prisma ORM, PostgreSQL, Zod, Better Auth,
Stripe, `@hosanna/chordpro`, Model Context Protocol (`@modelcontextprotocol/server`).

## MCP server

Hosanna exposes an MCP interface for AI clients (songs, services, ChordPro):

- **HTTP:** `POST /mcp` (Streamable HTTP). Auth is optional for ChordPro tools; song/service tools need an org context.
- **OAuth 2.1:** Resource server is this API (`MCP_RESOURCE_URL`, e.g. `https://api.hosanna.live/mcp`). Authorization server is the auth app (`AUTH_URL/api/auth`). This API serves `/.well-known/oauth-protected-resource[/mcp]` pointing at that issuer; authorize/token/register/OIDC live on auth. Login/consent go through Studio. Session Bearer tokens still work. Claude / ChatGPT / Cursor need DCR + CORS/trustedOrigins for their hosts.
- **Propagate chords:** `chordpro.propagate_chords` copies `[Am]` / `[G]` / … from the first chorded verse onto later verses at the same lyric offsets (does not invent chords).
- **stdio:** `HOSANNA_BEARER_TOKEN=<token> npm run mcp`

Resources live under `hosanna://…` (guide, schemas, skills). Task prompts include `songs.*` and `services.*`. Workflow skills are in `docs/mcp/skills/` and also served as MCP resources.

## Project layout

```
src/
  config/          env loading
  database/        Prisma client singleton
  lib/             Better Auth, email, i18n, …
  middleware/      auth guards, Zod validation, error handler, subscription
  mcp/             MCP tools, resources, prompts (HTTP + stdio)
  repositories/    Prisma data-access layer
  routes/          Express routers
  services/        business logic
  validators/      Zod schemas
  utils/
  types/
  index.mts        app entrypoint
../../docs/mcp/          ChordPro guide, domain docs, and AI workflow skills
                   (copied to dist/mcp/docs on build for Vercel)
```

The Prisma schema, migrations, and generated client live in the
[`@hosanna/db`](../../packages/db) workspace package. RBAC statements and roles
live in [`@hosanna/auth`](../../packages/auth).

## Running locally

```bash
pnpm install                       # from the monorepo root; also runs prisma generate
cp .env.example .env               # fill required vars from .env.example
cp ../../packages/db/.env.example ../../packages/db/.env   # DATABASE_URL / DIRECT_URL for the Prisma CLI
pnpm run prisma:migrate
pnpm run dev                       # tsx watch, http://localhost:3000
```

## Environment variables

See **`.env.example`** for the full list. Required at process start (`src/config/env.ts`):

| Variable                                      | Purpose                                   |
| --------------------------------------------- | ----------------------------------------- |
| `DATABASE_URL`                                | Postgres (prefer Supabase pooler `:6543`) |
| `BETTER_AUTH_SECRET`                          | Session signing (`openssl rand -hex 32`)  |
| `PUBLIC_APP_URL`                              | Public API origin                         |
| `AUTH_URL`                                    | Auth app origin and Better Auth issuer    |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`   | Google OAuth                              |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Org billing                               |
| `TURNSTILE_SECRET_KEY`                        | Cloudflare Turnstile                      |
| `RESEND_API_KEY`                              | Transactional email                       |

Important optional: `STUDIO_URL`, `MCP_RESOURCE_URL`, `CRON_SECRET`, `FCM_*`,
`AI_SETTINGS_ENCRYPTION_KEY`, `YOUTUBE_API_KEY`, `CORS_ORIGIN`,
`RATE_LIMIT_DISABLED`, `DIRECT_URL` (migrations).

For live note pings and **song annotation sync**, set `FCM_PROJECT_ID`,
`FCM_CLIENT_EMAIL`, and `FCM_PRIVATE_KEY`, enable Firestore, and deploy
`firestore.rules`. Firebase Storage is not required. See
[data and sync](../../docs/architecture/core/data-and-sync.md#annotations-and-notes-live-path).

## Scripts

- `pnpm run dev`: watch mode (tsx)
- `pnpm run build` / `pnpm start`: compile to `dist/` and run
- `pnpm test`: unit / contract tests
- `pnpm run prisma:migrate:dev`: create/apply a migration in development
- `pnpm run prisma:migrate`: apply pending migrations (production)
- `pnpm run typecheck`: `tsc --noEmit`

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
