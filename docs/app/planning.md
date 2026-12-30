# Hosanna Planning

**Product role:** The operational workspace for church calendars, events, services, people scheduling and facilities.

**Status:** Live at [planning.hosanna.live](https://planning.hosanna.live). The roadmap extends the current calendar and service-planning foundation into teams, rooms and resource management.

## Product vision

Planning is the source of truth for the operational side of church activities: what is happening, when and where it happens, who is responsible, and which rooms or resources are required. It should connect preparation, assignment and execution without becoming a general-purpose CRM or a full facilities-maintenance system.

## Shipped capabilities

### 1. Home dashboard

- Per-user, per-organization dashboard with a widget gallery and saved layouts.
- Widgets for next service/event, preparation status, open roles, month overview, schedule charts, event details, service queue, upcoming activity and personal todos.

### 2. Calendar and events

- Month, week, day, year and agenda calendar views.
- Create and edit events, link events to services, and support standalone events such as retreats, rehearsals and conferences.
- Event details, dates, times and locations.

### 3. Services and service planner

- Chronological service list with preparation information and service status derived from real plan data.
- Service planner with Service, Event and Responsibilities tabs.
- Ordered service items, song catalog access, notes, inline editing and autosave.
- Bible passage panel inside the widened item details drawer, with reference search (Portuguese and English names, ranges, lists, shorthand, multiple chapters and books), dynamic translations filtered by the organization language and defaulting to ARA, chapter reader with per-verse selection, selected-passage review, and accessible error states. Duration, item notes, and feature-flagged assignees sit in the same drawer. The selected translation persists in Planning preferences (`bibleTranslation`).
- Bible data is fetched through the authenticated `/api/bible` proxy on `apps/api`, which validates PLVictor responses, encodes book names, always passes the selected translation, caches responses, and keeps `PLVICTOR_BIBLE_API_KEY` server-side. Planning can show partial failures per chapter and never silently falls back to NVI.
- Service timing, duration and overrun awareness against the linked event time window.
- Responsibility coverage and assignee management through the linked event.
- Publish and return a service to draft.

### 4. Availability and scheduling

- Members record dates they cannot serve, including recurring blockouts.
- Planners see availability conflicts when assigning responsibilities.
- Conflict behavior can warn or block, depending on configuration.
- Current availability management is available in Planning and the Auth personal calendar.

### 5. Supporting capabilities

- Analytics, trash/recovery and organization settings.
- Shared Logos AI panel for chat and service proposals.
- Service and event printing through the shared print package.
- Installable PWA shell and local replicated workspace data.

## Roadmap: templates and recurring activities

- One template model for services and events; a service template is an event template marked as a service.
- Templates can carry responsibilities, teams, default rooms and default resources.
- Recurrence is template-driven: create instances from a template instead of introducing a separate edit-this-occurrence engine.

## Roadmap: people and teams

- People join an organization with accounts and can belong to multiple organizations.
- Members can belong to teams, and teams are used for planning and assignment.
- Scheduling flows include member acceptance and decline from the Community Member app (working name: Connect).
- Planning owns assignment and operational coverage; Connect provides the member-facing response and personal schedule surface.

## Roadmap: rooms and resources (Hosanna Spaces concept)

Rooms and resources are Planning capabilities, not a separate Hosanna Spaces application.

### Rooms

- Manage rooms and locations with descriptions and capacity.
- Allow events and individuals to request a room, with approval by a configured role or named person.
- Show approved and ad-hoc person requests as calendar blocks.
- Support maintenance blocks so unavailable rooms cannot be requested during the blocked period.
- Keep a room usage history.

### Resources and equipment

- Manage resources with descriptions and inventory quantities.
- Allow events and individuals to request quantities.
- Support optional approval by a role or named person.
- Track allocation and warn when requested quantities exceed available inventory.
- Support maintenance/unavailability blocks and usage history.

### Conflict handling and scope

- Surface conflicts across people, rooms and equipment as warnings.
- Keep the facilities feature focused on booking, availability, approvals and usage history.
- Do not turn Planning into a full CMMS or asset-maintenance suite; maintenance blocks and basic usage history are the planned boundary.

## Integrations and ownership boundaries

- **Studio / Music:** Planning references songs by ID and reads the authoritative song/catalog data from Music. It does not create a second music library.
- **Presenter:** Presenter consumes the Planning service order and uses Music's ChordPro data for lyrics and song slides.
- **Community / Connect:** Events are mirrored into Community for the member-facing calendar and detail pages. Registration/booking happens in Connect. Community also owns attendance and check-in records linked to Planning service/event IDs. Connect exposes assigned schedules for accept/decline.
- **Finance:** Planning can surface event/campaign context for event-linked giving, but Finance owns payment records, funds, budgets and financial reporting.
- **Notifications:** Reminders and alerts use the shared notification API, not a Planning-only delivery stack.
- **Shared platform:** Uses shared authentication, organization tenancy, roles, data replication and UI packages.

## Product boundaries

- Planning owns the operational calendar, events, services, responsibilities, availability, teams and rooms/resources.
- Community owns the member-facing community experience, people/CRM, posts, sermons, forms, pastoral care and attendance/check-in.
- Studio owns the authoritative song library and ChordPro content.
- Finance owns giving transactions and financial records.
- There is no separate Hosanna Spaces app in this product direction.

## Source material

- [apps/planning/README.md — current shipped behavior](https://github.com/Apoll011/hosanna-suite/blob/main/apps/planning/README.md)
- [docs/FUTURE_DIRECTION.md — Planning roadmap and integrations](https://github.com/Apoll011/hosanna-suite/blob/main/docs/FUTURE_DIRECTION.md)

## Optional future extension: Facilities maintenance

**Status: Exploratory expansion of Planning, not a separate Facilities app and not part of the currently committed room/resource roadmap.** The existing Planning roadmap covers room/resource requests, capacity or inventory, approvals, maintenance blocks, conflicts and usage history. A deeper maintenance workflow could be added here if churches demonstrate a need.

- Building, room and equipment asset registers.
- Maintenance requests and assignable work orders.
- Preventive maintenance schedules and recurring inspections.
- Equipment warranties, manuals, service records and expected replacement dates.
- Contractor and supplier details, quotes and job history.
- Maintenance costs and links to Finance expense records.
- QR labels on equipment or rooms for reporting faults and viewing approved asset information.

**Boundary:** Planning would own operational availability, room/resource requests and maintenance blocks. If a full facilities-management/CMMS product becomes necessary, its scope should be reconsidered rather than allowing Planning to grow without limits.

## Optional future extension: Staff administration

**Status: Exploratory capability, not approved for development.** Add a staff-management area to Planning for the operational administration of paid staff and ministry workers. It should complement existing teams, responsibilities and availability rather than create a second people CRM.

- Staff positions, departments, reporting relationships and employment status.
- Staff onboarding and offboarding checklists.
- Employment documents, contracts, qualifications and expiry reminders.
- Leave and absence requests, approvals and team availability.
- Working hours, timesheets and operational workload records.
- Staff-specific schedules, assignments and responsibility coverage.
- Private staff notes and review records with restricted access.

**Boundary:** Planning owns operational staffing, availability and assignment context. Community remains the source for general person/household profiles. Finance remains responsible for financial records, expenses and any payroll-related accounting; Planning should not become a payroll processor. Employment-law requirements and access controls must be validated per jurisdiction.

### Integrations for these extensions

- **Community:** Reuse people identities and household/member references. Do not duplicate the church CRM.
- **Finance:** Send approved maintenance/operational expenses to Finance or link to its records; keep financial books and payroll accounting outside Planning.
- **Notifications:** Use the shared notification service for work-order assignments, inspection deadlines, staff absences and schedule changes.
- **Auth:** Use scoped roles for facilities managers, approvers, HR/staff administrators and ordinary team leaders.
