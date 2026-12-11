# Hosanna marketing site (hosanna.live)

> Part of the **hosanna-suite** monorepo (`apps/saas`). Brand assets live in `apps/saas/public`. See the [root README](../../README.md).

**Production:** [hosanna.live](https://hosanna.live), Cloudflare Worker `saas`, deployed from `main` or `master` through `.github/workflows/deploy.yml` (config: `.github/deploy-apps.json`, GitHub `Production` environment).

Marketing site for **Hosanna**, a ChordPro songbook and worship planning platform for churches (AGPL-3.0-only).

Musicians get a mobile songbook with transpose, capo, chord diagrams, metronome, auto-scroll, PDF export, AI chart import, and offline sync. Leaders get **Hosanna Studio** for the song library and service setlists, and **Hosanna Planning** for the church calendar, events, services, and availability.

- Site: https://hosanna.live
- Studio (Music): https://studio.hosanna.live
- Planning: https://planning.hosanna.live
- Account: https://auth.hosanna.live
- Mobile: https://github.com/Apoll011/Hosanna

The app is a public landing site built with TanStack Router and Vite. It holds no tenant data and does not call product APIs.

## What the product is

Hosanna is best described as:

> A church songbook app (ChordPro) with live-performance tools and a shared service planner.

Capabilities called out on the site:

- ChordPro song library with folders, collections, and search
- Service and setlist planning with team notes
- Per-musician transpose, capo, chord visibility, and font size
- Built-in metronome and auto-scroll
- Circle of fifths and guitar or piano chord diagrams
- Print-ready song PDF on mobile; service, songbook, and event print from Studio
- AI import from photo, gallery, or PDF to ChordPro
- Offline-first mobile sync
- Studio web dashboard for teams, roles, and agendas
- Planning calendar for services, events, and availability
- Open ChordPro import and export with no proprietary lock-in
- Portuguese, English, and Spanish

Hosanna combines stage tools (metronome, auto-scroll, PDF, ChordPro editor) with church team workflow (shared library, services, Studio, and Planning), rather than acting as a lyrics-only viewer.

## Site structure

| Route                | Content                                                   |
| -------------------- | --------------------------------------------------------- |
| `/`                  | Landing: features, how it works, pricing, FAQ, app stores |
| `/docs`              | Documentation hub grouped by topic                        |
| `/docs/chordpro`     | ChordPro reference for worship teams                      |
| `/about`             | Founders and story                                        |
| `/contact`           | Contact form                                              |
| `/privacy`, `/terms` | Localized legal markdown                                  |
| `/subprocessors`     | Hosanna Cloud providers and processing regions            |

Copy lives in `src/lib/i18n/locales/{pt,en,es}.ts`. SEO shells are `index.html` and `src/lib/seo.ts`.

### Documentation content

Docs are data, not routes. Add `src/docs/topics/<slug>.doc.ts` exporting `topic`, and the hub, sidebar, preload list, and `/docs/$slug` page pick it up. Content lives in Portuguese, English, and Spanish inside each topic module; shared UI copy lives under `docs.*` in the locale files. Reusable pieces are in `src/docs/types.ts`, `src/docs/registry.ts`, and `src/docs/components/`.

`/chordpro` redirects to `/docs/chordpro` for old links.

### Search Console and sitemaps

- Marketing: `https://hosanna.live/sitemap.xml`, also listed in `public/robots.txt`
- Studio: `https://studio.hosanna.live/sitemap.xml`, listed in this site's `robots.txt` so crawlers discover it
- In Search Console, use a `hosanna.live` domain property so both hosts are covered, then submit both sitemaps

## Develop

From the suite root:

```bash
pnpm install
pnpm --filter @hosanna/saas dev        # http://localhost:8080
```

Configure `VITE_DASHBOARD_URL`, `VITE_API_URL`, and optional PostHog keys in `apps/saas/.env`. See `.env.example`.

## Deploy

```bash
pnpm --filter @hosanna/saas build
pnpm --filter @hosanna/saas deploy:production
```

## Related apps

| Path                                           | Role                                |
| ---------------------------------------------- | ----------------------------------- |
| `apps/studio`                                  | Music web app                       |
| `apps/planning`                                | Planning workspace                  |
| `apps/auth`                                    | Identity and account                |
| `apps/api`                                     | REST, replication, storage, AI, MCP |
| [Hosanna](https://github.com/Apoll011/Hosanna) | Flutter musician app                |

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
