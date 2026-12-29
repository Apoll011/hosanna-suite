# Hosanna Suite: agent handbook

Repository guidance for coding agents working in this monorepo. Prefer this file, `docs/`, and app READMEs over guessing.

**Owner:** Apoll0_11. Tone: clear and direct. Explain how a system change fits together, not just a list of files.

`AGENTS.md` is the shared repository instruction file. Local tooling under `.agents/`, `.claude/`, `.codex/`, and `.github/agents/` is gitignored and is not shared guidance. Add `apps/<app>/AGENTS.md` or `packages/<pkg>/AGENTS.md` only when that surface has genuinely distinct rules.

## 1. Repository shape

| Path            | Role                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `apps/auth`     | auth.hosanna.live. Next.js App Router (React): Better Auth, `/home` hub, account, billing, notifications |
| `apps/studio`   | studio.hosanna.live. Preact + Vite PWA: ChordPro song library and service planning, local-first          |
| `apps/planning` | planning.hosanna.live. Preact + Vite PWA: calendar, events, services, availability, responsibilities     |
| `apps/api`      | api.hosanna.live. Express + TypeScript: REST, replication, AI, and MCP at `/mcp`                         |
| `apps/saas`     | hosanna.live. TanStack Start + Vite marketing site                                                       |
| `packages/*`    | Shared packages: auth, ui, db, i18n, workspace-data, replication, print, demo, chordpro, types, ...      |
| `tests/`        | Root Playwright e2e suite                                                                                |
| `docs/`         | Product and architecture docs; start at `docs/README.md`                                                 |

Node 24 (`>=24 <25`), pnpm 11.24.0, Turbo. Deploys run through `.github/workflows/deploy.yml` on Cloudflare Workers: `develop` targets dev/preview, `main` targets production. Do not run deploy commands unless asked.

## 2. Commands

From the repository root:

```bash
pnpm install

# apps
pnpm --filter @hosanna/auth build          # required before starting @hosanna/auth-app dev
pnpm --filter @hosanna/auth-app dev        # http://localhost:5174
pnpm --filter @hosanna/studio dev          # http://localhost:5173
pnpm --filter @hosanna/planning dev        # http://localhost:5175
pnpm --filter @hosanna/api dev             # http://localhost:3000
pnpm --filter @hosanna/saas dev            # http://localhost:8080

# validation
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm --filter <package> typecheck|test|lint # focused check
pnpm test:workspace                        # root scripts, turbo, CI, locale health
pnpm format                                # Prettier write
```

Contract and database:

```bash
pnpm openapi:generate                      # rebuild packages/types/openapi.yaml + src/schema.ts
pnpm openapi:check                         # fail on contract drift (CI)
pnpm db:generate                           # Prisma client
pnpm db:migrate:dev                        # create/apply a migration in development
pnpm db:migrate                            # apply pending migrations
```

Local configuration lives in ignored `.env` files. Copy from `.env.example` where present (`apps/api`, `apps/auth`, `apps/saas`, `apps/studio`, `packages/db`). Local API setup also needs `packages/db/.env` for the Prisma CLI (`DATABASE_URL`, `DIRECT_URL`). Never commit `.env*` files; `.env.example` is the only tracked pattern.

## 3. Docs: when to read or update

| Task                                                          | Read first                                                                                                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-cutting / "where does X live?"                          | [`docs/README.md`](docs/README.md), [`docs/architecture/README.md`](docs/architecture/README.md)                                                                                      |
| Auth, sessions, RBAC, Stripe                                  | [`docs/architecture/platform/auth-and-billing.md`](docs/architecture/platform/auth-and-billing.md)                                                                                    |
| Home, App Switcher, AccountMenu, personal settings/app scopes | [`docs/architecture/platform/suite-hub-and-preferences.md`](docs/architecture/platform/suite-hub-and-preferences.md)                                                                  |
| UI / visual work                                              | [`docs/hosanna-visual-language.md`](docs/hosanna-visual-language.md) and live tokens in `packages/ui/src/styles/tokens.css`, `apps/auth/app/globals.css`, `apps/studio/src/index.css` |
| API contract                                                  | [`docs/openapi.md`](docs/openapi.md)                                                                                                                                                  |
| Longer product direction                                      | [`docs/FUTURE_DIRECTION.md`](docs/FUTURE_DIRECTION.md) (vision; do not treat unfinished ideas as shipped)                                                                             |

