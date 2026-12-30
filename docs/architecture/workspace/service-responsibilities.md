# Service responsibilities

Status: implemented in the suite and consumed read-only by the Flutter app.

## 1. Current state

Responsibility definitions live in `organization.metadata` at
`settings.agenda.responsibilityCategories`:

```json
{
  "id": "leader",
  "label": "Worship Leader",
  "icon": "mic",
  "color": "amber"
}
```

They are seeded at organization creation from `RESPONSIBILITIES` in
`packages/auth/src/authorization/responsibilities.ts`, and a second divergent
copy lives in `packages/workspace-data/src/react/hooks/useOrgSettings.ts`
(`DEFAULT_RESPONSIBILITY_CATEGORIES`, with the `welcome` label differing).

Event assignments are JSONB on `agenda_events.responsibilities`:

```json
[
  {
    "id": "resp-1",
    "categoryId": "leader",
    "assignees": [
      { "id": "a1", "name": "Ana", "memberId": "m1", "avatarUrl": "...", "notified": false }
    ]
  }
]
```

Problems:

- Definitions are organization settings, not a domain entity. They cannot be
  validated, reordered, archived, or permissioned independently.
- `categoryId` is a per-org slug. Reusing it as a global primary key would
  collide across organizations, so the new model needs real ids.
- Assignee names and avatars are copied into the event JSON and go stale.
- There is no pool, no delegation strategy, and no way to express "this team
  owns the responsibility but nobody is picked yet".
- Events are edited client-side through RxDB replication, not through mutation
  routes. Any new write path must fit that constraint.

## 2. Target model

### 2.1 Definition

New Prisma model in `packages/db/prisma/schema.prisma`:

```prisma
model ResponsibilityDefinition {
  id             String   @id @default(uuid())
  orgId          String
  org            Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)

  label          String
  icon           String   @default("mic")
  color          String   @default("amber")
  description    String?  @db.Text
  instructions   String?  @db.Text

  sortOrder      Int      @default(0)

  teamIds        String[] @default([])
  memberIds      String[] @default([])

  /// manual | all | rotate
  strategy       String   @default("manual")
  strategyConfig Json     @default("{}")
  assignmentRules Json    @default("{\"version\":1,\"rules\":[]}")
  incompatibleDefinitionIds String[] @default([])

  archivedAt     DateTime?

  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([orgId, archivedAt, sortOrder])
  @@map("responsibility_definitions")
}
```

Field notes:

- `id` is a UUID. Legacy category slugs are not globally unique, and event
  assignments are cleared by the migration, so no legacy id needs preserving.
- `icon` and `color` stay as strings, matching the current palette and icon
  keys in `@hosanna/workspace-data/types`.
- `description` and `instructions` are internal guidance. They are shown in
  settings and optionally in the event responsibility card. Both are optional.
- `sortOrder` drives both settings and event tab ordering. Reorder is a
  transaction over the submitted id list.
- `archivedAt` is a soft archive. Archived definitions remain readable so old
  events keep their labels, but they cannot receive new assignments.
- `strategy` and `strategyConfig` are stored per definition. No custom
  church-authored code, only built-in strategy ids.
- `assignmentRules` is a versioned JSON rule set. Rules are evaluated in stored
  order, and the first match supplies the strategy and optional pool. The
  definition strategy is the default for all events when no conditional rule
  matches.
- `incompatibleDefinitionIds` lists other definitions that must not share a
  person in one event. The API writes both sides of a pair, so a link added from
  either editor is symmetric. Archiving a definition clears its own list and
  removes its id from every partner, so no link points at a role that can no
  longer be assigned. Restoring the definition does not bring the pairs back.

Uniqueness: enforce case-insensitive duplicate labels in the service layer
among non-archived definitions. A database unique index on `(orgId, label)`
would block archiving and recreating a name, and a partial unique index is not
representable in the Prisma schema without drift. The error tells the user to
restore the archived definition instead.

### 2.2 Pool representation

Recommended: two Postgres text arrays, `teamIds` and `memberIds`.

Reasons:

- A pool is a configuration set, not a row with per-link metadata.
- The wire shape and the client document are arrays either way.
- Reads are a single row, no joins.
- The client is offline-first and already has the org member and team
  directory, so it can expand a pool locally.
