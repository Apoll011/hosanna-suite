# System diagrams

Current diagrams for the `hosanna-suite` monorepo. They describe the shipped web apps, the separate Flutter musician app, the shared packages, and the services the apps depend on.

## Runtime overview

```mermaid
flowchart TB
  subgraph WEB["Suite web apps"]
    SAAS["Marketing<br/>apps/saas<br/>hosanna.live"]
    STUDIO["Music (Studio)<br/>apps/studio<br/>studio.hosanna.live"]
    PLANNING["Planning<br/>apps/planning<br/>planning.hosanna.live"]
    AUTHAPP["Account and Auth<br/>apps/auth<br/>auth.hosanna.live"]
  end

  subgraph LOCAL["Client storage"]
    IDB_STUDIO[("Studio IndexedDB<br/>songs, folders, collections,<br/>services, agendaEvents")]
    IDB_PLANNING[("Planning IndexedDB<br/>services, agendaEvents,<br/>read-only song catalog")]
    COOKIE["Session and theme cookies<br/>.hosanna.live"]
  end

  subgraph SEPARATE["Separate repositories"]
    FLUTTER["Hosanna Musician<br/>Flutter, Riverpod, Drift"]
    BLOG["Hosanna blog<br/>Astro"]
  end

  subgraph SUITE["hosanna-suite monorepo"]
    API["apps/api<br/>api.hosanna.live<br/>Express, Prisma, MCP"]
    AUTHSERVER["apps/auth server routes<br/>Better Auth, notifications,<br/>billing, suite catalog, backup"]
    subgraph PACKAGES["Shared packages"]
      CHORDPRO["@hosanna/chordpro"]
      WORKSPACEDATA["@hosanna/workspace-data"]
      REPLICATION["@hosanna/replication"]
      DASHBOARD["@hosanna/dashboard"]
      CALENDAR["@hosanna/calendar"]
      PRINT["@hosanna/print"]
      UI["@hosanna/ui"]
      AUTHPKG["@hosanna/auth"]
      STORAGE["@hosanna/storage"]
      NOTIFICATIONS["@hosanna/notifications"]
      LOGOSAI["@hosanna/logos-ai"]
    end
  end

  subgraph DATA["Data plane"]
    PG[("PostgreSQL<br/>Supabase pooler and direct URL<br/>Prisma models, soft delete")]
    OBJECTS[("Object storage<br/>S3 compatible bucket<br/>avatars, church logos")]
    FIRESTORE[("Cloud Firestore<br/>annotation docs, note pings")]
    REDIS[("Redis or in-memory cache<br/>rate limits, secondary storage")]
  end

  subgraph EXTERNAL["External services"]
    OAUTH["Google OAuth"]
    TURNSTILE["Cloudflare Turnstile"]
    STRIPE["Stripe<br/>subscriptions, portal, webhooks"]
    RESEND["Resend<br/>transactional email"]
    FCM["Firebase Cloud Messaging"]
    LLM["LLM providers<br/>BYOK via Vercel AI SDK"]
    YOUTUBE["YouTube Data API"]
    SEARCH["MusicBrainz, web search"]
    SCRAPERS["Cifra Club, Ultimate Guitar"]
    POSTHOG["PostHog"]
    AI_CLIENTS["MCP clients<br/>Claude, ChatGPT, Cursor"]
  end

  SAAS -->|"signup and login CTAs"| AUTHAPP
  SAAS -->|"footer link"| BLOG
  STUDIO -->|"cookies"| AUTHSERVER
  PLANNING -->|"cookies"| AUTHSERVER
  STUDIO -->|"REST, replication, AI, backup"| API
  PLANNING -->|"REST, replication, AI"| API
  FLUTTER -->|"cookies and Bearer"| AUTHSERVER
  FLUTTER -->|"pull-first replication"| API
  AI_CLIENTS -->|"OAuth consent in auth"| AUTHAPP
  AI_CLIENTS -->|"POST /mcp"| API

  STUDIO <--> IDB_STUDIO
  PLANNING <--> IDB_PLANNING
  AUTHAPP -.-> COOKIE
  STUDIO -.-> COOKIE
  PLANNING -.-> COOKIE

  IDB_STUDIO <-->|"push and pull"| API
  IDB_PLANNING <-->|"push and pull"| API

  STUDIO --> CHORDPRO
  PLANNING --> DASHBOARD
  PLANNING --> CALENDAR
  PLANNING --> PRINT
  STUDIO --> WORKSPACEDATA
  PLANNING --> WORKSPACEDATA
  WORKSPACEDATA --> REPLICATION
  STUDIO --> UI
  PLANNING --> UI
  AUTHAPP --> UI
  AUTHSERVER --> AUTHPKG
  API --> AUTHPKG

  API --> PG
  AUTHSERVER --> PG
  API --> OBJECTS
  AUTHSERVER --> OBJECTS
  API --> FIRESTORE
  API --> REDIS
  AUTHSERVER --> REDIS

  AUTHSERVER --> OAUTH
  AUTHSERVER --> TURNSTILE
  AUTHSERVER --> STRIPE
  AUTHSERVER --> RESEND
  AUTHSERVER --> FCM
  AUTHSERVER --> NOTIFICATIONS
  API --> NOTIFICATIONS
  API --> LLM
  API --> LOGOSAI
  API --> YOUTUBE
  API --> SEARCH
  API --> SCRAPERS
  STUDIO --> POSTHOG
  PLANNING --> POSTHOG
  FCM -->|"push"| FLUTTER
```

