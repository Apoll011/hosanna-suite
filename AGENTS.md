# Hosanna Suite: agent handbook

Repository guidance for **any** coding agent working in this monorepo. Prefer this file + `docs/` over inventing product or architecture context.

**Owner:** Apoll0_11 (software engineer). Prefer asking questions over guessing. Tone: clear and direct, with enough explanation that the system change is understandable, not a dump of every file touched.

---

## 1. What this file is (and alternatives)

| File                   | Best for                                                                     |
| ---------------------- | ---------------------------------------------------------------------------- |
| **`AGENTS.md` (this)** | Portable, cross-tool handbook (Cursor, Claude Code, Codex, …). **Use this.** |
| `CLAUDE.md`            | Claude Code–specific shorthand                                               |

Do **not** duplicate this handbook elsewhere unless asked. Per-app extras can live later as `apps/<app>/AGENTS.md` when a surface needs deeper local rules.

---

## 2. Repo map (bare essentials)

```
apps/auth      → auth.hosanna.live (Better Auth UI, /home hub, billing, notifications APIs)
apps/studio    → studio.hosanna.live (Vite planning dashboard, local-first)
apps/planning  → Planning workspace (Vite, standalone app over shared workspace packages)
apps/api       → api.hosanna.live (replication, domain APIs, MCP)
apps/saas      → hosanna.live marketing
packages/*     → shared: auth, ui, db, i18n, chordpro, workspace-data, print, demo, …
docs/          → architecture + product direction (read before inventing)
```

Package manager: **pnpm** + **turbo**. Node ≥ 24.

Useful commands (from suite root):

```bash
pnpm install
pnpm --filter @hosanna/auth build
pnpm --filter @hosanna/auth-app dev      # auth ~5174
pnpm --filter @hosanna/studio dev
pnpm --filter @hosanna/planning dev
pnpm --filter @hosanna/api dev
pnpm typecheck
pnpm test
pnpm openapi:generate                    # rebuild OpenAPI spec and @hosanna/types
pnpm openapi:check                       # fail on stale spec/types (run in CI)
```

---

## 3. Docs: when to read / update

### Mandatory before non-trivial work (pick what matches the task)

| Task                                                            | Read first                                                                                                                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Anything cross-cutting / “where does X live?”                   | [`docs/architecture/README.md`](docs/architecture/README.md)                                                                                                             |
| Auth, sessions, RBAC, Stripe                                    | [`docs/architecture/platform/auth-and-billing.md`](docs/architecture/platform/auth-and-billing.md)                                                                                         |
| Home, App Switcher, AccountMenu, personal settings / app scopes | [`docs/architecture/platform/suite-hub-and-preferences.md`](docs/architecture/platform/suite-hub-and-preferences.md)                                                                       |
| UI / visual work                                                | [`docs/hosanna-visual-language.md`](docs/hosanna-visual-language.md) **and** current tokens in `apps/studio/src/index.css` / `apps/auth/app/globals.css` / `packages/ui` |
| Longer product direction                                        | [`docs/FUTURE_DIRECTION.md`](docs/FUTURE_DIRECTION.md) (vision; do not treat unfinished ideas as shipped)                                                                |

### Optional / deeper (as needed)

- [`docs/architecture/core/data-and-sync.md`](docs/architecture/core/data-and-sync.md), [`docs/architecture/core/clients.md`](docs/architecture/core/clients.md), [`docs/architecture/core/backend-internals.md`](docs/architecture/core/backend-internals.md)
- [`docs/architecture/platform/notifications.md`](docs/architecture/platform/notifications.md), [`docs/architecture/guides/mcp-domain-packs.md`](docs/architecture/guides/mcp-domain-packs.md)
- App READMEs under `apps/*/README.md`
- MCP skill docs under `apps/api/docs/mcp/`

### Docs vs code

If docs and code disagree: **ask the human** before choosing. Do not silently “fix” docs to match a guess.

### Updating docs

On **biggish** behavior or architecture changes, update the relevant `docs/` (and visual-language when UI patterns move) **without waiting to be asked**. Skip doc churn for tiny local fixes.

---

## 4. How to work with the human