- Referential integrity cannot be fully enforced anyway: definitions are
  cached offline and member ids can disappear while a client is disconnected.
  The resolver filters unknown ids and the settings UI shows stale entries so
  the leader can remove them.

Alternative considered: `ResponsibilityPoolTeam` and `ResponsibilityPoolMember`
join tables with foreign keys and cascade delete. Stronger integrity, but two
more tables, more service code, and it still needs resolve-time filtering for
offline caches. If you prefer cascade cleanup, this is the main alternative.

### 2.3 Event assignment

Assignments stay embedded in `AgendaEvent.responsibilities`. No new
service-keyed assignment table.

Reasons:

- Events are created and edited client-side through RxDB replication. An
  embedded payload keeps a single write path, a single conflict check, and a
  single offline story.
- Assignments have no independent lifecycle outside an event.
- Auto-fill suggestions are transient until the leader confirms, so they do not
  need server rows.
- Cross-event queries (conflicts, rotation history) run over already replicated
  events on the client. The server list endpoints can read the same JSONB when
  needed.

New shape:

```ts
export type ResponsibilitySource = "manual" | `auto:${DelegationStrategyId}`;
export type ResponsibilityStatus = "pending" | "accepted" | "declined";
export type AssignmentResponseStatus = "pending" | "accepted" | "declined";

export type ResponsibilityAssignee =
  | {
      type: "member";
      memberId: string;
      notified?: boolean;
      responseStatus?: AssignmentResponseStatus;
      responseAt?: string;
      assignedByUserId?: string;
    }
  | { type: "external"; name: string; notified?: boolean };

export interface ResponsibilityAssignment {
  id: string;
  definitionId: string;
  assignees: ResponsibilityAssignee[];
  source: ResponsibilitySource;
  status: ResponsibilityStatus;
  ruleId?: string;
}
```

Notes:

- No copied `name` or `avatarUrl` for member assignees. The UI resolves them
  from the member directory at render time. External assignees keep only a
  free-text name.
- `notified` stays per assignee. Adding a second person to an already notified
  responsibility must not re-notify the first person, which assignment-level
  state cannot express.
- `responseStatus`, `responseAt`, and `assignedByUserId` are per member
  assignee. Each assignee accepts or declines independently; `status` is the
  aggregate derived from those responses (see section 12).
- `status` and `source` are per assignment. `source` records how the current
  assignee set was produced; a leader editing an auto-filled slot keeps
  `source: "auto:rotate"` only if they accept the suggestion unchanged.
  Otherwise it becomes `manual`.
- `definitionId` references a definition by id. Archived definitions remain
  resolvable from the replicated definitions collection.

Invariants:

- Editing an event never mutates a definition.
- Auto-fill never overwrites an assignment produced by a human. It only fills
  empty definitions whose strategy is not `manual`.
- A definition whose pool is a team with no selected members is valid. The
  event tab shows an unfilled warning, not an error.
- Assigning to an archived definition is blocked for new assignments. An
  existing assignment stays visible with an archived badge and can be removed.

### 2.4 Rotation history

`history` is derived from replicated agenda events: for the same
`definitionId`, collect past event dates and assigned `memberId`s. Events are
replicated in full (trashed events remain until the purge cron), so live
history is complete. Permanently purged events drop out of history after the
30 day trash window. That is acceptable for v1 and is documented in the
strategy interface.

### 2.5 Flutter client

The Flutter app pulls `responsibilityDefinitions` through tenant-scoped
replication and stores them in its local Drift database. Definitions are
read-only in Flutter; changes use the `/responsibilities` endpoints from Suite
clients. Agenda assignment JSON remains on the replicated event and uses the
same `definitionId`, assignee union, source, and status shape.

Member labels resolve from Better Auth organization members by membership id.
External assignees retain their free-text names. Local definition rows are
cleared on organization changes and are never pushed by the Flutter client.

## 3. Delegation strategies

Pure engine in `packages/workspace-data/src/responsibilities/`, exported from
`@hosanna/workspace-data` (no RxDB or React imports).

