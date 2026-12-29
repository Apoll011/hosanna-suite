# Hosanna Community

**Product role:** The church's people, participation, content, care and learning workspace.

**Experience:** Staff-facing Community web application paired with the congregation-facing Connect experience. Connect is the member/attendee-facing surface, not a separate product in this product definition.

**Status:** Planned product scope. This page consolidates the former Hosanna Academy proposal into Community. Academy is no longer a standalone product.

## Product vision

Community helps a church manage its people and the life they share, communicate with its congregation, publish and organise resources, coordinate pastoral care, and provide simple structured learning. The church owns the content it publishes and remains responsible for its teaching, doctrine and pastoral decisions.

## Core areas

### 1. People and church CRM

- Extensible person profiles with contact details, custom fields, tags, segments and church-defined status.
- Distinguish guests/visitors, regular attendees and actual church members. These are not interchangeable statuses and must be available to access rules.
- Lifecycle from guest to signed-in person to attendee/member, with church-defined transitions and records.
- Households, family relationships and other person-to-person relationships.
- Milestones such as baptism and other church-defined milestones.
- Private staff notes and sensitive profile information protected by role-based permissions.

### 2. Groups, classes and participation

- Manage small groups, ministry groups, classes and Sunday children's classes.
- Maintain leaders, responsible people, rosters and membership/participation lists.
- Track attendance for groups and classes.
- Use groups and classes as reusable audiences for communication, content access and course participation.
- Provide relevant group and class information in Connect.

### 3. Content and resource publishing

Content is a first-class capability in Community. Publishing an item must not require creating a course or programme around it.

- Church-authored articles, announcements, teaching notes, theological resources, documents, links and other publications.
- Resources may contain or link to text, video, audio, downloadable files and external websites.
- Sermons with video/audio links, speaker or author attribution, series, Scripture metadata and church-authored notes.
- First-class sermon series with ordering, descriptions and artwork.
- Resource collections, categories, tags and curated lists to help people discover material.
- Draft, scheduled, published, archived and (where relevant) live states.
- Rich-text authoring and editing, with the ability to attribute an author or contributor while retaining church ownership.
- Content may be published independently, included in a course lesson, or surfaced in Hosanna TV where its format and access rules permit.
- Initially, media may be hosted externally and referenced by URL; Community is not assumed to include a full media hosting or streaming infrastructure.

### 4. Reduced courses and learning

Community includes a practical, lightweight learning capability. This is not intended to become a full learning management system. Its purpose is to let a church organise teaching material into a guided sequence and make it available to the right people.

- Structure: **Course → Modules → ordered Lessons**.
- A course can contain modules; each module contains ordered lessons.
- Lessons can use video, audio, rich text, downloadable materials, external resources or a combination of these.
- Examples include new-member preparation, baptism preparation, foundational doctrine, ministry onboarding and leadership development.
- Any content/resource can also exist independently of a course and may be reused or referenced by one or more lessons without duplicating the underlying content.
- Church staff can create, edit, order, publish, revise and archive courses and their material.
- Course access can be granted to the public, attendees, actual members, selected groups or selected individuals, subject to the common visibility and permission model.
- Use existing people, group and class records for assigning access and managing participant lists. Avoid creating a parallel people or membership system.
- Support basic learner access and simple progress/completion visibility where useful. Keep administration focused on course organisation, availability and participation.
- Course and content ownership stays with the church. Author/instructor attribution can be displayed where appropriate.

**Explicitly outside the intended scope:** a full LMS with complex cohorts, formal enrolment pipelines, graded assignments, quizzes and examinations, certificates, elaborate instructor/student workflows, advanced learning analytics, or a separate academic administration system. Planning remains responsible for scheduling in-person sessions, rooms and operational responsibilities. Community may link a course to relevant Planning events or sessions.

### 5. Forms and event participation

- Staff-authored forms submitted from Connect, with access and response permissions appropriate to the form.
- Events mirror Planning as read-only Community content: calendar entry, event detail, price and booking information.
- Event registration and booking happen in Connect, not in the Community admin console.

### 6. Prayer and pastoral care

- Prayer requests can be submitted by signed-in members, guests or anonymously.
- Each request has an explicit audience and sharing policy. For example, a church may restrict a request to pastoral leaders, selected people, actual church members, or a wider audience if the requester and church policy permit.
- Default visibility for new prayer requests is restricted to authorised leaders and specifically assigned people, not the wider congregation.
- Authorised people can choose to publish a request to a prayer wall with a clearly defined audience.
- Care workflows include assignment, status, follow-up dates and coordination of pastoral visits or appointment requests.
- Care notes and sensitive follow-up records have stricter permissions than ordinary member profile fields or public content.
- Care activity is never made visible to the wider congregation by default.

### 7. Check-in and attendance

- Community admin owns check-in and attendance for services, events, groups and classes.
- Connect provides member/attendee passes and QR surfaces; staff can also check people in.
- Children's check-in includes guardian association and authorised pickup verification.
- Volunteer check-in and manual headcount fallback are supported.
- Attendance records link to Planning services and events by their IDs.

### 8. Connect experience

- Personalised feed and church announcements, filtered by the person's access and audience eligibility.
- Discovery and access to church articles, resources, sermons, courses and learning materials.
- Event discovery, registration and booking.
- Forms and prayer requests, including prayer-wall content the person is permitted to see.
- Member/attendee check-in for services, events, groups and classes.
- Giving and recurring tithe entry points, with financial transactions and accounting records owned by Finance.
- Personal schedule with the ability to accept or decline assigned service/volunteer responsibilities.
- Public/anonymous entry points through church QR codes where appropriate, alongside signed-in experiences.

