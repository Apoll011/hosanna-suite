# Hosanna Product Principles

> Imported from Plane. Last updated: 2026-12-29.

**Document type:** Internal product, design and engineering guidance.

**Status:** Foundational principles for product decisions. These principles guide discovery, design, implementation, operation and customer relationships. They are not marketing copy or a substitute for detailed security, privacy, safeguarding, legal or engineering policies.

## 1. Purpose

Hosanna exists to build dependable software that helps local churches carry out their ministry and serve people well. The goal is not to build the largest possible collection of applications or to maximise attention. The goal is to remove unnecessary administrative and operational burdens while respecting the responsibilities, convictions and dignity of the people and churches using the platform.

These principles should influence what Hosanna builds, what it deliberately does not build, how applications work together, how data is handled, how AI is used, and how success is measured.

## 2. Foundational Christian identity

Hosanna is explicitly a Christian product company. Its own convictions and conduct are informed by Scripture and a desire to serve churches seeking to teach and practise the Bible faithfully. These convictions should shape the company's decisions, culture and product boundaries; they should not be reduced to a generic claim of neutrality.

At the same time, Hosanna is a software provider, not a church, denomination, theological court or substitute for pastoral leadership. Each church remains responsible for its own confession, doctrine, teaching, pastoral decisions and ministry practice. Hosanna should not use software or automated systems to declare which churches are theologically valid, rank churches by doctrinal correctness or present its products as an authority on biblical interpretation.

The company's own doctrinal convictions and any formal statement of faith should be documented and approved separately. This page establishes the product implications of a Christian identity; it does not invent or replace that statement.

- Be clear and honest about the Christian convictions that inform Hosanna.

- Do not imply that Hosanna endorses every teaching, statement or action of a customer church.

- Set transparent, consistently applied guidelines for lawful, safe and responsible use of the platform.

- Do not make customer decisions using denominational labels, automated theological scoring or assumptions about a church's beliefs.

- Escalate difficult questions about the company's convictions or a potential conflict with its intended use to accountable human leadership.

## 3. The principles

### 3.1 Ministry before engagement

**Commitment:** Build for the ministry and practical work of the church, not for attention, screen time or engagement metrics for their own sake.

- Prioritise outcomes such as time saved, responsibilities fulfilled, people served, accurate information and reduced administrative burden.

- Do not introduce addictive streaks, artificial urgency, vanity leaderboards or unnecessary notifications to increase usage.

- Do not optimise religious content or member activity for virality, views, likes, shares or emotional reaction.

- Measure engagement only when it is a useful indicator of a real ministry or operational outcome, and interpret it in context.

- Respect the member's attention: make information available when useful without creating pressure to keep returning to the app.

**Decision test:** Would this feature still be worth building if it reduced time spent in the app but helped people accomplish the underlying task better?

### 3.2 Human responsibility

**Commitment:** Technology assists people in fulfilling their responsibilities; it does not take over judgement or accountability that belongs to people.

- Keep pastoral, theological, safeguarding, financial and consequential organisational decisions with appropriately responsible people.

- AI should primarily support administrative work, organisation, transcription, search, classification and repetitive tasks.

- Do not position AI as a pastor, spiritual authority, biblical interpreter or replacement for qualified safeguarding or professional judgement.

- Do not let AI independently decide who receives benevolence assistance, whether an allegation is credible, whether a person is safe, or whether a church's teaching is correct.

- Make the human owner of important decisions clear. Provide review, confirmation, correction and escalation paths where automation affects records or people.

- Keep automated actions proportionate and reversible where possible; require explicit approval for sensitive or consequential actions.

**AI operating rule:** Assist first, automate carefully, and do not delegate moral, pastoral, theological or high-stakes judgement to a model.

### 3.3 Truth, integrity and context

**Commitment:** Hosanna must not make it easier to mislead people, fabricate evidence or distort the meaning of information.

- Preserve source material and relevant context when content is summarised, transcribed, translated, reformatted or distributed.

- Do not fabricate testimonies, endorsements, quotations, citations, attendance, financial records or other evidence.

- Clearly distinguish original material from AI-generated, AI-assisted, edited or unverified material where that distinction matters.

- Do not optimise content workflows to manipulate emotions, manufacture authority or remove context to make a message more persuasive.

- Make corrections possible and preserve a suitable history for important published or official records.

- Do not represent generated summaries or translations as exact source material. Provide review mechanisms when accuracy matters.

### 3.4 Accountability by design

**Commitment:** Important actions should have clear ownership, appropriate oversight and an understandable history.

- Identify the responsible person for approvals, decisions, assignments and sensitive changes.

- Maintain audit histories for important financial, governance, safeguarding and administrative actions.

- Use approval workflows and separation of duties where the risk justifies them.

- Make permissions reflect actual responsibilities rather than granting broad access for convenience.

- Make important records correctable without silently erasing relevant history.

- Explain significant automated behaviour and preserve enough information to investigate errors.