```ts
export type DelegationStrategyId = "manual" | "all" | "rotate" | "fixed" | "periodRotate";

export interface ResponsibilityPool {
  teamIds: string[];
  memberIds: string[];
}

export interface ResolvedPoolMember {
  memberId: string;
  teamIds: string[];
}

export interface ResolvedPool {
  members: ResolvedPoolMember[];
}

export interface ResponsibilityStrategyEvent {
  id: string;
  date: string;
  time: string;
  durationMinutes: number;
  title: string;
}

export interface ResponsibilityHistoryEntry {
  eventId: string;
  date: string;
  memberIds: string[];
}

export interface StrategyContext {
  definition: {
    id: string;
    label: string;
    strategy: DelegationStrategyId;
    strategyConfig: unknown;
  };
  pool: ResolvedPool;
  event: ResponsibilityStrategyEvent;
  history: ResponsibilityHistoryEntry[];
  unavailableMemberIds: string[];
}

export interface StrategyResult {
  memberIds: string[];
  /** Stable reason code, translated by the caller. */
  reason: string;
}

export interface DelegationStrategy {
  id: DelegationStrategyId;
  labelKey: string;
  defaultConfig?: unknown;
  resolve(context: StrategyContext): StrategyResult;
}

export interface AvailabilityProvider {
  unavailableMemberIds(input: {
    organizationId: string;
    memberIds: string[];
    startsAt: Date;
    endsAt: Date;
  }): Promise<string[]>;
}
```

Built-ins:

- `manual` (default): always returns `{ memberIds: [], reason: "manual" }`.
  Auto-fill is a no-op.
- `all`: returns every pool member not in `unavailableMemberIds`. If the pool
  is non-empty and every member is unavailable, returns an empty list with
  reason `"all_unavailable"`.
- `rotate`: sorts pool member ids lexicographically, counts past assignments
  per member from `history` (newest first), picks the `count` members with the
  lowest count, breaking ties by least recent assignment date, then by member
  id. `strategyConfig = { count?: number }`, default 1. Deterministic for the
  same inputs, which is the fairness test.
- `fixed`: suggests the configured member when they belong to the resolved pool
  and are available.
- `periodRotate`: selects from an ordered member sequence by calendar period
  (`week`, `month`, or `days`) relative to an explicit anchor date and interval.
  By default a blocked anchored person returns no suggestion. Setting
  `strategyConfig.skipUnavailable` (on the definition or a rule) walks forward
  through the sequence to the next available person and reports
  `period_rotate_skipped`.

Assignment rules are version 1 and have one condition kind: weekday, event
type, or date range. Weekdays use Sunday = 0 through Saturday = 6. A rule can
narrow the definition's eligible people; it cannot add people outside that
pool. Otherwise it inherits the definition pool. The settings editor keeps
conditions and assignment behavior separate: first choose when the rule
applies, then the strategy and its options. The definition-level strategy is
the unconditional default, so a separate always-matching rule is unnecessary.

Event type options are managed per organization in
`organization.metadata.settings.agenda.eventTypes`. Event types remain string
values on agenda events and in rule conditions so existing events and rules
continue to resolve. `settings.services.defaultEventType` selects the type used
when creating an event for a service; event editors and list filters use the
managed options while retaining older event values for compatibility.

`strategyConfig.avoidTogether` stores pairs of member ids excluded from the
same multi-person suggestion. It applies to both `all` and `rotate`, at the
definition default or on a matching conditional rule. The resolver never
returns both members of a pair; it may return fewer people than requested.

Suggestion reasons keep unavailability and cross-responsibility exclusions
separate: `all_unavailable` and `*_unavailable` mean blockouts or conflicts,
while `all_excluded`, `fixed_member_excluded`, and `period_member_excluded`
mean an `incompatibleDefinitionIds` pair removed every candidate.

Rotation history remains derived from confirmed event assignments. Suggestions
are transient, and a leader must confirm them. Confirmed assignments retain
their member and strategy provenance as event snapshots; later rule edits do
not recalculate them. Existing definitions without `assignmentRules` behave as
an empty rule set and continue using their definition-level strategy (manual
by default).

Registry:

```ts
export const DELEGATION_STRATEGIES: Record<DelegationStrategyId, DelegationStrategy>;
export const DEFAULT_DELEGATION_STRATEGY: DelegationStrategyId = "manual";
export const noopAvailabilityProvider: AvailabilityProvider = {
  async unavailableMemberIds() {
    return [];
  },
};
```

Auto-fill flow:

1. The event tab expands the definition pool from the member and team
   directory, filters out archived members and deleted teams.
2. It awaits the availability provider (no-op today) for the event window. 3. It selects the first matching assignment rule, or uses the definition
   strategy when no rule matches. A rule-specific pool is intersected with
   the definition pool for that suggestion.
