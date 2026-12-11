# Hosanna product direction

## 1. What the suite is

Hosanna is a modular church platform: focused apps that share one account system, one church database, a post-login home on the auth site, and a Google-style App Switcher on every app.

```mermaid
flowchart TD
    subgraph Platform["Platform core"]
        Auth["Account and SSO (Better Auth)"]
        Org["Multi-tenant church database"]
        Hub["auth home and App Switcher"]
        Notif["Notification API"]
    end

    Platform --> Music["Hosanna Music (Studio)"]
    Platform --> Planning["Hosanna Planning"]
    Platform --> Presenter["Hosanna Presenter"]
    Platform --> Community["Hosanna Community"]
    Platform --> Finance["Hosanna Finance"]
```

The suite should stay open and practical for churches of every size. Product work also covers stronger branding (a primary logo and a distinct mark per app) and a likely subscription adjustment.

## 2. What ships today

| App                     | Status                          | Mission                                                                                                        |
| ----------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Account (Auth)**      | Live at `auth.hosanna.live`     | Identity, organizations, invitations, roles, billing, notifications, account center, suite home, App Switcher. |
| **Music (Studio)**      | Live at `studio.hosanna.live`   | ChordPro library, folders, collections, service setlists, teams, organization settings, Logos AI, MCP consent. |
| **Planning**            | Live at `planning.hosanna.live` | Dashboard, calendar, events, services, availability, responsibilities, analytics, trash.                       |
| **API**                 | Live at `api.hosanna.live`      | REST domain endpoints, replication, storage, AI, MCP.                                                          |
| **Mobile musician app** | Separate Flutter repo           | Stage charts, transpose, capo, metronome, auto-scroll, chord diagrams, offline sync, annotations.              |

Studio and Planning currently coexist: Studio keeps the music library and its service setlists, while Planning owns the calendar-first workspace for services, events, and future team, room, and resource planning. The Music rename is registered in the suite catalog and still serves from the Studio origin.

## 3. What comes next

### 3.1 Hosanna Music

The song and repertoire product. Studio already covers most of this surface.

**Owns**

- ChordPro authoring and formatting, collections, and church song libraries
- Optional arrangements: one chart or many variants per song, including simple key changes
- Song metadata such as original key, tempo, time signature, and a YouTube link; the musician app turns a linked video into a play control
- AI sheet and PDF import where it helps
- SongSelect-oriented import paths and **CCLI reporting**: the church stores its license number and usage comes from songs attached to services, so reports do not require re-entering setlists
- Open ChordPro export

**Does not own**

- Service building, rosters, or agendas. Planning stores **song IDs** and reads catalog data from Music.
- A public song gallery. A later option may host **open-licensed** songs that churches can import into their own library.

### 3.2 Hosanna Presenter

Native **Tauri** booth software for media and show control. Planning and Music prepare the service and catalog; Presenter runs the live outputs.

**Operator (desktop)** is the booth surface: service run, go-live, outputs, media, and live authority. It runs the service offline after sync; only sync needs connectivity. During a live service the Operator is the source of truth.

**Confidence web (companion)** is a scoped browser companion, not a second Presenter. It shows live annotations and can advance only when the booth operator allows it.

```mermaid
flowchart LR
  Planning["Planning (service order)"] --> Operator
  Music["Music (ChordPro library)"] --> Operator
  Operator["Presenter Operator (Tauri, offline-capable)"]
  Operator --> Audience["Audience output"]
  Operator --> Confidence["Confidence web"]
  Operator --> Hitch["Live hitch bus"]
  Hitch --> Musician["Musician follow mode"]
  Operator -.->|"NDI / virtual cam / program feed"| OBS["Church OBS / vMix"]
```

**Service content**

The Operator loads the Planning service order and expands each item into slides or cues. Lyric slides come from Music ChordPro, not a separate plaintext lyric library.

| Item type         | Behavior                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| **Songs**         | Lyric slides from Music ChordPro sections, or a Presenter-specific variant                                 |
| **Bible**         | Built-in translations; packs downloaded per church and cached offline                                      |
| **Images**        | Library or folder slideshow with simple transitions                                                        |
| **Video / audio** | Local media and loops with preview before go-live                                                          |
| **Slides**        | Hosanna Canvas scenes as the native slide format; PPTX and PDF import converts into Canvas or a slide grid |
| **Website**       | Audience display of a URL for announcements, giving, or related pages                                      |
| **Screen share**  | Operator or guest share into Audience, LAN-first                                                           |
| **Alerts**        | Lower-third and lower popup overlays for names, welcomes, and urgent notices                               |
| **Timer**         | Countdown or count-up on Confidence, optionally on Audience, with optional operator-controlled pad audio   |

