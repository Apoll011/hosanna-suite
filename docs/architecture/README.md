# Hosanna Architecture

Hosanna is a **local-first worship planning platform**: churches organize songs and services in **Studio**, musicians use them offline in the **Flutter app**, and both sync through this **API**. Marketing sites sit outside the data plane.

## Docs in this folder

| Doc                                                            | What it covers                                                                 |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [system-overview.md](./system-overview.md)                     | Entire ecosystem: repos, domains, who talks to whom                            |
| [diagram.md](./diagram.md)                                     | Full Mermaid system diagram + sync sequence                                    |
| [clients.md](./clients.md)                                     | Studio, Flutter, marketing, MCP clients                                        |
| [backend-internals.md](./backend-internals.md)                 | Express routes, services, middleware, Prisma                                   |
| [data-and-sync.md](./data-and-sync.md)                         | Local stores, RxDB-style replication, trash                                    |
| [auth-and-billing.md](./auth-and-billing.md)                   | Better Auth, RBAC, Stripe, entitlements                                        |
| [data-erasure.md](./data-erasure.md)                           | Current deletion paths and the planned account / organization erasure workflow |
| [suite-hub-and-preferences.md](./suite-hub-and-preferences.md) | Auth home, App Switcher, catalog API, personal settings + app scopes           |
| [notifications.md](./notifications.md)                         | Unified inbox / push / email dispatcher (auth-hosted)                          |
| [availability.md](./availability.md)                           | Member blockouts, planner warnings, and conflict notifications                 |
| [ccli-reporting.md](./ccli-reporting.md)                       | CCLI usage capture, monthly review, and CSV preparation export                 |
| [personal-calendar.md](./personal-calendar.md)                 | Member-facing schedule in Auth and its scoped agenda endpoint                  |
| [metrics.md](./metrics.md)                                     | Monorepo LOC, testing evidence, coverage reports, and CLI workflow             |
| [external-integrations.md](./external-integrations.md)         | Supabase, Firebase, AI, YouTube, email, …                                      |
| [mcp-domain-packs.md](./mcp-domain-packs.md)                   | MCP + Logos domains: how tool calls work, how to expand                        |
| [improvements.md](./improvements.md)                           | Bugs, TODOs, tech debt, and suggested fixes                                    |
| [deploy-report.md](./deploy-report.md)                         | Vercel / Cloudflare / Supabase / Firebase checklist                            |

Related (outside this folder):

- [MCP docs](../../apps/api/docs/mcp/README.md) — MCP tools, OAuth, ChordPro skills
- [ANNOTATIONS_FIREBASE.md](../ANNOTATIONS_FIREBASE.md) — Firestore annotation paths

## Mental model (one paragraph)

**Studio**, **Planning**, and **Flutter** keep organization data locally (IndexedDB / Drift) and use the same `/api/replication/*` protocol on **Hosanna-server**. Browser apps use `@hosanna/workspace-data` over `@hosanna/replication`; auth and org membership use **Better Auth** (cookies or Bearer). Writes that need a paid plan go through a **Stripe** subscription gate. Live collaboration for service notes and song annotations uses **Firestore** signals on top of Postgres. **MCP** and **Logos AI** mutate the same server domain and then kick client sync. **@hosanna/chordpro** is the shared song format for Studio and the API; Flutter ports the same logic in Dart.

Server-side object files use **@hosanna/storage** behind a tenant-scoped provider-independent API. S3 and S3-compatible buckets are configured at the adapter boundary; local tests and development can use its in-memory adapter. See [object storage](./storage.md).

## Product surfaces

```
hosanna.live          → apps/saas        (@hosanna/saas)
blog.hosanna.live     → separate blog repo (not in this monorepo)
auth.hosanna.live     → apps/auth        (identity, /home hub, suite catalog, billing)
studio.hosanna.live   → apps/studio      (@hosanna/studio)
Planning              → apps/planning    (@hosanna/planning)
api.hosanna.live      → apps/api         (@hosanna/api)
mobile / desktop      → Flutter musician app (separate repo)
```
