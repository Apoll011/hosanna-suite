# Hosanna architecture

Hosanna is a **local-first worship platform**: Studio maintains the song library, Planning runs the calendar and services, and both sync organization data through the API. Auth owns identity, organizations, and billing. The marketing site sits outside the data plane.

## Docs in this folder

| Doc                                                            | What it covers                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------- |
| [diagram.md](./diagram.md)                                     | Runtime, auth, replication, notification, and deploy diagrams |
| [clients.md](./clients.md)                                     | Studio, Planning, Flutter, marketing, and MCP clients         |
| [backend-internals.md](./backend-internals.md)                 | Express pipeline, route map, services, middleware             |
| [data-and-sync.md](./data-and-sync.md)                         | Local stores, replication protocol, trash, annotations        |
| [auth-and-billing.md](./auth-and-billing.md)                   | Better Auth, organizations, RBAC, Stripe, entitlements        |
| [suite-hub-and-preferences.md](./suite-hub-and-preferences.md) | Auth home, App Switcher, catalog API, personal settings       |
| [notifications.md](./notifications.md)                         | Unified inbox, push, and email dispatcher                     |
| [storage.md](./storage.md)                                     | Tenant-scoped object storage and media routes                 |
| [availability.md](./availability.md)                           | Member blockouts, planner warnings, conflict behavior         |
| [personal-calendar.md](./personal-calendar.md)                 | Member schedule in Auth and its scoped agenda endpoint        |
| [service-responsibilities.md](./service-responsibilities.md)   | Responsibility definitions, assignments, and coverage         |
| [feature-flags.md](./feature-flags.md)                         | PostHog feature flags and staged surface gating               |
| [ccli-reporting.md](./ccli-reporting.md)                       | Song usage capture and CSV export preparation                 |
| [dashboard-widgets.md](./dashboard-widgets.md)                 | Adding widgets to the shared dashboard engine                 |
| [external-integrations.md](./external-integrations.md)         | Supabase, Firebase, AI, YouTube, email, and payment services  |
| [data-erasure.md](./data-erasure.md)                           | Account and organization deletion flows and store coverage    |
| [mcp-domain-packs.md](./mcp-domain-packs.md)                   | MCP and Logos domains, tool calls, and expansion              |
| [metrics.md](./metrics.md)                                     | Source, test, and coverage metrics workflow                   |

Related:

- [MCP docs](../../apps/api/docs/mcp/README.md) cover tools, OAuth, and ChordPro skills.
- [openapi.md](../openapi.md) covers contract ownership and generation.

## Mental model

**Studio**, **Planning**, and the **Flutter app** keep organization data locally (IndexedDB or Drift/SQLite) and use the same `/api/replication/*` protocol on `apps/api`. Browser apps share `@hosanna/workspace-data` over `@hosanna/replication`; auth and organization membership use **Better Auth** (cookies or Bearer) from `apps/auth`. Writes that need a paid plan go through a **Stripe** subscription gate. Live collaboration for service notes and song annotations uses **Firestore** signals on top of Postgres. **MCP** and **Logos AI** mutate the same server domain and then trigger client sync. **@hosanna/chordpro** is the shared song format for Studio and the API; Flutter ports the same logic in Dart.

Server-side object files use **@hosanna/storage** behind a tenant-scoped, provider-independent API. S3 and S3-compatible buckets are configured at the adapter boundary; tests and local development can use the in-memory adapter. See [object storage](./storage.md).

## Product surfaces

```
hosanna.live          -> apps/saas        (@hosanna/saas)
blog.hosanna.live     -> separate blog repo (not in this monorepo)
auth.hosanna.live     -> apps/auth        (@hosanna/auth-app, identity + /home + account)
studio.hosanna.live   -> apps/studio      (@hosanna/studio, Music web app)
planning.hosanna.live -> apps/planning    (@hosanna/planning)
api.hosanna.live      -> apps/api         (@hosanna/api)
mobile / desktop      -> Flutter musician app (separate repo)
```

Studio and Planning are separate browser origins, so each keeps its own IndexedDB database and replication checkpoints even though they share the workspace schema.
