# Hosanna Studio

> Part of the **hosanna-suite** monorepo (`apps/studio`). Brand assets live in `apps/studio/public`. Architecture docs: [docs/architecture](../../docs/architecture/README.md). See the [root README](../../README.md).

**Hosanna Studio** is the Music web app for [Hosanna](https://hosanna.live), the ChordPro songbook and worship platform for churches. Leaders build the church song library and plan services here. Musicians play from the [Hosanna mobile app](https://github.com/Apoll011/Hosanna) with the same library and setlists, offline on stage.

The suite catalog calls this product **Music**. It still serves from the Studio origin while the rename ships.

Live: [studio.hosanna.live](https://studio.hosanna.live)  
Preview (`develop`): [dev.studio.hosanna.live](https://dev.studio.hosanna.live), Worker `studio-preview`  
Production (`main`): [studio.hosanna.live](https://studio.hosanna.live), Worker `studio`

## What Studio does

- Build the church **ChordPro song library**: create, edit, import, and export songs
- Organize songs in **folders** and **collections** (a song can sit in several collections)
- Plan **services**: date, title, song order, notes, announcements, and scripture cues
- Manage **teams**, roles, and permissions so the right people can edit or only view
- Work with the **agenda** for upcoming gatherings and responsibilities
- Recover deleted items from **trash**
- Run **organization** settings, onboarding, subscriptions, billing, and Logos AI
- Search and navigate with a **command palette**
- Install as a **PWA** and try it at `/demo` without registering

Studio is a static Vite frontend. It talks to the Hosanna API for all data; the API owns persistence, sync, and business rules.

## Local data and auth

- `@hosanna/workspace-data` over `@hosanna/replication` stores songs, folders, collections, services, and agenda events in IndexedDB.
- Replication runs push then pull on an interval, on `online`, and on local changes.
- Sessions and organizations come from the auth app (`VITE_AUTH_URL`). Suite chrome (App Switcher and AccountMenu) and personal settings come from `@hosanna/ui` and `@hosanna/auth`.
- Demo mode seeds a local-only database and keeps remote replication off.

## Stack

Preact, TypeScript, Vite, React Router, Tailwind CSS, Lucide, React Hook Form, Better Auth, PostHog, Ace editor, `@hosanna/chordpro`, and Atlassian pragmatic drag-and-drop.

```text
Hosanna Studio (Preact + Vite) --> Hosanna API (auth, sync, domain rules)
```

## Develop

```bash
pnpm --filter @hosanna/studio dev        # http://localhost:5173
pnpm --filter @hosanna/studio typecheck
pnpm --filter @hosanna/studio lint
pnpm --filter @hosanna/studio test
pnpm --filter @hosanna/studio build
```

Copy `apps/studio/.env.example` to `apps/studio/.env` and set:

- `VITE_API_URL`, for example `http://localhost:3000/api`
- `VITE_AUTH_URL`, for example `http://localhost:5174`
- `VITE_TURNSTILE_SITE_KEY` for the login captcha
- Optional PostHog keys; analytics only initialize in production unless `VITE_PUBLIC_POSTHOG_DEV=true`

## Deploy

```bash
pnpm turbo run build --filter=@hosanna/studio
pnpm --filter @hosanna/studio deploy:preview      # studio-preview / dev.studio.hosanna.live
pnpm --filter @hosanna/studio deploy:production   # studio / studio.hosanna.live
```

CI uses `.github/workflows/deploy.yml` and `.github/deploy-apps.json`: `develop` targets the GitHub `Preview` environment, `main` and `master` target `Production`.

## SEO

- `public/sitemap.xml` covers the demo, signup, and login pages.
- `public/robots.txt` allows those public pages and discourages crawling private `/:slug/*` workspaces.
- For Search Console, use a `hosanna.live` domain property and submit both the marketing and Studio sitemaps.

## Related

- Product site: https://hosanna.live
- Planning app: `apps/planning`
- Account and auth: `apps/auth`
- Mobile app: https://github.com/Apoll011/Hosanna
- ChordPro tooling: `packages/chordpro`

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Hosanna is licensed under AGPL-3.0-only. Churches may run and modify a copy under the license. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