Deeper references as needed: [`docs/architecture/core/`](docs/architecture/core/) (`clients.md`, `backend-internals.md`, `data-and-sync.md`), [`docs/architecture/platform/notifications.md`](docs/architecture/platform/notifications.md), [`docs/architecture/guides/mcp-domain-packs.md`](docs/architecture/guides/mcp-domain-packs.md), app READMEs under `apps/*/README.md`, and MCP docs under `apps/api/docs/mcp/`.

- If docs and code disagree, ask the human before choosing. Do not silently "fix" docs to match a guess.
- On biggish behavior or architecture changes, update the relevant docs without waiting to be asked, including [`docs/hosanna-visual-language.md`](docs/hosanna-visual-language.md) when UI patterns move. Skip doc churn for tiny local fixes.

## 4. Working with the human

- Ask before product, UX, schema, security, billing, destructive-data, or public API decisions. Present the recommended option first and explain the consequence briefly.
- Make reasonable local implementation choices without asking when the existing pattern is clear, the change is backwards-compatible, and revision is easy.
- Plan multi-file or architecture-shaped changes before editing.
- Solve the requested outcome at its root cause, including dependent call sites, tests, and docs. Do not settle for a superficial fix or expand into unrelated refactors.
- Do not ask for confirmation of routine edits, formatting, targeted tests, or non-destructive inspection.
- End a meaningful change by explaining what system now exists or changed and how the parts fit together.
- Use relevant agent skills (section 10). Hosanna docs and this handbook win over generic skill advice when they conflict.

Writing and response style:

- Do not use em dashes in responses, comments, commit messages, or documentation. Use commas, parentheses, colons, or separate sentences.
- Keep sentences concise and direct. Skip filler and avoid restating the request.
- Use sentence case headings, ASCII punctuation, and no emojis unless requested or the output format requires it.
- Explain decisions and tradeoffs briefly, not as long essays.
- These rules apply to agent communication and repository guidance, not intentional product copy or localization.

## 5. Git and existing changes