## Auth, catalog, and session bootstrap

```mermaid
sequenceDiagram
  participant U as User
  participant APP as Studio or Planning
  participant AUTH as apps/auth
  participant API as apps/api
  participant PG as Postgres

  U->>APP: Open the app
  APP->>AUTH: GET /api/auth/get-session (cookies)
  AUTH->>PG: session, user, organization, member role
  AUTH-->>APP: session payload
  APP->>AUTH: GET /api/suite/apps (session gated)
  AUTH-->>APP: catalog with live and coming-soon apps
  APP->>API: GET /api/billing/entitlement
  API->>AUTH: validate session with shared factory
  API-->>APP: plan and subscription state
  APP->>APP: open the organization scoped local database
  APP->>API: POST /api/replication/{collection}/pull
```

## Local-first replication

```mermaid
sequenceDiagram
  participant APP as Studio or Planning
  participant IDB as IndexedDB
  participant API as apps/api
  participant PG as Postgres

  APP->>IDB: read the local collection
  APP->>API: POST /replication/{collection}/pull { checkpoint, orgId }
  API->>PG: changes since checkpoint, tombstones included
  API-->>APP: documents and new checkpoint
  APP->>IDB: apply documents, update checkpoint

  APP->>IDB: collect dirty rows
  APP->>API: POST /replication/{collection}/push { rows }
  API->>PG: optimistic lock on updatedAt
  alt accepted
    API-->>APP: master documents
    APP->>IDB: mark clean and apply server values
  else conflict
    API-->>APP: server documents
    APP->>IDB: keep local copy for the editor to resolve
  end

  Note over APP,API: Studio syncs songs, folders, collections, services, and agenda events.<br/>Planning syncs services and agenda events, plus a read-only song catalog.
```

Planning also uses the local database for its dashboard, services list, and calendar, so counts and rows follow workspace switches and mutations without refetching each record.

## Live annotations and notes

```mermaid
sequenceDiagram
  participant C as Studio or Flutter
  participant API as apps/api
  participant PG as Postgres
  participant FS as Firestore

  C->>API: PUT annotation or service note
  API->>PG: persist payload
  API->>FS: write metadata or inline canvas signal
  FS-->>C: snapshot or ping
  C->>API: GET payload when Firestore stores metadata only
  API-->>C: canvas bytes from Postgres
```

Small canvases are inlined in the Firestore document. Large canvases stay in Postgres (`ServiceSongAnnotation`) and clients load bytes through the API. Team text notes stay in Postgres, with only a small Firestore ping for presence.

## Notifications

```mermaid
flowchart LR
  STUDIO["Studio"] --> DISPATCH["apps/auth<br/>POST /api/notifications"]
  PLANNING["Planning"] --> DISPATCH
  FLUTTER["Flutter"] --> DISPATCH
  AUTHUI["Auth UI"] --> DISPATCH
  STRIPE["Stripe webhooks"] --> DISPATCH
  CRON["Agenda reminder cron<br/>apps/auth"] --> DISPATCH
  API["apps/api domain events"] --> DISPATCH

  DISPATCH --> INBOX[("Notification rows<br/>Postgres")]
  DISPATCH --> FCM["Firebase Cloud Messaging"]
  DISPATCH --> EMAIL["Resend"]
  INBOX --> CLIENT["Inbox bell in suite apps"]
  FCM --> CLIENT
  EMAIL --> CLIENT
```

## Suite hub and App Switcher

```mermaid
flowchart LR
  USER([Signed-in user]) --> HOME["auth.hosanna.live/home"]
  USER --> SWITCHER["App Switcher"]
  HOME --> CATALOG["GET /api/suite/apps"]
  SWITCHER --> CATALOG
  CATALOG --> REGISTRY["SUITE_APP_REGISTRY<br/>apps/auth, music, planning,<br/>presenter, community, finance"]
  HOME --> DASH["Dashboard engine<br/>@hosanna/dashboard"]
  DASH --> WIDGETS["Auth and Planning widgets"]
  HOME --> PREFS["Personal settings<br/>theme, language, apps.* scopes"]
  PREFS --> META[("user.metadata")]
  PREFS --> LS["localStorage per origin"]
  REGISTRY --> LINKS["Studio, Planning, and future app URLs"]
```

## Deployment topology

```mermaid
flowchart LR
  subgraph CF["Cloudflare"]
    SAAS_W["Worker saas<br/>hosanna.live"]
    STUDIO_W["Worker studio<br/>studio.hosanna.live"]
    PLANNING_W["Worker planning<br/>planning.hosanna.live"]
  end

  subgraph VERCEL["Vercel"]
    AUTH_V["apps/auth<br/>auth.hosanna.live"]
    API_V["apps/api<br/>api.hosanna.live"]
  end

  subgraph MANAGED["Managed data"]
    SUPA[("Supabase Postgres and Storage")]
    FIREBASE[("Firebase FCM and Firestore")]
    UPSTASH[("Redis provider")]
  end

  CF --> VERCEL
  VERCEL --> MANAGED
```

CI uses `.github/workflows/deploy.yml` with `.github/deploy-apps.json`: `develop` targets the `Preview` environment and `main` or `master` targets `Production`. The API and auth app run as Vercel projects rooted at `apps/api` and `apps/auth`.