3. Suggestions are shown as unreviewed cards with the reason and the pool
   status. Nothing is written to the event and nothing is notified. 5. The leader confirms one slot or all slots. Confirmation appends assignments
   with `source: "auto:<strategy>"`, optional `ruleId`, `status: "pending"`,
   `notified: false`, then saves the event through the normal replication push.
4. If the whole pool is unavailable, the slot stays empty and the UI shows the
   unfilled warning with reason `all_unavailable`.

## 4. API

New resource under `apps/api`:

| Method | Path                        | Permission              | Purpose                                                                  |
| ------ | --------------------------- | ----------------------- | ------------------------------------------------------------------------ |
| GET    | `/responsibilities`         | `responsibility.access` | List definitions, active by default, `includeArchived=true` for settings |
| POST   | `/responsibilities`         | `responsibility.create` | Create                                                                   |
| PUT    | `/responsibilities/:id`     | `responsibility.update` | Update fields, archive, restore                                          |
| PUT    | `/responsibilities/reorder` | `responsibility.update` | Replace the active order                                                 |
| DELETE | `/responsibilities/:id`     | `responsibility.delete` | Soft archive                                                             |

Create and update body:

```ts
{
  label: string;
  icon: string;
  color: string;
  description?: string | null;
  instructions?: string | null;
  teamIds: string[];
  memberIds: string[];
  strategy: "manual" | "all" | "rotate" | "fixed" | "periodRotate";
  strategyConfig?: Record<string, unknown>;
  assignmentRules?: {
    version: 1;
    rules: Array<{
      id: string;
      name: string;
      conditionType: "weekday" | "eventType" | "dateRange";
      conditions: {
        weekdays?: number[];
        eventTypes?: string[];
        startsOn?: string;
        endsOn?: string;
      };
      pool?: { teamIds: string[]; memberIds: string[] };
      strategy: "manual" | "all" | "rotate" | "fixed" | "periodRotate";
      strategyConfig: Record<string, unknown>;
    }>;
  };
  updatedAt?: string; // required on update, optimistic concurrency
  archived?: boolean; // update only, false restores
}
```

Validation:

- `label` trimmed, 1 to 80 characters, unique among active definitions in the
  organization, case-insensitive.
- `icon` must be a known responsibility icon key.
- `color` must be a known palette key.
- `teamIds` must be teams in the organization.
- `memberIds` must be members in the organization.
- `strategy` must be a registered id. Rule ids are unique, conditions must be
  complete for their selected condition kind, and all rule pools and configured
  member ids are validated against the organization.
- `updatedAt` concurrency check on update, same pattern as services.

Reorder body: `{ ids: string[] }`. The service checks that every id belongs to
the organization and is not archived, then writes `sortOrder = index` in one
transaction. Reorder is last-write-wins, which is acceptable for a settings
action.

Permissions:

- New resource `responsibility: ["access", "create", "update", "delete"]`.
- `responsibility.access` added to the `org.member` baseline so any member can
  read definitions for the calendar and print.
- `responsibility.create/update/delete` granted to `owner` and `orgAdmin`,
  matching today's `settings.manage` gate on the Responsibilities settings tab.
- Planning roles keep `agenda.*` for event assignments. They do not get
  definition write unless explicitly approved (see open decisions).

OpenAPI and shared types:

- Add the resource and paths to the API OpenAPI generator definitions.
- Add `ResponsibilityDefinition`, `ResponsibilityAssignment`,
  `ResponsibilityAssignee`, and the strategy id to `packages/types`.
- Type `AgendaEvent.responsibilities` as `ResponsibilityAssignment[]` instead of
  `unknown[]`.
- Run `pnpm openapi:generate` and `pnpm openapi:check`.

## 5. Offline and replication

Definitions are pulled through RxDB replication, not fetched ad hoc, because
event editing must work offline and needs labels and colors.

- Add `responsibilityDefinitions` to `ReplicatedCollection`,
  `ALL_COLLECTIONS`, `DELEGATE_BY_COLLECTION`, `toWireDoc`, and the pull
  handler.
- Pull permission: `responsibility.access`.
- Push: reject with a clear error. Definitions are written through the
  `/responsibilities` API so validation and concurrency live in one place.
  Clients configure the collection as pull-only (`push: false`).