- Protect audit logs themselves; accountability does not justify exposing sensitive information to everyone.

### 3.5 Privacy and dignity

**Commitment:** People are not products, and their personal information is not a resource to exploit.

- Collect only the information needed for a clear, legitimate purpose.

- Never sell personal information or use church data for advertising or unrelated profiling.

- Separate sensitive records and apply least-privilege access, including within the same organisation.

- Treat pastoral care, prayer requests, safeguarding information, children's information, beneficiary cases and financial records as sensitive domains with specific safeguards.

- Do not assume that an organisation administrator should automatically see every private record.

- Define retention, export, correction and deletion behaviour rather than keeping personal data indefinitely by default.

- Protect data in transit and at rest, isolate organisations, and make access and sharing behaviour understandable.

- Design with the dignity of non-members, guests, children and people in vulnerable circumstances in mind.

### 3.6 Practicality over complexity

**Commitment:** Build for real local churches, including small teams, volunteer-led ministries, limited budgets and varied levels of technical confidence.

- Start with a real, recurring problem and a clear user before designing a feature.

- Prefer understandable workflows and sensible defaults over configuration that requires an expert administrator.

- Keep essential tasks fast, reliable and usable on common devices.

- Consider intermittent connectivity and offline operation where the workflow genuinely needs it.

- Do not add functionality solely because a competitor has it or because it is technically impressive.

- Account for the ongoing training, support, maintenance and infrastructure burden of a feature.

- Keep pricing and product packaging understandable and proportionate to the needs of local churches.

**Decision test:** Does the value justify the extra complexity for the church and for the team maintaining the product?

### 3.7 Interconnection without duplication

**Commitment:** Hosanna should feel like one coherent ecosystem, while each application retains a clear domain and source of truth.

- Define what each application owns before adding overlapping functionality.

- Reuse shared identities, organisations, permissions, notifications and platform services where appropriate.

- Do not create duplicate people, financial, song, event or operational records when an authoritative source already exists.

- Integrate through explicit contracts and stable identifiers rather than hidden coupling or ad-hoc data copying.

- Keep applications independently understandable, deployable and maintainable.

- Place a workflow in the application that naturally owns the responsibility, even when another app provides its user-facing entry point.

**Current ownership examples:** Community owns people, groups, pastoral care and attendance; Planning owns operational events, services, responsibilities, rooms and resources; Studio owns the music catalogue; Presenter owns live presentation; Finance owns giving records and church financial data. Connect is the member-facing experience across relevant domains, not a competing administrative system.

### 3.8 Stewardship over unnecessary consumption

**Commitment:** Treat church budgets, user attention, infrastructure, data and the team's time as resources to steward responsibly.

- Prefer maintainable solutions over unnecessary infrastructure and fashionable complexity.

- Evaluate the total cost of ownership, including support, hosting, vendor dependency and future migration.

- Use compute, storage, network and AI resources proportionately to the value delivered.

- Prefer open standards, exportability and interoperability where practical.

- Avoid artificial lock-in and paywalls that undermine the core purpose of a product.

- Build a sustainable business without assuming local churches have enterprise budgets.

- Do not trade privacy, reliability or integrity for short-term cost savings.

### 3.9 Accessibility and inclusion

**Commitment:** Reduce barriers to participation and make essential workflows usable by people with different abilities, ages, languages, devices and levels of technical confidence.

- Consider accessibility during discovery and design, not as a final polish step.

- Support keyboard navigation, screen readers, legible typography, sufficient contrast and understandable interaction states.

- Design for older members, volunteers and people who are not comfortable with technology.

- Support localisation and language needs relevant to the churches Hosanna serves.

- Consider low-bandwidth environments, older devices and practical alternatives to smartphone-only participation.

- Make content more accessible through accurate captions, transcripts and carefully reviewed translations when appropriate.

- Do not make essential ministry participation depend on an expensive device or constant connectivity when a reasonable alternative can exist.

### 3.10 Honesty about technology

**Commitment:** Be accurate about what Hosanna's software does, what it does not do and how reliably it works.

- Do not claim that software guarantees safeguarding, legal compliance, security, accuracy or successful outcomes.

- Communicate meaningful limitations, dependencies, risks and failure states.

- Distinguish shipped functionality from planned, experimental and proposed functionality.

- Do not present AI output as verified fact or imply that automation is infallible.

- Do not conceal consequential automated processing or make product claims unsupported by actual behaviour.

- Prefer dependable, well-understood functionality over impressive demos that fail in real church environments.

### 3.11 Biblical integrity and theological humility

**Commitment:** Let Hosanna's Christian convictions inform the company and its products, while respecting that churches are responsible for their own doctrine, teaching and pastoral leadership.

- Do not treat Scripture as merely a source of engagement material or use biblical language to disguise manipulative product practices.

- Do not build AI features that claim to settle doctrinal questions, generate authoritative interpretations or replace responsible teaching and study.