- Inspect `git status` before editing. Treat pre-existing modifications as user-owned. Never revert, overwrite, or reformat that work. Preserve the user's intent; if overlap makes a requested change unsafe, stop and ask.
- Default branch is `develop`. Do not create feature branches unless explicitly told.
- Commit as you go in coherent, reviewable batches using conventional commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`). Focus the subject on why.
- Never co-author or co-sign commits (no `Co-authored-by`, no agent trailer, no amending authorship onto human commits).
- Do not force-push, skip hooks, or rewrite shared history unless explicitly requested. Do not push unless asked.
- If the tree becomes clean or new commits appear during work, the human committed. Adapt, verify context, and continue.
- When asked to commit, stage only files you touched plus generated companions (lockfile, OpenAPI spec/types):
  - If every changed file is yours, commit them all.
  - If others also changed files, leave those alone and commit only yours. Do not stop to ask.
  - If a file you touched also contains someone else's edits, commit it whole as-is. Do not split hunks, stash parts, or audit authorship.
- Package versions: every `package.json` under `apps/*` and `packages/*` carries a `version`. Bump packages you changed in the same commit.
  - Patch (`1.2.3` -> `1.2.4`) for fixes, refactors, internal wiring, copy, styles, tests, and small UI or behavior tweaks.
  - Minor (`1.2.3` -> `1.3.0`) for new features, exported APIs or components, routes, user-visible surfaces, or behavior/schema changes consumers must know about.
  - Do not bump majors unless asked, and do not bump packages you did not change. Workspace dependencies use `workspace:*`, so dependency ranges do not need editing.

## 6. Code conventions

### Comments (hard rule)

Default to no comment. If the type, name, or call site already says it, do not comment it. Explain a change, fixed race, or cross-app sync in the commit message or chat, not above the code.

Forbidden:

- Inline narration of what the next lines do.
- Prop or field JSDoc that restates the type or obvious UI behavior.
- Design or fix essays, history ("why we changed it", "this used to"), and multi-sentence JSDoc on clear fields such as `revisedAt` or `syncThemeFromSharedCookie`.
- Changelog-style blurbs, JSDoc on every export, and CSS comments lecturing about past bugs unless the trap is non-obvious and still active.

Allowed (rare):

- One short present-tense line for a non-obvious invariant or bug trap that code and names cannot express.
- A required external protocol or vendor constraint with no clearer API.
- Existing license headers already used by the repo; do not invent banners.

Litmus test: if deleting the comment would not make a careful reader misunderstand an active, non-obvious invariant, delete it. Prefer clearer naming. When editing a file, strip narrative comments in the hunk you touch; do not drive-by-delete unrelated docs.

### TypeScript and package boundaries

- Avoid `any` and needless `| undefined`. Model absence explicitly in domain types.
- Prefer existing package APIs over copying logic across apps. Match local style and keep changes on task.
- `@hosanna/auth`: shared auth helpers, suite registry, personal settings store and scope registry. Apps configure a host (`configurePersonalSettings`) and do not reimplement the store. `@hosanna/auth/server` is server-only; never import it into Vite/Studio client bundles.
- `@hosanna/ui`: shared chrome (App Switcher, AccountMenu, SuiteAppIcon, primitives, `usePersonalSettings`, `useMarqueeSelection`) and workspace shell primitives. Prefer these over local copies. Studio and Planning keep app navigation and page behavior host-owned.
- Planning owns its routes, locales, and page implementations. Shared auth, data, API, and replication behavior lives in `@hosanna/auth`, `@hosanna/workspace-data`, or `@hosanna/replication`, not imports from `apps/studio`.
- `@hosanna/workspace-data/react`: shared song, folder, and collection hooks. Keep agenda/services hooks local when app-owned.
- `@hosanna/demo`: demo flags, account/workspace fixtures, deterministic data, seeding, and cleanup. Keep product UI and route redirects in the host app.
- `@hosanna/print`: print models, layouts, templates, preview behavior, and `usePreviewSettings`. Hosts provide auth, permissions, locale, and organization settings through the print runtime.
- `@hosanna/db` / Prisma: schema and migrations. Destructive DB operations are forbidden; see section 9.
- Personal settings: core prefs are `theme` and `language` (theme cookie/boot script). App prefs live under `apps.<id>` via `defineAppSettingsScope` / `registerAppSettingsScope`; keep app-only keys out of root settings, and preserve unknown `apps.*` on every metadata merge or write. Catalog: `SUITE_APP_REGISTRY` + `GET /api/suite/apps`, SWR-cached and shared by Home and App Switcher.
- Cross-app copy belongs in `@hosanna/i18n`; app-only strings live in that app's locales. Shared components own their default copy in `@hosanna/i18n` and resolve it inside the component (pass `language` when reactive). Hosts do not duplicate those strings or pipe them through a `labels={{...}}` bag except for rare wording differences. Package-owned messages or diagnostics keep dedicated files in `src/i18n/` (`pt.ts`, `en.ts`, `es.ts`, `index.ts`), following `@hosanna/logos-ai`.

### API changes and OpenAPI contract (hard rule)

Any change to routes, query params, request bodies, or responses in `apps/api` or `apps/auth` must update the OpenAPI generator definitions. Schema sources are `apps/api/src/openapi/` and `apps/auth/lib/openapi/` (see [`docs/openapi.md`](docs/openapi.md)).

- Never hand-edit `packages/types/openapi.yaml` or `packages/types/src/schema.ts`.
- Run `pnpm openapi:generate` to rebuild the contract and TypeScript types.
- Run `pnpm openapi:check` before committing; CI fails on drift in `packages/types`.
- Adding a whole suite app involves the catalog registry, URLs, i18n keys, and more. Follow the existing architecture docs when that work comes up.

## 7. UI, i18n, and optimistic UI

- Before UI work, read [`docs/hosanna-visual-language.md`](docs/hosanna-visual-language.md) and inspect the live tokens and shared components. If the doc lags the code, update the doc in the same change.
- Treat the visual-language doc as the detailed brief. Its Apple-aligned principles are hierarchy, familiar and predictable interaction, immediate feedback, adaptive and accessible layout, and restrained motion. Apple is a design reference, not a request to copy platform visuals or override Hosanna tokens.
- Use `@hosanna/ui` components and patterns before creating local equivalents. For selection menus, start with `SpringDropdown`. For transient panels, popovers, and menus, use `usePresence` with `.hosanna-surface-enter` / `.hosanna-surface-exit` anchored to the trigger, with paired open/close motion, reduced-motion support, and keyboard/accessibility behavior. Static content cards do not need entrance animation.
- Per-app accent comes from `SUITE_APP_REGISTRY` (`applySuiteAppAccent` / CSS vars). Keep Figtree chrome and shared `@hosanna/ui`; do not introduce a second brand system. Suite chrome (Home grid, App Switcher, AccountMenu, theme transitions) is part of the product language; keep Auth and Studio aligned.
- Optimistic UI for server-backed actions: update immediately and assume success. On failure, restore or refresh the affected state and show a clear, friendly error. If a closed submitting modal fails, reopen it, preserve the user's input, and show the error in the modal. Do not expose raw backend errors.
- After a substantial UI change, run Playwright (section 8) and update specs for new roles, labels, routes, or `data-tour` hooks.

## 8. Tests and validation

- Add tests with features when the package or app has an existing place for them. Use the existing stack: most workspaces use `tsx --test`; `apps/saas` uses Vitest; root workspace health uses `node --test`. Do not introduce a parallel test stack. Fix or extend tests when your change breaks them.
- Run the smallest check that fully covers the change first (`pnpm --filter <package> typecheck` or `test`). For workspace-wide changes, run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` as applicable. CI runs `pnpm test:workspace`, `pnpm openapi:check`, typecheck, lint, build, and test.
- API contract changes: run `pnpm openapi:generate` and `pnpm openapi:check`.
- Database schema changes: run `pnpm db:migrate:dev` to create/apply the migration and `pnpm db:generate` to refresh the client. Never reset or wipe the database.
- Playwright: root config `playwright.config.ts` runs projects `saas`, `saas-mobile`, `auth`, `studio`, and `planning`, and auto-starts saas (8080), auth (5174), studio (5173), and planning (5175). Planning also has a dedicated config.

```bash
pnpm test:e2e                       # full root suite
pnpm test:e2e --project=auth        # or studio, saas, saas-mobile, planning
pnpm test:e2e:planning              # dedicated planning config
pnpm test:e2e:ui                    # interactive
```

- Run e2e after big UI changes before calling the work done: layout/nav overhauls, auth or marketing redesigns, shared `@hosanna/ui` chrome changes, demo/sidebar/toolbar flows, or anything changing labels, routes, CTAs, or `data-tour` hooks. Update or add specs under `tests/{saas,auth,studio,planning}/`, preferring stable locators (`getByRole`, `data-tour`) over CSS chains. Skip e2e for tiny CSS-only tweaks unless something fails.
- Report the exact commands run and whether they passed. Do not claim a change is tested if you only inspected code.

## 9. Safety, secrets, and generated files

Local and hosted dev often use real production-like data; demo mode is rarely the path.

- Never drop, wipe, truncate, or reset the database, or mass-delete organization data, unless the human explicitly orders that exact operation.
- Do not run destructive migration resets (`migrate reset`, `db push --force-reset`, or similar) unless explicitly requested. Use migrations.
- Never print, paste, commit, or transmit secrets, tokens, cookies, private keys, or production credentials. Redact secrets from command output and responses.
- Do not commit secrets. `.env` is local; `.env.example` shows required variables.
- Do not add telemetry, external services, or network calls without explicit approval.
- Treat authentication, authorization, billing, webhooks, file uploads, and user-controlled HTML as security-sensitive. For security-sensitive changes, validate both allowed and denied paths.
- Be careful with billing webhooks, auth session/cookie domains, and replication checkpoints. Ask if a change could strand real users or data.
- Reuse existing dependencies and utilities before adding a package. Do not add a dependency for functionality available through platform APIs or repository helpers. After dependency changes, update the lockfile and validate the affected package.
- Do not manually edit generated files. Modify the generator or source, regenerate, and verify the diff contains only expected changes.

## 10. Agent skills

Project skills live in `.agents/skills/` (gitignored); list them with `npx skills list -p`. Discover or install more with `npx skills find <query>` or `npx skills add ...` (see [skills.sh](https://skills.sh/)). Use skills matching this stack, for example frontend/UI, auth/DB, testing, monorepo, and MCP skills. Hosanna docs and [`docs/hosanna-visual-language.md`](docs/hosanna-visual-language.md) win over generic advice when they conflict. Do not add dependencies or external services just to satisfy a skill.

## 11. Definition of done

Before finishing a patch:

1. Unclear product or architecture choices were resolved with the human.
2. The requested outcome is solved at its root cause, including dependent call sites.
3. Comments follow section 6; TypeScript avoids unnecessary `any`; relevant typecheck passes.
4. Tests were added or updated where natural, and relevant checks pass.
5. API or route changes ran `pnpm openapi:generate` and `pnpm openapi:check` clean, with generated files committed when asked.
6. Big UI changes ran the relevant Playwright tests; specs match updated roles, labels, routes, and `data-tour` hooks.
7. Docs and visual-language docs are updated for meaningful changes.
8. Changed packages have their versions bumped (section 5), and work is committed in conventional commits without co-authors when committing.
9. The final response reports exact validation commands and explains what system changed.