- Add a `responsibilityDefinitions` store to `HosanaDatabase`, bump
  `DB_VERSION` to 4, add `ResponsibilityDefinitionDocType`, and add the
  collection to `WORKSPACE_REPLICATION_COLLECTIONS` and
  `createPlanningReplicationCollections`.
- Settings writes are online-only, consistent with the current
  `responsibilities` settings tab (`requiresManage` and `requiresNetwork`).
  Offline reads and event assignment editing keep working from the cache.
- After a settings write, the client refetches or lets the next replication
  pull update the local store. Optimistic UI restores the previous list if the
  request fails.

## 6. Migration

One Prisma migration in `packages/db/prisma/migrations/`:

1. Create `responsibility_definitions` and its index.
2. Backfill from `organization.metadata` for organizations whose
   `settings.agenda.responsibilityCategories` is a non-empty array:
   - new UUID id per row,
   - `label`, `icon`, `color` copied,
   - `sortOrder = ordinality - 1`,
   - `strategy = 'manual'`, empty pools, empty config,
   - `archivedAt = null`.
3. Seed locale defaults for organizations with no definitions after backfill.
   Locale resolution uses `metadata.settings.general.locale`, then
   `metadata.locale`, then `pt-PT`. Defaults come from the consolidated
   `RESPONSIBILITIES` source. A unit test asserts the migration's embedded
   default rows match that source, so the SQL cannot drift silently.
4. Clear legacy event assignments:
   `UPDATE agenda_events SET responsibilities = '[]'::jsonb WHERE responsibilities <> '[]'::jsonb;`
   The table and column stay.
5. Strip the metadata key:
   `UPDATE organization SET metadata = (metadata::jsonb #- '{settings,agenda,responsibilityCategories}')::text WHERE metadata IS NOT NULL AND metadata::jsonb #> '{settings,agenda,responsibilityCategories}' IS NOT NULL;`
   If `settings.agenda` becomes an empty object, remove it too. Today
   `responsibilityCategories` is the only key under `settings.agenda`.
6. Add a partial index for active ordering:
   `@@index([orgId, archivedAt, sortOrder])` covers it. No database unique
   index on labels, for the archive and recreate reason above.

Rollout order:

1. Deploy the migration and API read/write endpoints together.
2. Deploy clients that understand the new definition and assignment shape.
3. The migration clears old assignments, so there is no compatibility period
   and no dual read of `categoryId`.

Irreversibility: definitions can be reconstructed from the migration source,
but cleared event assignments cannot. This is accepted by the ticket. The
migration is one-way and is not run against production without an explicit
approval.

Seeding single source:

- Keep `RESPONSIBILITIES` in `packages/auth` as the only default table.
- Delete `DEFAULT_RESPONSIBILITY_CATEGORIES` from `useOrgSettings`.
- Organization creation inserts definitions from `RESPONSIBILITIES` inside the
  existing creation transaction instead of writing metadata.
- Demo seeding uses the same table.

## 7. Client changes

`packages/workspace-data`:

- Remove `responsibilityCategories` from `OrgSettings`, `DEFAULT_ORG_SETTINGS`,
  and the metadata merge. Preserve unknown keys.
- Replace `ResponsibilityCategory`, `Responsibility`, and `Assignee` with the
  new types. Keep a compatibility alias only if a package needs a staged
  change, but do not read `categoryId`.
- Add definition hooks: list, byId, create, update, reorder, archive, restore.
- Add a pool resolver that expands teams and members from the auth directory.
- Update `agendaNotify.ts` and `useAgendaNotifications.ts` to resolve labels
  from definitions and names from the member directory, and to group by
  `definitionId` plus resolved person. External names keep their free text.
- Update `useAgenda` to expose `definitions`, `activeDefinitions`, and
  `definitionsById`, and to stop deriving categories from settings.

Planning:

- Rewrite `components/settings/ResponsibilitiesTab.tsx`: list, create, edit,
  reorder, archive, restore, pool picker (teams and people), strategy picker,
  strategy config, description and instructions, empty state, validation,
  optimistic save with error restore, archived section.
- Keep simple organizations simple: the advanced fields (strategy, config,
  description, instructions) are collapsed behind "Advanced" and default to
  manual with an empty pool.