**Outputs**

- **Audience**: lyrics, Scripture, Canvas slides, media, website, screen share, alerts, and live annotation overlays
- **Confidence**: current and next cue, clocks, private booth cues, annotations, and optional advance when granted
- **Program feed**: NDI, virtual camera, or clean program window into the church's OBS or vMix pipeline

**Audience annotate** lets the Confidence companion or the Operator draw and highlight on the live projection. Overlays are session-scoped unless the Operator saves them.

**Musician hitch-sync**: Presenter publishes live position on the hitch bus. Hosanna Musician jumps to the active song, follows the matching ChordPro section as lyric slides advance, and offers follow mode with local unlock so a musician can leave sync without changing booth state. Remotes and followers consume Operator state; unlock is device-local only.

**Access**: any signed-in account in the organization can use Presenter under the same church subscription, with no per-seat license.

**Service video**: organizers publish sermon links in Community (Live and Archive, plus optional audio). Presenter contributes to that stream by exposing a program feed into OBS or vMix. A separate **Hosanna Live** capability (camera and audio ingest, encoding, distribution to YouTube and the Member app) remains a later idea only and stays decoupled from the offline Operator path.

### 3.3 Hosanna Planning

Planning is live. Its remaining roadmap extends the operational workspace beyond today's calendar, events, services, availability, and service planner.

**Templates**

- One template model for services and events: a service template is an event template marked for services
- Templates can carry responsibilities, teams, default rooms, and default resources
- Recurrence is template-driven: stamp out instances from a template instead of building a separate edit-this-occurrence engine

**People and teams**

- People join the organization with accounts, can belong to several organizations, and join **teams**
- Scheduling flows, including accept and decline in the Member app, hang off that membership model

**Rooms and resources**

Managed in their own tabs, then requested from events or by people directly.

- **Resources**: description, inventory amount, optional approval by a role or named person. Events or individuals request quantities; the system tracks allocation and warns when requests exceed what is free.
- **Rooms**: the same request and approval model, with capacity instead of amount. Ad-hoc person requests appear on the calendar as blocks.
- **Maintenance blocks**: rooms and resources can be blocked, and blocked inventory cannot be requested while the block is active.
- **Usage log**: rooms and resources keep a use history without turning Planning into a full CMMS.
- Conflicts across rooms, gear, and people surface as warnings.

**Integrations**

- Music: setlists reference song IDs.
- Presenter and Musician consume the plan and catalog elsewhere.
- Reminders and alerts go through the shared notification API, not a Planning-only stack.
- Events publish into Community for the member-facing calendar and detail pages. Registration stays in the Member app.

### 3.4 Hosanna Community

Staff-facing church life and CRM on the web. Member-facing interaction is the Hosanna Member app, with anonymous entry through the church public QR. Community is where staff manage people, publish content, run check-in, and configure engagement.

**People**

- **Persons** on a modular, extensible profile model: contact fields, custom fields, tags and segments, membership status, milestones such as baptism, and future fields without a schema rewrite
- **Lifecycle** from anonymous guest to signed-in user to church member
- **Households** as a unit of related people
- **Private notes** visible only to staff
- **Groups and classes** such as small groups and Sunday kids classes, with rosters staff manage in Community

**Content**

- **Posts** by staff and admins, written in Markdown in a full rich editor. No comments.
- **Sermons** authored in Community and played in the Member app. One sermon can carry video and audio links, series, speaker, and scripture metadata, and **public notes** the pastor writes for everyone.
  - **Series** are first-class, with an ordered list and artwork.
  - **Live** marks an upcoming or in-progress stream.
  - **Archive** keeps past recordings as a library resource.
- Churches publish media links manually, for example YouTube for video and a podcast host URL for audio.
- **Events** mirror Planning read-only: calendar, detail, price, and booking. Registration stays in the Member app.
- **Forms** are staff-authored and submitted from the Member app.
- **Prayer requests** can come from anyone, including anonymously. Visibility defaults to leaders and assigned people, who can publish a request to the prayer wall.
- **Check-in and attendance** are owned by Community admin, with the Member app as the pass and QR surface. This covers member attendance at services, events, groups, and classes; children's check-in with guardians and authorized pickups; volunteer check-in; and manual headcount fallback. Records tie to Planning services and events by ID.
- Notifications use the shared notification API.

