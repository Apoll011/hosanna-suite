# Hosanna marketing site (hosanna.live)

> Part of the **hosanna-suite** monorepo (`apps/saas`). Brand assets live in `apps/saas/public`. See the [root README](../../README.md).

**Production:** [hosanna.live](https://hosanna.live), Cloudflare Worker `hosanna-saas`, deployed from `main` or `master` through `.github/workflows/deploy.yml` (config: `.github/deploy-apps.json`, GitHub `Production` environment).

Marketing site for the Hosanna suite: Account, Music (Studio), Planning, Presenter, Community and Finance for churches (AGPL-3.0-only).

- Site: https://hosanna.live
- Music (Studio): https://studio.hosanna.live
- Planning: https://planning.hosanna.live
- Account: https://auth.hosanna.live
- Mobile: https://github.com/Apoll011/Hosanna

The app is a public marketing site built with TanStack Start, TanStack Router, React 19, Tailwind CSS v4 and Vite, rendered by a Nitro Cloudflare Worker. It holds no tenant data and does not call product APIs beyond the public pricing endpoint.

## Site structure

| Route                  | Content                                                                      |
| ---------------------- | ---------------------------------------------------------------------------- |
| `/`                    | Landing: suite overview, workflows, app showcases, FAQ, CTA                  |
| `/products/$productId` | Product pages for Account, Music, Planning, Presenter, Community and Finance |
| `/solutions`           | Solutions by role                                                            |
| `/solutions/$role`     | Role-specific solutions page                                                 |
| `/pricing`             | Plan details, monthly and annual pricing, FAQ                                |
| `/about`               | Story, principles, open source                                               |
| `/contact`             | Contact form                                                                 |
| `/docs`                | Documentation hub                                                            |
| `/docs/$slug`          | Documentation topics, including ChordPro                                     |
| `/privacy`, `/terms`   | Localized legal markdown                                                     |
| `/subprocessors`       | Hosanna Cloud providers and processing regions                               |

`/chordpro` redirects to `/docs/chordpro` for old links.

Marketing copy lives in `src/i18n/{pt,en,es}.ts` and `src/i18n/sections/`. The app uses the shared `@hosanna/i18n` language model, `@hosanna/auth` personal settings for language and theme, `@hosanna/ui` hooks and styles, and `@hosanna/analytics` consent and PostHog helpers. Locale cookies and `localStorage` use the `hosanna_lang` key so the server can render the right language on first paint.

### Documentation content

Docs are data, not routes. Add `src/docs/topics/<slug>.doc.ts` exporting `topic`, and the hub, sidebar, preload list, and `/docs/$slug` page pick it up. Content lives in Portuguese, English, and Spanish inside each topic module; shared UI copy lives under `docs.*` in the locale files. Reusable pieces are in `src/docs/types.ts`, `src/docs/registry.ts`, and `src/docs/components/`.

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

Configure `VITE_DASHBOARD_URL`, `VITE_AUTH_URL`, `VITE_API_URL`, and optional PostHog keys in `apps/saas/.env`. See `.env.example`.

## Deploy

```bash
pnpm --filter @hosanna/saas build
pnpm --filter @hosanna/saas deploy:production
```

The build produces the Worker entry in `.output/server/index.mjs` and static assets in `.output/public`. `wrangler.jsonc` points Cloudflare at both.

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