1. **Ask questions** when requirements, tradeoffs, or docs/code conflicts are unclear. Prefer questions over inventing product decisions.
2. **Creative control** only when explicitly given; otherwise propose options / ask.
3. Use **plan mode** for multi-file or architecture-shaped work.
4. End of a meaningful change: explain **the system that was built or changed** (how it fits together), not only a file list.
5. Skills: use project/global agent skills when relevant (see §12). Hosanna docs and this handbook beat generic skill advice when they conflict.

---

### Outcome and scope

- Optimize for the user's intended outcome and correctness, not the smallest diff or fewest steps.
- “Surgical” means avoiding unrelated changes, not settling for a narrow or superficial fix. Trace the relevant flow and address the root cause, dependent call sites, and required tests or docs so the requested outcome works end to end.
- For broad requests, inspect enough context to choose a fit-for-purpose solution. Do not silently reinterpret them as the smallest possible task. Ask only when scope or a consequential product/architecture choice is genuinely unclear; otherwise make a reasonable complete implementation.
- Keep the solution proportionate: avoid unrelated refactors, speculative additions, and over-engineering. A small diff is good only when it fully solves the problem.

## Writing and response style

- Do not use em dashes in agent responses, comments, commit messages, or documentation. Use commas, parentheses, colons, or separate sentences instead.
- Prefer concise, direct sentences.
- Avoid filler such as “Sure,” “Absolutely,” or “Great question.”
- Do not restate the user's request unless clarification is needed.
- Use sentence case for headings.
- Use ASCII punctuation by default.
- Do not use emojis unless the user requests them or an existing output format requires them.
- Explain decisions and tradeoffs briefly, not as long essays.
- This style applies to agent communication and repository guidance, not intentional product copy or localization.

## Ambiguity and decisions

- Ask before making product, UX, schema, security, billing, destructive-data, or public API decisions.
- Make a reasonable local implementation choice without asking when the existing pattern is clear, the behavior is backwards-compatible, and the change is easy to revise.
- When asking a question, present the recommended option first and explain the consequence briefly.
- Do not ask for confirmation of routine edits, formatting, targeted tests, or non-destructive inspection.

## Existing changes

- Inspect `git status` before editing.
- Treat all pre-existing modifications as user-owned.
- Never revert, overwrite, or reformat that work. Keep files you did not touch out of your commits (§5).
- If a requested change overlaps a modified hunk, inspect it carefully and preserve the user's intent.
- If the overlap makes the requested change unsafe, stop and ask.

## 5. Git and branches

