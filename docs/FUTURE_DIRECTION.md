# Hosanna product direction

## 1. What the suite is

Hosanna is a modular church platform: focused apps that share one account system, one church database, a post-login home on the auth site, and a Google-style App Switcher on every app.

```mermaid
flowchart TD
    subgraph Platform["Platform core"]
        Auth["Account and SSO (Better Auth)"]
        Org["Multi-tenant church database"]
        Hub["Auth home dashboard and App Switcher"]
        Notif["Notification API"]
    end

    Platform --> Music["Music (Studio) - live"]
    Platform --> Planning["Planning - live"]
    Platform --> Musician["Musician mobile - live"]
    Platform -.-> Presenter["Presenter - coming soon"]
    Platform -.-> Community["Community - coming soon"]
    Platform -.-> Finance["Finance - coming soon"]
    Community -.-> Connect["Connect member experience"]
    Community -.-> TV["Hosanna TV"]
```

The suite should stay open and practical for churches of every size. Branding work covers a primary logo and a distinct mark per app; commercial direction lives in [business/business-model.md](./business/business-model.md).

## 2. What ships today

| Surface                     | Status                          | Mission                                                                                                             |
| --------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Account (Auth)**          | Live at `auth.hosanna.live`     | Identity, organizations, invitations, roles, billing, notifications, account center, suite home dashboard, switcher. |
| **Music (Studio)**          | Live at `studio.hosanna.live`   | ChordPro library, folders, collections, service setlists, teams, organization settings, Logos AI, MCP consent.       |
| **Planning**                | Live at `planning.hosanna.live` | Dashboard, calendar, events, services, availability, responsibilities, analytics, printing, trash.                   |
| **API**                     | Live at `api.hosanna.live`      | REST domain endpoints, replication, storage, AI, MCP.                                                                |
| **Hosanna Musician**        | Separate Flutter repo           | Stage charts, transpose, capo, metronome, auto-scroll, chord diagrams, offline sync, annotations.                    |

Presenter, Community (the staff web app plus the Connect member experience and Hosanna TV), and Finance are registered in the suite catalog as coming soon. Missions, Outreach, and Governance are exploratory proposals and are not in the suite catalog.

## 3. App-specific direction

Product direction for each app lives under [`app/`](./app/):

- Overview: [Hosanna](./app/hosanna.md)
- Suite apps: [Music](./app/music.md), [Planning](./app/planning.md), [Presenter](./app/presenter.md), [Community](./app/community.md), [Finance](./app/finance.md)
- Exploratory proposals: [Missions](./app/missions.md), [Outreach](./app/outreach.md), [Governance](./app/governance.md)

## 4. Platform core

Shared foundation so the suite feels like one product.

```mermaid
flowchart TD
    User([User]) --> AuthHome["auth.hosanna.live/home"]
    User --> Switcher["App Switcher"]
    AuthHome --> Music[Music]
    AuthHome --> Planning[Planning]
    AuthHome --> Presenter[Presenter]
    AuthHome --> Community[Community]
    AuthHome --> Finance[Finance]
    Switcher --> Music
    Switcher --> Planning
    Switcher --> Presenter
    Switcher --> Community
    Switcher --> Finance

    subgraph Shared["Shared core"]
        Auth[Better Auth / SSO]
        Tenant[Organization tenancy]
        RBAC[Roles and invites]
        Notif[Notification API]
        UI["@hosanna/ui"]
        Dashboard["@hosanna/dashboard"]
    end

    Music & Planning & Presenter & Community & Finance --> Auth
    Music & Planning & Presenter & Community & Finance --> Tenant
    Music & Planning & Presenter & Community & Finance --> RBAC
    Music & Planning & Presenter & Community & Finance --> Notif
```

### 4.1 Auth home and App Switcher

Post-login **home** lives on the auth site at `auth.hosanna.live/home`, not a separate suite app. It is an organization-scoped widget dashboard with an app launcher and favorites. Organization switching lives in the AccountMenu, not the header.

The product list comes from `GET /api/suite/apps`, backed by `SUITE_APP_REGISTRY` in `@hosanna/auth`. The catalog exposes live and coming-soon apps, URLs, logos, accents, and i18n keys; clients must not hardcode the product list. The shared **App Switcher**, AccountMenu, InboxButton, and dashboard engine live in `@hosanna/ui` and `@hosanna/dashboard`. Switcher and product-label strings live in `@hosanna/i18n` (`suite.*`).

**Shipped today:** catalog registry plus `/api/suite/apps`, the home widget dashboard with saved layouts and favorites, App Switcher and AccountMenu in `@hosanna/ui`, and cross-app personal settings (`theme`, `language`, and per-app scopes under `apps.<id>` in `user.metadata`). Implementation notes: [architecture/platform/suite-hub-and-preferences.md](architecture/platform/suite-hub-and-preferences.md).

### 4.2 Auth and roles