Wiki-style manuals and in-app team chat are out of scope.

### 3.5 Hosanna Finance

Stewardship and books for people who need trust, history, and clarity.

**Giving**

- Online giving including Stripe and Pix, plus manual cash, check, and envelope entry
- Anyone can give, members and guests alike
- Recurring and one-off gifts; members can set up tithes in the Member app
- Gifts land in an assigned destination, and finance managers can reassign them
- Campaign or event-linked giving when Community or Planning surfaces call for it

**Books and reporting**

- Designated funds and allocation
- Budgets and **expenses** as a principal part of the product
- Official tax and giving statements plus periodic reports
- Treasurers, owners, and admins as the financial audience, with history on every action

**Board materials**

- Initially export charts and tables for external decks
- Later, optional handoff into Presenter for in-room financial presentations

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
    end

    Music & Planning & Presenter & Community & Finance --> Auth
    Music & Planning & Presenter & Community & Finance --> Tenant
    Music & Planning & Presenter & Community & Finance --> RBAC
    Music & Planning & Presenter & Community & Finance --> Notif
```

### 4.1 Auth home and App Switcher

Post-login **home** lives on the auth site at `auth.hosanna.live/home`, not a separate suite app. It lists products from `GET /api/suite/apps` (live and coming soon) and supports switching organizations when the user belongs to more than one.

The shared **App Switcher** in `@hosanna/ui` is a waffle button opening a popover with a greeting and the app grid. It mounts on auth chrome and can be reused by every suite web app against the same catalog. Switcher and product-label strings live in `@hosanna/i18n` (`suite.*`). Presenter's Operator is the desktop booth app and Confidence is the web companion.

**Shipped today:** catalog registry plus `/api/suite/apps`, the home hub, App Switcher and AccountMenu in `@hosanna/ui`, and cross-app personal settings (`theme`, `language`, and per-app scopes under `apps.<id>` in `user.metadata`). Implementation notes: [architecture/suite-hub-and-preferences.md](./architecture/suite-hub-and-preferences.md).

### 4.2 Auth and roles

Better Auth remains the identity layer. Phase 1 ships one additive role list per member: general `owner`, `org.admin`, and `org.member` plus area roles (`music.*`, `planning.*`, `platform.*`), stored natively on `member.role`. Invites default to the read-only baseline. The dedicated invite and member UI redesign (presets, multi-role picker, explanations) remains future work (HOSANNA-384); see [architecture/auth-and-billing.md](./architecture/auth-and-billing.md).

### 4.3 Notifications

Push, email, and later WhatsApp or SMS are capabilities of one notification API. Any app can trigger delivery; no single product owns the pipe.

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
│   ├── auth/
│   ├── ui/
│   ├── db/
│   ├── workspace-data/
│   ├── replication/
│   ├── chordpro/
│   ├── dashboard/
│   ├── calendar/
│   ├── print/
│   ├── notifications/
│   └── types/
├── package.json
└── turbo.json
```

Future native apps (Presenter Operator, Presenter Confidence, mobile Musician, mobile Member) live in their own repositories. `packages/presenter-core` may later carry the shared service-run model, slide plugins, hitch protocol, and canvas.

## 5. Mobile

Two apps, on purpose.

```mermaid
flowchart TD
    subgraph MusicianApp["Hosanna Musician"]
        M1[Stage charts and transpose]
        M2[Metronome, scroll, capo]
        M3[YouTube play when linked]
        M4[Offline stage sync]
        M5[Hitch-sync follow and unlock]
    end

    subgraph MemberApp["Hosanna Member"]
        C1[Feed and announcements]
        C2[Sermons live and archive]
        C3[Event registration]
        C4[Prayer requests]
        C5[Check-in]
        C6[Giving and tithes]
        C7[Schedule accept and decline]
    end
```

**Hosanna Musician** is authenticated band and stage use: dark, high-contrast, offline-first charts and tools, with hitch-sync follow and local unlock when Presenter is live.

**Hosanna Member** serves the congregation and volunteers. People sign in to the church or enter through the church public QR for anonymous access. Surfaces include the feed, sermons (live, archive, audio, public notes), event registration and booking from Planning, forms, prayer requests and the published prayer wall, check-in, giving and tithes, and schedule accept or decline. It talks to Community, Planning, and Finance APIs and is not a third admin console.
