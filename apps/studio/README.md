# Hosanna Studio

Part of the **hosanna-suite** monorepo (`apps/studio`). See the [root README](../../README.md), [architecture docs](../../docs/architecture/README.md), and the product site at [hosanna.live](https://hosanna.live).

**Hosanna Studio** is the Music web app and PWA for the Hosanna suite. It manages ChordPro song libraries and collaborates with the [Hosanna mobile app](https://github.com/Apoll011/Hosanna) and the Planning workspace.

- Production: [studio.hosanna.live](https://studio.hosanna.live)
- Preview (`develop`): [dev.studio.hosanna.live](https://dev.studio.hosanna.live)

## What Studio does

- Create and edit ChordPro songs with an Ace-based editor, preview, and diff review for AI proposals.
- Import songs and sheet music, and export PDFs when permissions allow.
- Organize songs in nested folders and collections.
- Recover deleted items from trash, adjust app settings, and view library analytics.
- Use the shared command palette, suite chrome, and Logos AI assistant.
- Run the deterministic demo at `/demo` without registering.

Studio is a static Vite frontend. It talks to the Hosanna API for persistence, sync, and domain rules; it does not include Planning services, events, availability, or team administration.

## Routes

- External auth redirects: `/login`, `/register`, `/new`, `/onboarding`, and related auth and account paths.
- Protected workspace: `/:slug/folders`, `/:slug/songs`, `/:slug/songs/:id`, `/:slug/collections`, `/:slug/collections/:id`, `/:slug/trash`, `/:slug/settings`, and `/:slug/analytics`.
- Public demo: `/demo`, which seeds the shared demo workspace with `{ app: "studio" }`, supports `?keep=1`, and redirects to `/${DEMO_ORG_SLUG}/folders` unless `redirect` is provided.

## Local data and auth

- `@hosanna/workspace-data` over `@hosanna/replication` stores the Studio collections in IndexedDB: songs, folders, and collections.
- Replication runs push then pull on an interval, on `online`, and on local changes.
- Sessions and organizations come from the auth app (`VITE_AUTH_URL`). Suite chrome and personal settings come from `@hosanna/ui` and `@hosanna/auth`.
- Demo mode seeds a local-only database and keeps remote replication off. Browser storage is origin-scoped, so each app keeps its own demo copy.

## Stack

Preact, TypeScript, Vite, React Router, Tailwind CSS, Lucide, Ace editor, `@hosanna/chordpro`, `@hosanna/workspace-data`, `@hosanna/replication`, `@hosanna/logos-ai`, `@hosanna/print`, and `@hosanna/analytics`.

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
- Optional PostHog keys (`VITE_PUBLIC_POSTHOG_KEY`, `VITE_PUBLIC_POSTHOG_HOST`, `VITE_PUBLIC_POSTHOG_DEV`)

Analytics only initialize in production unless `VITE_PUBLIC_POSTHOG_DEV=true`.

## PWA and SEO

- `vite-plugin-pwa` generates the manifest and service worker during `pnpm build`; updates use the prompt flow.
- `public/sitemap.xml` lists the landing page, `/demo`, `/new`, `/register`, and `/login`.
- `public/robots.txt` allows those public pages and marks workspace routes private.

## Deploy

```bash
pnpm --filter @hosanna/studio build
pnpm --filter @hosanna/studio deploy:preview
pnpm --filter @hosanna/studio deploy:production
```

CI deploys through `.github/workflows/deploy.yml` and `.github/deploy-apps.json`: `develop` publishes the preview to `dev.studio.hosanna.live`, and `main` or `master` publishes production to `studio.hosanna.live` on the Cloudflare Worker.

## Related

- Product site: https://hosanna.live
- Planning app: `apps/planning`
- Account and auth: `apps/auth`
- Mobile app: https://github.com/Apoll011/Hosanna
- ChordPro tooling: `packages/chordpro`

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Hosanna is licensed under AGPL-3.0-only. Churches may run and modify a copy under the license. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
