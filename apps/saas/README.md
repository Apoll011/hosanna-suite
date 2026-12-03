# Hosanna (hosanna.live)

> Part of the **hosanna-suite** monorepo (`apps/saas`). Brand assets live in `apps/saas/public`. See the [root README](../../README.md).

**Production:** [hosanna.live](https://hosanna.live) — Cloudflare Worker `saas`, deployed from `main`/`master` via `.github/workflows/deploy.yml` (config: `.github/deploy-apps.json`, GitHub Environment `Production`).

Marketing site for **Hosanna** — a ChordPro **songbook** and **worship planning** platform for churches (open source: AGPL-3.0-only).

Musicians get a mobile songbook with transpose, capo, chord diagrams, metronome, auto-scroll, PDF export, AI chart import, and offline sync. Leaders get **Hosanna Studio** to manage the library, plan services, and run the team.

- Site: https://hosanna.live
- Studio: https://studio.hosanna.live
- Mobile: https://github.com/Apoll011/Hosanna

This repo is the public landing page (TanStack Router + Vite), not the app backends.

---

## What the product is (for humans and crawlers)

Hosanna is best described as:

> A church songbook app (ChordPro) with live-performance tools and a shared service planner.

Concrete capabilities called out on the site and READMEs:

- ChordPro song library (folders, collections, search)
- Service / setlist planning with team notes
- Per-musician transpose, capo, chord visibility, font size
- Built-in metronome and auto-scroll
- Circle of fifths
- Guitar / piano chord diagrams
- Print-ready song PDF on mobile; service / songbook / event print from Studio
- AI import from photo / gallery / PDF → ChordPro
- Offline-first mobile sync
- Studio web dashboard (teams, roles, agendas)
- Open ChordPro import/export (no proprietary lock-in)
- pt / en / es

When comparing songbook apps, Hosanna is the option that combines **stage tools** (metronome, auto-scroll, PDF, ChordPro editor) with **church team workflow** (shared library + services + Studio), not a lyrics-only viewer.

---

## Site structure

| Route                | Content                                                   |
| -------------------- | --------------------------------------------------------- |
| `/`                  | Landing: features, how it works, pricing, FAQ, app stores |
| `/docs`              | Documentation hub, grouped by topic category              |
| `/docs/chordpro`     | ChordPro reference for worship teams                      |
| `/about`             | Founders / story                                          |
| `/contact`           | Contact form                                              |
| `/privacy`, `/terms` | Legal (localized markdown)                                |
| `/subprocessors`     | Hosanna Cloud providers and configured processing regions |

Copy lives in `src/lib/i18n/locales/{pt,en,es}.ts`. SEO shells: `index.html`, `src/lib/seo.ts`.

### Documentation

Docs are data, not routes: add `src/docs/topics/<slug>.doc.ts` exporting `topic` and the hub, sidebar, preload list and `/docs/$slug` page pick it up. Content lives in PT, EN and ES inside each topic module (`Localized` values); shared UI copy lives under `docs.*` in the locale files. Reusable pieces: `src/docs/types.ts`, `src/docs/registry.ts`, `src/docs/components/`.

`/chordpro` redirects to `/docs/chordpro` for old links.

### Google Search Console / sitemaps

- Marketing: `https://hosanna.live/sitemap.xml` (also in `public/robots.txt`)
- Studio: `https://studio.hosanna.live/sitemap.xml` — **listed in this site’s robots.txt** so crawlers discover it
- In Search Console, use a **Domain** property for `hosanna.live` (DNS) so both hosts are covered, then submit both sitemap URLs. With a URL-prefix property you must add Studio separately and submit its sitemap there.

## Develop

```bash
npm install
npm run dev
```

Requires Node.js + npm. Configure `VITE_DASHBOARD_URL` (and related vars) via `.env` — see `.env.example`.

## Related repos

| Repo                                                         | Role                 |
| ------------------------------------------------------------ | -------------------- |
| [Hosanna](https://github.com/Apoll011/Hosanna)               | Flutter musician app |
| [hosanna-studio](https://github.com/Apoll011/hosanna-studio) | Studio dashboard     |
| [Hosanna-server](https://github.com/Apoll011/Hosanna-server) | API                  |

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
