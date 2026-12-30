# Hosanna marketing site (hosanna.live)

Part of the **hosanna-suite** monorepo (`apps/saas`). See the [root README](../../README.md).

Public marketing site for the Hosanna suite, built with TanStack Start, TanStack Router, React 19, Tailwind CSS v4, Vite, and a Nitro Cloudflare Worker. It holds no tenant data and only calls the public pricing endpoint and submits the contact form.

- Site: https://hosanna.live
- Account: https://auth.hosanna.live
- Music (Studio): https://studio.hosanna.live
- Planning: https://planning.hosanna.live
- Mobile: https://github.com/Apoll011/Hosanna

## Products

Account, Music, and Planning are live. Presenter, Community, and Finance are marked `soon`. Each product page is served from `/products/$productId`.

## Site structure

| Route                        | Content                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| `/`                          | Landing: suite overview, workflows, app showcases, FAQ, CTA               |
| `/products/$productId`       | Product pages for Account, Music, Planning, Presenter, Community, Finance |
| `/solutions`                 | Solutions by role                                                         |
| `/solutions/$role`           | Role-specific solutions page                                              |
| `/pricing`                   | Plan details, monthly and annual pricing, FAQ                             |
| `/about`                     | Story, principles, open source                                            |
| `/contact`                   | Contact form                                                              |
| `/docs`                      | Documentation hub                                                         |
| `/docs/$slug`                | Documentation topics, including ChordPro                                  |
| `/privacy`, `/terms`, `/dpa` | Legal pages                                                               |

`/chordpro` redirects to `/docs/chordpro`.

Marketing copy lives in `src/i18n/{pt,en,es}.ts` and `src/i18n/sections/`. The app uses `@hosanna/i18n`, `@hosanna/auth` personal settings for language and theme, `@hosanna/ui`, and `@hosanna/analytics`. Locale cookies and `localStorage` use the `hosanna_lang` key so the server renders the right language on first paint.

## Documentation content

Docs are data. Add `src/docs/topics/<slug>.doc.ts` exporting `topic`, and the docs hub, sidebar, preload list, and `/docs/$slug` page pick it up. Content lives in Portuguese, English, and Spanish inside each topic module; shared UI copy lives under `docs.*` in the locale files. Reusable types, registry code, and components are in `src/docs/`.

SEO files live in `public/sitemap.xml` and `public/robots.txt`.

## Develop

```bash
pnpm install
pnpm --filter @hosanna/saas dev        # http://localhost:8080
pnpm --filter @hosanna/saas test
```

Configure `VITE_DASHBOARD_URL`, `VITE_AUTH_URL`, `VITE_API_URL`, and optional PostHog keys (`VITE_PUBLIC_POSTHOG_KEY`, `VITE_PUBLIC_POSTHOG_HOST`, `VITE_PUBLIC_POSTHOG_DEV`) in `apps/saas/.env`. See `.env.example`.

## Deploy

The build produces the Worker entry in `.output/server/index.mjs` and static assets in `.output/public`; `wrangler.jsonc` points Cloudflare at both.

```bash
pnpm --filter @hosanna/saas build
pnpm --filter @hosanna/saas deploy:production
```

CI deploys through `.github/workflows/deploy.yml` and `.github/deploy-apps.json`: `develop` targets the dev deployment at `dev.previews.hosanna.live`, and `main` or `master` targets production at `hosanna.live`.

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