- Update `ServiceResponsibilitiesPanel`, `ResponsibilitiesPanel`,
  `ResponsibilityRow`, `EventModals`, `EventDetailPage`, `CalendarPage`, and
  `ServiceDetailPage` for the new assignment shape, member resolution, status,
  source, unfilled warnings, conflict warnings, suggest assignments, and
  archived badges.
- Conflict detection: same member in two overlapping events always warns. In
  one event, the same member in two responsibilities warns only when the
  definitions list each other as incompatible, so combined roles (for example
  sermon and worship leader) stay quiet. Warnings are non-blocking, and
  auto-fill skips people already assigned to an incompatible responsibility.
- Update `PlanningCommandPalette`, analytics (`planningAnalytics.ts`,
  `AnalyticsPage`, participation tab), and print runtime to use definitions.
- Update i18n keys in Planning locales for strategies, statuses, warnings, and
  empty states.

Other packages:

- `packages/print`: replace `responsibilityCategories` with definitions and
  resolved assignment display models. The runtime receives definitions and a
  member directory, or pre-resolved display names from the host.
- `packages/calendar`: update duplicated `Responsibility` and
  `ResponsibilityCategory` interfaces to the new view model.
- `packages/demo`: build responsibilities using `definitionId` and the new
  assignee shape; seed demo definitions; remove categories from demo org
  metadata.
- `apps/auth`:
  - `agendaReminder.service.ts` reads definitions instead of metadata
    categories.
  - Backup export and restore include `responsibilityDefinitions`. Without
    this, restoring a backup loses the definitions.
  - Organization creation seeds definitions from `RESPONSIBILITIES`.
- `apps/api` MCP:
  - `orgDirectory.getOrganization` returns definitions from the database, not
    metadata.
  - `normalizeResponsibilities` and the agenda tool schemas accept
    `definitionId`, the assignee union, `source`, and `status`.
  - `org_get` should also return the current member and team directory needed
    to resolve pools. v1 exposes definitions read-only through MCP, matching
    the settings UI as the only management surface.

## 8. Tests

- Migration transform unit tests: legacy metadata to definitions, order
  preservation, default seeding per locale, metadata key removal, event
  assignment clearing.
- A migration parity test that the embedded defaults match `RESPONSIBILITIES`.
- Organization isolation: a definition from org A is invisible and not
  writable from org B. Permission tests for read, write, reorder, archive.
- CRUD, reorder, archive, restore, duplicate label validation, pool id
  validation, strategy config validation.
- Definition resolution with team only, person only, team plus person,
  overlapping teams (dedupe), deleted team, removed member, empty pool.
- Strategy engine: manual no-op, all with and without unavailable members,
  whole pool unavailable returns empty, rotate is deterministic and fair over
  repeated history, rotate honors `count` and tie-breaks.
- Event assignment behavior: add member and external, archived definition
  cannot be newly assigned, existing assignment stays visible, auto-fill skips
  definitions with manual assignees, confirmation writes source and pending
  status, nothing notified before confirmation.
- Conflict detection: same member in one event and in overlapping events.
- Typecheck, OpenAPI freshness, and Planning e2e for the settings and event
  responsibilities flows.

## 9. Decisions

- Pools use `teamIds` and `memberIds` text arrays.
- Definition writes use the dedicated `responsibility` permission resource,
  with write permissions limited to owners and organization administrators.
- Assignments remain embedded in `AgendaEvent.responsibilities`.

## 10. Out of scope

- Blockout and availability data and UI. The no-op provider is the only
  availability implementation in v1.
- Custom church-authored strategies.
- Task-level assignment.
- Full volunteer scheduling.
- Flutter app changes. A separate migration prompt will be produced after the
  API and shared types land.

## 11. Current Planning interaction

- Settings supports creating, editing, reordering, archiving, and restoring
  definitions, including pool membership and built-in strategy configuration.
- Archived definitions are excluded from new assignment choices but remain
  available to render existing event assignments.
- Event/service responsibility panels show team-accountable empty assignments,
  overlapping assignment warnings, exclusive-pair warnings, and strategy
  suggestions.
- Responsibility settings expose the exclusion list per definition
  ("Cannot share a person with"). The default is permissive: an unlinked pair can
  share a person in one event without a warning.
- A suggestion is transient until a leader confirms it. Confirmation writes an
  `auto:<strategy>` source and `pending` status. The event editor does not send
  notifications automatically.