## Visibility, access and content ownership

A consistent audience and access-control model is a foundational Community capability, not a setting limited to articles or courses. It applies to published content and relevant participation features such as prayer requests, forms, groups, learning material and member-facing information.

- **Selected people:** explicitly selected individuals, with optional selected groups where appropriate.
- **Actual church members:** people whose church membership status is explicitly recorded as member. This must not automatically include guests, visitors or regular attendees.
- **Attendees:** people recognised by the church as attendees/regular participants, whether or not they are formal members.
- **Public:** anyone, including people who are not signed in and have no relationship with the church.
- **Authorised staff/leaders:** internal audiences determined by role, responsibility or assignment. Sensitive pastoral records require more restrictive access than ordinary staff content.

These are audience choices, not necessarily a simple public-to-private hierarchy. A publisher should be able to choose the intended audience, and the system must enforce that choice consistently across Connect and Hosanna TV. Where an item contains sensitive information, stricter privacy rules take precedence. Access should be checked server-side and must not rely only on hiding items in the user interface.

The church or organisation owns the material it publishes. Individual authors, speakers, teachers or contributors can be credited and associated with material without becoming its owner by default. Content should retain attribution when reused in a course or surfaced in another Hosanna application.

## Integrations and ownership boundaries

- **Planning:** Community reads/mirrors event and service information needed for discovery and attendance. Planning remains the source of truth for operational calendars, service plans, responsibilities, teams, rooms and resources. Community does not become a second event planner.
- **Finance:** Connect presents giving and tithe experiences. Finance owns gifts, funds, budgets, expenses, statements and financial history.
- **Studio / Music:** Worship music and ChordPro remain owned by Studio/Music; Community does not create a duplicate song library.
- **Hosanna TV:** TV consumes eligible church-published media and learning content from the shared content foundation. Community remains the publishing, ownership and audience-policy source of truth.
- **Shared platform:** Reuse common accounts, organisations, people, roles/permissions and notification services. Do not create parallel identities or membership records.

## Scope guardrails

- Groups, care, giving entry points, children's check-in, content publishing and lightweight courses are capabilities within Community/Connect, not separate applications.
- Community is not a second event planner or accounting system.
- Community's learning capability is deliberately smaller than a full LMS.
- Community content is not automatically public. Every item and sensitive workflow must have an explicit, enforceable audience policy.
- Wiki-style manuals, in-app team chat and comments on posts remain out of scope unless separately validated.
- A standalone media hosting/streaming pipeline is not assumed; external media providers may be used initially.

## Product questions to resolve later

- Detailed audience rules for edge cases such as households, minors, former members, temporary visitors and cross-group access.
- Whether group-specific updates and meeting management are needed beyond basic group information and attendance.
- Care case lifecycle, appointment workflow and the exact permission model for sensitive pastoral records.
- Final public name and scope of the Connect member/attendee experience.

## Source material

- [docs/FUTURE_DIRECTION.md — Community and Mobile sections](https://github.com/Apoll011/hosanna-suite/blob/main/docs/FUTURE_DIRECTION.md)
- [Hosanna suite monorepo](https://github.com/Apoll011/hosanna-suite)

## Applications

Hosanna Community is the product foundation for church people, content, participation and learning. It is delivered through connected applications with different experiences. These applications share the same church context, people and membership records, content source, permissions and audience policies. They are not independent products with separate content ownership or identity systems.

### 1. Hosanna Connect

**Role:** The congregation-facing application for church members, attendees and guests. Connect is the member/attendee experience paired with the staff-facing Community web application.

- Personalised church feed, announcements and relevant updates.
- Discover and access articles, resources, sermons, courses and learning materials according to the person's permissions.
- Event discovery, registration and booking, forms and prayer requests.
- Prayer-wall access only to requests whose audience includes the current person.
- Check-in for services, events, groups and classes, including relevant QR/member-pass functionality.
- Personal schedule and assigned volunteer responsibilities, including accepting or declining where supported.
- Giving entry points integrated with Finance.
- Support public/guest access where a church publishes information for people who are not members or signed-in users.

Connect does not own church content or membership rules. Community is the administrative and data foundation; Connect presents the appropriate experience to each person.

### 2. Hosanna TV

**Role:** A dedicated media-consumption application for televisions, tablets and mobile devices, designed primarily for television viewing.

- Recorded sermons and sermon series.
- Live services and streams where a church provides a supported stream.
- Video-based courses, programmes and individual lessons published through Community.
- Other church-published video, audio and media resources where the format is suitable.
- Curated collections, featured content and church-defined playlists or channels.
- Browsing by church, series, speaker/author, course, category and curated collection.
- Continue watching/resume playback and other useful playback features where supported by the platform.

Hosanna TV is not a content-authoring tool or a full LMS. Content does not need to belong to a course to appear in TV: a sermon, standalone teaching video, series, audio item or other compatible resource can be published independently in Community and made available in TV.

- **Television experience:** ten-foot interface designed for remote control, directional navigation, readable typography, clear focus states and simple playback controls.
- **Tablet experience:** comfortable browsing and playback for personal or shared viewing.
- **Mobile experience:** touch-oriented browsing and playback.
  Community remains the source of truth for publication, ownership, attribution and access rules. Hosanna TV must not broaden access because content is featured, included in a collection or linked from a course. Public content may be viewed without church membership and, where configured, without signing in. Restricted content requires the appropriate identity and access check.

Initially, TV may use media hosted by external providers. A first-party ingest, encoding, transcoding, storage or global streaming CDN is not assumed for the initial product scope. The architecture may leave room for that capability later if justified.
