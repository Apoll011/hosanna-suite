# External integrations

Everything outside the Hosanna repos that the product depends on.

## Data and storage

| Service                       | Used for                                                                                                | Config                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Supabase Postgres**         | Primary DB via Prisma (`DATABASE_URL` pooler, `DIRECT_URL` migrations)                                  | `.env`                                                                                                  |
| **Supabase Storage (S3 API)** | Auth profile avatars and church logos through `@hosanna/storage`; private `hosanna-assets` bucket       | `STORAGE_PROVIDER=s3` + S3 endpoint, region, and access keys on **auth**                                |
| **Firebase Cloud Messaging**  | Push via auth-hosted dispatcher; FIDs in `PushDevice` (legacy registration tokens remain accepted)      | `FCM_*` on **auth** Vercel                                                                              |
| **Cloud Firestore**           | Realtime signals: `services/{id}/realtime/notes`, `services/{id}/annotations/{songId}`                  | Same Firebase project; see [data-and-sync.md](../core/data-and-sync.md#annotations-and-notes-live-path) |
| **PLVictor Bible API**        | Planning Bible translations, book catalogue, and chapter text through authenticated `/api/bible` routes | `PLVICTOR_BIBLE_API_KEY` on the API Vercel project (Preview and Production); server-side only           |

For local development you can point `DATABASE_URL` / `DIRECT_URL` at any Postgres
instance (local install or a Supabase project).

## Auth and fraud

| Service                          | Used for                                                         |
| -------------------------------- | ---------------------------------------------------------------- |
| **Google OAuth**                 | Social sign-in (Auth, Studio, Planning, Flutter native ID token) |
| **Cloudflare Turnstile**         | Captcha on email auth; Studio hosts captcha page                 |
| **Better Auth Infra (sentinel)** | Challenge / bot hardening                                        |
| **Have I Been Pwned**            | Password breach checks                                           |

## Billing and email

| Service    | Used for                                                    |
| ---------- | ----------------------------------------------------------- |
| **Stripe** | Org `cloud` subscriptions, trial, Customer Portal, webhooks |
| **Resend** | Auth, org, billing transactional email                      |

## AI and enrichment

| Service                                    | Used for                                                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| **OpenAI / Anthropic / Google / DeepSeek** | Org BYOK via Vercel AI SDK (`/api/ai/chat` + MCP tools). Keys encrypted at rest (`AI_SETTINGS_ENCRYPTION_KEY`) |
| **DeepSeek balance API**                   | `/api/ai/billing` when provider is DeepSeek                                                                    |
| **YouTube Data API v3**                    | Duration lookup, MCP metadata / `{youtube: …}` directives (`YOUTUBE_API_KEY`)                                  |
| **MusicBrainz**                            | MCP metadata fallback                                                                                          |
| **DuckDuckGo / DeepSeek web search**       | MCP / AI web search when YouTube key missing or for general search                                             |
| **Cifra Club / Ultimate Guitar**           | `/api/cifra` scrape → ChordPro-ish import                                                                      |

## Analytics and deploy

| Service                | Used for                                                                   |
| ---------------------- | -------------------------------------------------------------------------- |
| **PostHog**            | Auth, Studio, Planning, and Marketing analytics (consent-gated)            |
| **Vercel**             | API (Fluid) + cron; Auth hosting; app SPA hosting                          |
| **Cloudflare Workers** | Studio, Planning, and Marketing (SSR Worker + assets, Wrangler); Turnstile |
| **Web3Forms**          | Marketing contact form submission                                          |
| **Vercel Analytics**   | Legacy marketing analytics (removed with the TanStack Start site)          |
| **Netlify**            | Alternate blog deploy target                                               |
| **Google Tag Manager** | Blog, wired via `astro-gtm-lite`, disabled until a real GTM id is set      |

## Client → external (not via API)

Some SDKs talk to vendors directly from the device/browser:

- Flutter / Studio / Planning → **Firebase** (messaging / Firestore listeners)
- Flutter → **Google Sign-In** (native) then exchanges ID token with Better Auth
- Auth, Studio, and Planning → **PostHog** (after consent)
- Marketing → **PostHog** (after consent), **Web3Forms** (contact form), Google Fonts

Auth owns: Stripe webhooks (via Better Auth), Resend, FCM _send_ (unified notifications). The API still owns: Firestore _writes_ for annotations/notes signals, LLM calls, YouTube server-side, scraper calls, and PLVictor Bible API requests. Planning talks only to the Hosanna API proxy `/api/bible`; the PLVictor token never reaches the browser or a `VITE_*` variable.

## Shared library (internal package, external publish)

`@hosanna/chordpro` is published to npm and consumed by Studio and this server. It is not a third-party SaaS, but it is a **cross-repo dependency** versioned separately from the apps.

## Secrets checklist (high level)

See `.env.example` for the full list. Groups:

- Database connection
- S3-compatible storage credentials (Auth)
- Better Auth secret + Google OAuth
- Stripe keys + webhook secret
- Resend + `EMAIL_FROM`
- Firebase service account
- PLVictor Bible API token (API server only)
- `CRON_SECRET`
- `AI_SETTINGS_ENCRYPTION_KEY`
- Optional `YOUTUBE_API_KEY`, `MCP_RESOURCE_URL`, `STUDIO_URL`, `PUBLIC_APP_URL`