- Default branch for work: **`develop`**. Do not create feature branches unless explicitly told.
- **Commit as you go** in coherent batches (conventional commits). Each batch should contain related changes that form a reviewable unit.
- Conventional commit style (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`). Focus the subject on **why**.
- **Never co-author / co-sign commits** (no `Co-authored-by`, no amending authorship onto the human’s commits, no agent trailer that attributes the commit to the model).
- Do not force-push, skip hooks, or rewrite shared history unless explicitly requested.
- Do not push unless asked.
- **Human commits during work:** If while working you notice the git tree is clean, files were committed, or new commits appeared, it was the human. Adapt, verify context, and continue.
- **When the human says “commit”:** stage only the files you touched, plus their generated companions (lockfile, OpenAPI spec/types).
  - Every changed file is yours → commit them all.
  - Other files changed too (human edits, another agent, other tooling) → leave those alone and commit only your files. Do not stop to ask.
  - A file you touched that also holds someone else's edits → commit the file whole, as-is. Do not split hunks, stash parts, or read the diff to separate authorship.
- **Package versions:** every app and package `package.json` under `apps/*` and `packages/*` carries a `version`; bump the packages you changed, in the same commit.
  - **Patch** (`1.2.3` → `1.2.4`) for low to moderate work: fixes, refactors, internal wiring, copy, styles, tests, small UI or behavior tweaks.
  - **Minor** (`1.2.3` → `1.3.0`) for bigger work: a new feature, exported API or component, route, user-visible surface, or a behavior/schema change consumers must know about.
  - Do not bump majors unless the human asks, and do not bump packages you did not change. Workspace dependencies use `workspace:*`, so no dependency ranges need editing.

---

## 6. Comments (hard rule)

Comments are rare. Default is **no comment**. If the type, name, or call site already says it, **do not comment it**. Explaining a change, a race you fixed, or how two apps sync belongs in the **commit message / chat**, never above the code.

### Forbidden (delete these; never add them)

- Inline narration of what the next lines do:  
  `// From Music / other products, stamp returnUrl so Home can send the user back.`
- Prop / field JSDoc that only restates the type or the obvious UI:  
  `/** Absolute logo URL, or null when the app has no mark yet. */`  
  `/** When missing, shows the coming-soon clock. */`  
  `/** menu = compact code chips for AccountMenu */`
- **Design / fix essays**: “why this exists”, “used so that…”, “prevents lagging X from reverting Y”, “Auth ↔ Studio update live”, multi-sentence JSDoc on a field whose name is already clear (`revisedAt`, `syncThemeFromSharedCookie`, …)
- “Why we changed it” / history / “this used to” / “never do X” / “IMPORTANT” / “NOTE:”
- Changelog-style blurbs above components whose classes already express the behavior
- JSDoc on every export “for completeness”
- CSS comments that lecture about past bugs (`/* never a universal * transition */`) unless the trap is truly non-obvious **and** still active

**Litmus test:** if deleting the comment does not make a careful reader misunderstand an active, non-obvious invariant, delete it. Prefer renaming the symbol over documenting a vague one.

### Allowed (rare)

- A non-obvious invariant or subtle bug trap that **code and names cannot express** (one short line, present tense, no history)
- A required external constraint (protocol, vendor quirk) with no clearer name/API
- Existing license headers already used by the repo; do not invent new banner noise

When editing a file, **strip narrative comments you would not be allowed to add** in the hunk you touch (don’t drive-by-delete unrelated docs, but don’t leave your own narration behind).

---

## 7. TypeScript and code quality

- Avoid `any`. Avoid needless `| undefined` / optional soup; model domain types so absence is explicit and intentional.
- Prefer existing package APIs over copying logic across apps.
- Stay on task by completing the requested outcome, not by minimizing the diff. Avoid unrelated refactors and speculative additions.
- Match local style (imports, components, naming) in the files you touch.

### Suggested package boundaries

- `@hosanna/auth`: shared auth factory helpers, suite registry, **personal-settings** store + scope registry. Apps configure a host (`configurePersonalSettings`); they do not reimplement the store.
- `@hosanna/auth/server`: server-only Better Auth factory; do not import from Vite/Studio client bundles.
- `@hosanna/ui`: shared chrome (App Switcher, AccountMenu, SuiteAppIcon, primitives, `usePersonalSettings`, and `useMarqueeSelection`). Prefer these over one-off copies.
- Planning owns its app routes, locales, and page implementations. Shared auth, domain data, API, and replication behavior belongs in `@hosanna/auth`, `@hosanna/workspace-data`, or `@hosanna/replication`, not in imports from `apps/studio`.
- `@hosanna/demo`: shared demo flags, account/workspace fixtures, deterministic sample data, and demo seeding/cleanup. Keep product UI and route-specific redirects in the host app.
- `@hosanna/print`: shared print models, layouts, templates, preview behavior, and `usePreviewSettings`. Hosts provide their own auth, permissions, locale, and organization settings through the print runtime.
- `@hosanna/workspace-data/react`: shared song, folder, and collection data hooks. Keep agenda/services hooks local when they are app-owned.
- Studio and Planning both use `@hosanna/ui` workspace shell primitives. Keep app navigation and page behavior host-owned.
- `@hosanna/db` / Prisma: schema and migrations; treat destructive DB ops as forbidden (see §10).
- App-scoped prefs → `registerAppSettingsScope` / `apps.<id>` (see suite-hub doc). Do not dump app-only keys onto root personal settings.
- Shared user-facing copy that crosses apps → `@hosanna/i18n`. Truly app-specific strings may live in that app’s locale files.

### API changes & OpenAPI contract (hard rule)

Any change to API routes, query params, request bodies, or responses in `apps/api` or `apps/auth` **must** update the corresponding OpenAPI generator definitions.

- Never edit `packages/types/openapi.yaml` directly by hand.
- Run `pnpm openapi:generate` to regenerate the contract and TypeScript types.
- Verify freshness with `pnpm openapi:check` before committing. CI fails on any uncommitted contract drift.

Adding a whole new suite app involves more than prefs (catalog registry, URLs, i18n keys, etc.). Follow existing architecture docs when that work comes up; **do not** paste a full “how to add an app” essay into every change.

---

## 8. Tests

- Prefer **adding tests with features** as they land (unit/integration where the package already tests).
- Goal: strong coverage over time even if the human does not enjoy writing tests personally.
- Do not invent a parallel test stack; use what the package/app already uses (`tsx --test`, app harnesses, etc.).
- Fix or extend tests when you break them.

### Playwright e2e (root `tests/`)

Root Playwright covers **saas** (marketing), **auth** (login/register/validation), and **studio** (demo + unauth redirects). Config: `playwright.config.ts` (auto-starts the three apps).

```bash
pnpm test:e2e                 # full suite
pnpm test:e2e:planning        # Planning protected-route and demo coverage
pnpm test:e2e --project=saas  # or auth / studio
pnpm test:e2e:ui              # interactive
```

**After big UI changes, run e2e before you call the work done**; do not wait to be asked. That includes layout/nav overhauls, auth/marketing page redesigns, shared `@hosanna/ui` chrome changes, demo/sidebar/toolbar flows, or anything that moves labels, routes, CTAs, or `data-tour` hooks the specs rely on.

- Update or add specs in `tests/saas/`, `tests/auth/`, `tests/studio/` when the UI contract changes (roles, labels, hrefs, `data-tour`).
- Prefer stable locators (`getByRole`, `data-tour`) over brittle CSS/class chains.
- Tiny CSS-only tweaks with no user-visible flow change: skip e2e unless something already fails.

---

## 9. UI and i18n

- Before UI work: read [`docs/hosanna-visual-language.md`](docs/hosanna-visual-language.md) **and** the live tokens/components. If the doc is behind the code, **update the doc** as part of the work.
- Treat the visual-language doc as the detailed UI brief. Follow its Apple-aligned principles: purposeful hierarchy, familiar and predictable interactions, immediate feedback, adaptive layouts, accessibility, and restrained motion. Apple is a design reference, not a request to copy platform-specific visuals or override Hosanna's tokens.
- Use `@hosanna/ui` components and interaction patterns before creating local equivalents. For selection menus, start with `SpringDropdown`; for transient card-like panels, popovers, and menus, use the shared `usePresence` plus `.hosanna-surface-enter` / `.hosanna-surface-exit` pattern, anchored to the trigger. Keep paired open/close motion, reduced-motion support, and keyboard/accessibility behavior. Static content cards do not need entrance animation.
- Per-app accent from `SUITE_APP_REGISTRY` (`applySuiteAppAccent` / CSS vars); Figtree chrome; shared `@hosanna/ui`. No second unrelated brand system.
- Suite chrome (home grid, App Switcher, AccountMenu, theme transitions) is part of the product language; keep Auth and Studio aligned.
- **i18n:** strings shared across apps → `@hosanna/i18n` (`suite.*`, etc.). Strings only used inside one app → that app’s locale files.
- **Shared components own their i18n:** any reusable UI in `packages/*` (not just AccountMenu / App Switcher) must keep default user-facing copy in `@hosanna/i18n` and resolve it inside the component (pass `language` when reactive). Hosts must **not** duplicate those strings in every app locale or pipe them through a `labels={{…}}` bag. Host `labels` / custom text only when the surface truly needs different wording (rare exception). Host-specific links/sections may still pass their own labels.
- **Package-owned i18n:** when a package owns its own messages, diagnostics, or user copy (e.g. `@hosanna/chordpro`, `@hosanna/logos-ai`, `@hosanna/auth`), keep an `src/i18n/` folder inside that package with dedicated TypeScript files per language (`pt.ts`, `en.ts`, `es.ts`, and `index.ts`), following the pattern in `@hosanna/logos-ai`.
- **After a substantial UI change:** run Playwright (§8) and fix/extend specs so they match the new UI.

---

## 10. Safety (local / hosted with real data)

This environment often uses **real production-like data** on local and hosted **dev**. Demo mode is rarely the path.

- **Never** drop, wipe, truncate, or “reset” the database (or mass-delete org data) unless the human explicitly orders that exact operation.
- Do not run destructive migration resets (`migrate reset`, `db push --force-reset`, etc.) unless explicitly requested.
- Do not commit secrets. `.env` is local; examples stay in `.env.example` patterns already used by the repo.
- Be careful with billing webhooks, auth session/cookie domains, and replication checkpoints; ask if a change could strand real users or data.

### Optimistic UI

- For server-backed actions, update the UI immediately and assume the action succeeded rather than waiting for the response before showing the result.
- If the request fails, restore or refresh the affected state and show a clear, actionable error. Do not leave the UI showing a success that the server rejected.
- If the submitting modal was closed optimistically, reopen it on failure, preserve the user's input, and show the error in the modal. Use friendly copy, for example: "Sorry, we couldn't process your request. Please try again." Do not expose raw backend errors.

---

## Security and secrets

- Never print, paste, commit, or transmit secrets, tokens, cookies, private keys, or production credentials.
- Redact secrets from command output and final responses.
- Do not add telemetry, external services, or network calls without explicit approval.
- Treat authentication, authorization, billing, webhooks, file uploads, and user-controlled HTML as security-sensitive.
- For security-sensitive changes, validate both allowed and denied paths.

## Dependencies and generated files

- Reuse existing dependencies and utilities before adding a package.
- Do not add a dependency for functionality that can be implemented with existing platform APIs or repository helpers.
- After dependency changes, update the lockfile and validate the affected package.
- Do not manually edit generated files. Modify the generator or source definition instead.
- Regenerate affected files and verify that the generated diff contains only expected changes.

## Validation

- Run the smallest validation command that fully covers the change first. Do not use a narrow check as a substitute for validating the affected behavior.
- For TypeScript changes, run the affected package typecheck or test command.
- For API contract changes, run both generation and freshness checks.
- For UI changes, run the relevant browser test when routes, labels, accessibility roles, or interaction behavior changes.
- Report the exact commands run and whether they passed.
- Do not claim a change is tested if only static inspection was performed.

## 11. Personal settings & suite shell (pointer only)

Canonical write-up: [`docs/architecture/platform/suite-hub-and-preferences.md`](docs/architecture/platform/suite-hub-and-preferences.md).

Short rules:

- Core cross-app prefs: `theme`, `language` (+ theme cookie / boot script).
- App prefs: scoped under `apps.<id>` via `defineAppSettingsScope` / `registerAppSettingsScope`.
- Preserve unknown `apps.*` on every metadata merge/write.
- Catalog: `SUITE_APP_REGISTRY` + `GET /api/suite/apps`; clients SWR-cache; home + App Switcher share it.

---

## 12. Agent skills

Discover/install via [`npx skills`](https://skills.sh/) (`npx skills find …`, `npx skills add …`). Project skills may live under `.agents/` (gitignored). Prefer skills that match this stack; **Hosanna docs win** over generic design/React advice when they conflict.

Installed in this project’s `.agents/skills/` (gitignored). Re-run `npx skills list -p` to refresh.

**Frontend / UI:** `frontend-design`, `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines`, `building-components` (from `vercel/components.build`), `vercel-react-view-transitions`, `tailwind-4-docs`; **defer to** `docs/hosanna-visual-language.md` when design skills conflict.

**Monorepo:** `turborepo`, `monorepo-management`

**Auth / backend / DB:** `better-auth-best-practices`, `better-auth-security-best-practices`, `supabase`, `supabase-postgres-best-practices`, `prisma-client-api`, `prisma-cli`, `prisma-database-setup`

**AI / MCP:** `mcp-builder`

**Testing:** `webapp-testing`, `vitest`, `javascript-testing-patterns`, `playwright-best-practices`, `playwright-cli`

**TypeScript / Next / CF:** `typescript-advanced-types`, `typescript-best-practices`, `nextjs-app-router-patterns`, `nextjs-on-cloudflare`

**Other:** `vercel-flags`

Search more with `npx skills find <query>` ([skills.sh](https://skills.sh/)).

---

## 13. Definition of done (typical patch)

1. Questions resolved for unclear product/architecture choices.
2. The requested outcome is solved at its root cause, including directly dependent call sites.
3. Code matches existing patterns; comments only if strictly necessary.
4. Types clean (`any` avoided); relevant package/app typecheck.
5. Tests added/updated with the feature when there is a natural place for them.
6. **API / route / validator changes:** update the OpenAPI generator definitions, run `pnpm openapi:check` clean, and commit the updated `packages/types/openapi.yaml` and `src/schema.ts`.
7. **Big UI changes:** `pnpm test:e2e` (or the relevant `--project`) run green; Playwright specs updated if labels/routes/`data-tour` changed.
8. Docs / visual-language updated on biggish or UI-direction changes.
9. Package versions bumped (patch or minor, §5), conventional commit for the completed batch (no co-authors).
10. Short explanation of **what system now exists or how it changed**.