- Leaders can change a pending assignment to accepted or declined. Existing
  populated manual assignments cannot be replaced by auto suggestions.
- The service item inspector edit form assigns or removes organization members
  and external contacts per element (`Service.elements[].assignees`), persisting
  the same flat assignee shape used by MCP and the API validators (up to 20 per
  item, new entries pending and unnotified). Existing assignees keep their id,
  role, status, and notified metadata through edits. Assigning an unavailable
  member shows a warning for the service or linked-event date, and read-only
  item details list assignees with membership, role, status, and availability.
  Assigning or removing in Planning does not send notifications; MCP tools own
  optional notification dispatch.

## 12. Assignment acceptance workflow

Assignments are responses, not silent writes. Each member assignee carries its
own `responseStatus`, so a multi-person responsibility can be partly accepted
and partly declined.

### Preference

Users opt into automatic acceptance in **Auth → Account → Preferences**
(`AssignmentAcceptanceSetting`). The flag is stored in Better Auth
`user.metadata.automaticallyAcceptResponsibilityAssignments`; absence means
`false` (explicit acceptance is the default). The shared personal-settings store
preserves the key like any other unknown metadata field.

### Initialization

When an event is written through replication push, the MCP agenda tools, or the
MCP responsibility apply/auto-assign flow, the server calls
`initializeAssignmentResponses`:

- member assignees with no `responseStatus` get `pending`, or `accepted` when
  the preference is on (with `responseAt` and `assignedByUserId`);
- existing responses are never overwritten;
- a legacy assignment-level `accepted`/`declined` status is carried into the
  member responses so old data keeps its meaning;
- the aggregate `status` is recomputed, and external-only assignments keep their
  previous status.

`initializeAssignees` skips assignees that already have a response, which makes
the operation idempotent across repeated pushes and retries.

### Inbox and responses

- `GET /api/assignment-requests` lists the current member's assignments with
  event/service context, the responsibility label, the assigner name, and the
  response state. Pending and answered rows share one source of truth.
- `POST /api/assignment-requests/:eventId/:responsibilityId/respond` accepts
  `{ responseStatus: "accepted" | "declined" }`.
- The caller must be a member of the organization and be the assignee on that
  responsibility. Repeated responses are idempotent: an already answered
  assignment returns its stored status without writing.
- Writes use an optimistic `updatedAt` check and return `CONFLICT` when the
  event changed, so two assignees responding at the same time cannot overwrite
  each other silently.
- Aggregate status: any declined member makes the responsibility `declined`;
  every member accepted makes it `accepted`; otherwise `pending`.

Assignment requests are only rendered in the auth app:

- **Auth** shows assignment requests in the calendar's Assignment requests tab
  (second tab) using `apiFetch` with the active organization. The
  `/account/assignment-requests` route remains for notification links.
- **Planning** has no assignment requests page; assignment requests live only in Auth.

### Notifications

- Planning sends `assignment.requested` through the dashboard notification
  system. It marks successful recipients as `notified` on their current
  responsibility assignee records. Replication and MCP writes do not send
  assignment notifications.
- The responsibility block is the notification source of truth. Existing
  assignees retain their `notified` value through edits; a removed and later
  re-added member starts with `notified: false`. Failed sends remain unmarked
  and can be retried from Planning.
- The notification includes event and responsibility ids when a member has one
  pending assignment, so a mobile tap opens that request directly. When multiple
  assignments are grouped, the mobile app opens the request list.
- Push payloads include `eventId` and `responsibilityId` when known. The Flutter
  inbox uses them to highlight the matching request and falls back to the full
  inbox otherwise.
- A response sends `assignment.accepted` or `assignment.declined` to
  `planning.coordinator` and `planning.administrator` roles plus the original
  `assignedByUserId`. Elevated roles such as Owner or Admin are not targeted
  merely because they are elevated.

### Declined responsibilities

The Planning responsibilities panel shows a danger banner when any member
declined: "Assignment declined by {names}. This responsibility needs to be
reassigned." Editors can open the assignee editor (`Reassign`) or run the
definition's auto-assign strategy (`Auto-assign`). Auto suggestions may replace
a declined manual assignment; they still cannot replace a live manual
assignment. The aggregate status badge replaces the old manual status dropdown
once member responses exist, so status is driven by the assignees rather than a
free-form planner override.