Better Auth remains the identity layer. Roles are a single additive list stored on `member.role` and `invitation.role`; each role carries one area of responsibility and the effective permission set is the union. General roles are `owner`, `org.admin`, `org.member` (read-only baseline), `org.member-viewer`, and `org.inviter`, alongside area roles for `music.*`, `planning.*`, `team.*`, and `platform.*`. Invites default to `org.member`, owner is exclusive, and organization hooks protect the last member manager, guard invitation escalation, and record role-change audits. See [architecture/platform/auth-and-billing.md](architecture/platform/auth-and-billing.md).

### 4.3 Notifications

Hosanna has one unified multi-channel notification dispatcher hosted on the auth app. Producers (Studio, Planning, Auth, Flutter, Stripe hooks, agenda cron, and API domain events through signed internal dispatch) call one API; delivery fans out to inbox, push (FCM), and email (Resend) according to type defaults, user preferences, and quiet hours, with per-channel delivery audit rows. No single product owns the pipe. Later channels such as WhatsApp or SMS belong in the same dispatcher. See [architecture/platform/notifications.md](architecture/platform/notifications.md).

### 4.4 Monorepo shape

```text
suite/
├── apps/
│   ├── studio/                 # Music web app
│   ├── planning/               # Calendar, events, services
│   ├── auth/                   # Identity, suite home, account center
│   ├── api/                    # REST, replication, storage, AI, MCP
│   └── saas/                   # Marketing
├── packages/
│   ├── analytics/
│   ├── auth/
│   ├── cache/
│   ├── calendar/
│   ├── chordpro/
│   ├── config/
│   ├── dashboard/
│   ├── db/
│   ├── demo/
│   ├── i18n/
│   ├── logos-ai/
│   ├── metrics/
│   ├── notifications/
│   ├── print/
│   ├── replication/
│   ├── storage/
│   ├── types/
│   ├── ui/
│   └── workspace-data/
├── package.json
└── turbo.json
```

The Flutter Musician app lives in its own repository. Planned Presenter clients (the Tauri Operator and Confidence web companion) and the Connect and Hosanna TV experiences are not in this monorepo yet. `packages/presenter-core` may later carry the shared service-run model, slide plugins, hitch protocol, and canvas.

## 5. Mobile and congregation clients

Congregation-facing software is separated by job: stage tools for musicians, a member experience paired with Community, and a TV-first media app. None of them is a second admin console.

```mermaid
flowchart TD
    subgraph MusicianApp["Hosanna Musician"]
        M1[Stage charts and transpose]
        M2[Metronome, scroll, capo]
        M3[YouTube play when linked]
        M4[Offline stage sync]
        M5[Hitch-sync follow and unlock]
    end

    subgraph ConnectApp["Hosanna Connect"]
        C1[Feed and announcements]
        C2[Content, sermons, courses and resources]
        C3[Event registration]
        C4[Forms, prayer requests and prayer wall]
        C5[Check-in and member pass]
        C6[Giving and tithes]
        C7[Schedule accept and decline]
    end

    subgraph TVApp["Hosanna TV"]
        T1[Sermons and series]
        T2[Live services]
        T3[Video courses and resources]
        T4[TV, tablet and mobile playback]
    end
```

### 5.1 Hosanna Musician

Hosanna Musician is the existing Flutter app in its own repository. It is authenticated band and stage use: dark, high-contrast, offline-first charts and tools, with transpose, capo, metronome, auto-scroll, annotations, chord diagrams, linked YouTube playback, and offline sync. It shares the church song library and service setlists through Music data.

When Presenter is live, Musician can follow the active song and matching ChordPro section through the hitch bus, with a device-local unlock so a musician can leave follow mode without changing booth state. It does not replace Studio administration.

### 5.2 Hosanna Connect

Hosanna Connect is the working name for the congregation-facing member and attendee experience paired with the staff-facing Community web application. It is part of Community, not a separate product with its own content ownership or a third admin console.

People sign in to the church or enter through the church public QR for anonymous and public access. Surfaces include the personalised feed and announcements; published articles, resources, sermons, series, and courses according to audience; event discovery, registration, and booking from Planning; forms; prayer requests and the prayer wall; check-in, member pass, and QR flows including children's guardian and authorised pickup; giving and tithe entry points from Finance; and the personal schedule with accept or decline for assigned responsibilities.

Community remains the source of truth for people, membership, content, audience policies, pastoral care, and attendance. Finance owns transactions and financial records; Planning owns operational events and schedules. Access rules are enforced server-side and applied consistently across Connect and Hosanna TV.

### 5.3 Hosanna TV

Hosanna TV is a dedicated media-consumption application for televisions, tablets, and mobile devices, designed primarily for television viewing. It consumes church-published media and learning content from Community: recorded sermons and series, live services where a church provides a supported stream, video courses and resources, curated collections and playlists, browsing by church, series, speaker, course, or category, and continue-watching where supported.

It has a ten-foot television experience built for remote control and directional navigation, plus touch-oriented tablet and mobile layouts. Hosanna TV is not a content-authoring tool or a full LMS, and content does not need to belong to a course to appear there. It must respect Community audience policies and must not broaden access because content is featured or linked. Initially, media may be hosted by external providers; a first-party ingest, encoding, storage, or streaming CDN is not assumed for the initial scope.