- Do not fabricate Scripture quotations, references or theological sources. Where Scripture text or references are surfaced, preserve translation/source information and make errors correctable.

- Do not imply that Hosanna endorses a church's doctrine merely because it uses the platform.

- Do not pretend the company has no convictions. Be clear about the Christian principles that guide its own conduct and product boundaries.

- Do not use automated systems or simplistic denominational labels to judge theological faithfulness.

- When a product decision raises a genuine conflict with Hosanna's convictions, escalate it to accountable human leadership rather than delegating the decision to AI or hiding it in an algorithm.

## 4. Media and communication boundary

Media tools are not automatically beneficial or harmful. Their value depends on the purpose and the way they are used. Hosanna may support communication when it improves access, understanding, preservation or participation. It should not build features whose primary purpose is to maximise reach, virality or persuasive influence over an audience.

**Appropriate direction:**

- Accurate captions and transcripts to make sermons and teaching accessible.

- Searchable archives that help a congregation find previously published material.

- Audio alternatives and accessibility support.

- Carefully reviewed translations that make existing material accessible across languages.

- Faithful distribution of source material without changing its meaning or context.

**Direction to avoid:**

- Automated viral clips, engagement ranking or growth optimisation for religious content.

- AI-generated sermons, testimonies or doctrinal teaching presented as the church's own human-authored work.

- Tools designed to manipulate emotion, manufacture authority or maximise compulsive consumption.

- Transformations that strip material of context or obscure material edits.

## 5. Customer and acceptable-use approach

Hosanna's product principles describe how Hosanna itself should behave. They are not a claim that Hosanna can determine the complete theological correctness of every customer church.

- Publish clear, accessible guidelines describing intended use, prohibited misuse, safety expectations and the company's Christian identity.

- Apply legal, safety, privacy and acceptable-use requirements consistently and transparently.

- Do not presume that a church's denominational identity alone determines whether it may use Hosanna.

- Do not imply endorsement of customer content, teaching or practices through platform access.

- Handle genuine conflicts with company convictions through a documented, human-led process with clear reasoning, rather than automated theological classification.

- Where a feature enables public publishing or sensitive activity, provide controls and reporting paths appropriate to the risk.

## 6. Applying the principles to product decisions

Use this review when considering a new application, major feature, AI capability, sensitive data workflow, significant integration or material change to pricing and product behaviour. It is not necessary to run a formal review for every routine UI adjustment.

1.  **Ministry value:** What real ministry or operational problem does this solve, and for whom?

2.  **Human responsibility:** Which decisions must remain with a person? Who is accountable?

3.  **Truth and context:** Could this mislead, fabricate, manipulate or remove important context?

4.  **Accountability:** Can important actions be understood, attributed, reviewed and corrected?

5.  **Privacy and dignity:** What information is genuinely necessary, who can access it and for how long?

6.  **Practicality:** Is the workflow usable by the intended church, and is the complexity justified?

7.  **Interconnection:** Which application owns the data and workflow? Are we duplicating another system?

8.  **Stewardship:** Are the development, operational and financial costs proportionate and sustainable?

9.  **Accessibility:** Who might be excluded, and what reasonable alternatives or accommodations are needed?

10. **Honesty:** Are limitations, automation and product status represented accurately?

11. **Theological humility:** Does this respect Hosanna's Christian convictions without pretending that software replaces the church's responsibility for doctrine and pastoral leadership?

A weak or unresolved answer should lead to revision, additional discovery or a deliberate decision not to proceed. High-risk questions involving safeguarding, privacy, security, financial authority or theological integrity must be reviewed by appropriately responsible people before release. The checklist is a decision aid, not a numerical score or a way to rubber-stamp a predetermined feature.

## 7. How success should be understood

Hosanna should evaluate success through a balanced view of usefulness, trust and sustainability, not through engagement metrics alone.

- Are churches spending less time on avoidable administration?

- Are volunteers and leaders able to fulfil responsibilities more reliably?

- Are people and sensitive information being treated with dignity?

- Are workflows understandable, accessible and dependable in real church environments?

- Are applications integrating without duplicating data or confusing ownership?

- Can churches afford and sustain the tools they rely on?

- Can Hosanna maintain the products responsibly over time?

Usage and adoption data can help answer these questions, but should not replace them.

## 8. Review and maintenance

- Use these principles during product discovery and major architecture decisions.

- Review AI, media, safeguarding, privacy and financial features against the relevant principles before release.

- Revisit the document when Hosanna's convictions, product scope, legal context or operating model materially changes.

- Record significant exceptions and their rationale. An exception should be explicit, approved by an accountable person and time-bounded where appropriate.

- Keep detailed policies (security, privacy, safeguarding, acceptable use, AI usage and incident response) as separate documents that implement these principles.

## 9. Related internal material

- [Hosanna suite product direction](https://github.com/Apoll011/hosanna-suite/blob/main/docs/FUTURE_DIRECTION.md)
