# Hosanna Auth

Next.js App Router app for **auth.hosanna.live**. It serves Better Auth endpoints and UI, login and onboarding, the suite hub, account and organization management, MCP consent, notifications, billing, backup, and data erasure.

## Stack

- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4
- Shared `createAuth()` from `@hosanna/auth/server`
- Serwist PWA wiring (`app/sw.ts`, `app/manifest.ts`)

## Develop

```bash
pnpm install
cp apps/auth/.env.example apps/auth/.env
pnpm --filter @hosanna/auth build
pnpm --filter @hosanna/auth-app dev        # http://localhost:5174
```

Set `VITE_AUTH_URL=http://localhost:5174` in `apps/studio/.env` and `apps/planning/.env`, and `AUTH_URL=http://localhost:5174` in `apps/api/.env` for a local multi-app setup.

## Routes

Public: `/`, `/login`, `/register`, `/new`, `/forgot-password`, `/reset-password`, `/verify-email`, `/two-factor`, `/auth/error`, `/accept-invitation`, `/captcha`.

Authenticated: `/home` suite hub, `/onboarding`, `/oauth/consent`, and `/account`. The account center includes `/account/calendar`, `/account/features`, `/account/assignment-requests`, and `/account/organization` for members, invitations, teams, billing, AI, printing, regional settings, reports, activity, data, and profile settings.

## API

- `/api/auth/[...all]` and `/.well-known/*` for Better Auth, OAuth, and Stripe webhooks
- `/api/suite/apps` for the session-gated suite product catalog
- `/api/notifications*` and `/api/internal/notifications` for the unified inbox, push, email, preferences, and devices
- `/api/billing/pricing` and `/api/billing/entitlement`
- `/api/backup` and `/api/backup/restore`
- `/api/cron/agenda-reminders`
- `/api/docs`, `/api/openapi`, and `/api/openapi.json`
- `/api/erasure/{account,organization,otp}`
- `/api/media/[kind]/[id]` and `/api/media/organization/[id]/logo`
- `/api/organization/{agreement,teams,transfer-ownership}`

See [notifications](../../docs/architecture/platform/notifications.md) and [suite hub and personal preferences](../../docs/architecture/platform/suite-hub-and-preferences.md).

## Environment

Required: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `TURNSTILE_SECRET_KEY`, and `RESEND_API_KEY`.

`AUTH_URL` defaults to `PUBLIC_APP_URL` or `http://localhost:5174`. Optional configuration includes Redis, storage, Firebase push, cron, MCP resource URLs, suite app URLs, and PostHog variables. See `.env.example` for the full list.

## Deploy

Vercel project rooted at `apps/auth`, serving `auth.hosanna.live`. `vercel.json` sets the region to `cdg1` and schedules `/api/cron/agenda-reminders` daily.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
