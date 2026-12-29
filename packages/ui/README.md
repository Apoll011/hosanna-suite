# @hosanna/ui

Shared UI primitives, hooks, suite chrome, RBAC helpers, command palette, settings components, workspace shell, icons, and design tokens for Hosanna web apps (`studio`, `planning`, `auth`, and `saas`) and shared UI packages.

This is a private workspace package with source exports only. Consumers transpile and bundle TypeScript and TSX directly; there is no build step.

## Directory structure

```text
src/
  primitives/        Domain-agnostic controls, overlays, feedback, and layout blocks
  hooks/             useFocusTrap, useMarqueeSelection, useOnline, usePersonalSettings, usePresence
  utils/             Pure helpers: cn, accessibility, avatar, image compression, i18n, motion math
  icons/             Shared brand and social SVG icons
  command-palette/   CommandPaletteProvider, useCommandPalette, CommandPalette, trigger
  permissions/       RBAC PermissionsProvider, permission and role hooks, cache helpers, gates
  suite/             Suite chrome: AccountMenu, AppSwitcher, SuiteAppIcon, inbox, catalog helpers
  settings/          SettingsAboutTab and SettingsFeaturesTab
  workspace/         Workspace shell, service forms and modals, batch bar, duration field, sync badge
  styles/            global.css, tokens.css, workspace.css, and CSS type declarations
```

## Where new code belongs

- **Primitives:** domain-agnostic UI building blocks such as `Button`, `Input`, `Modal`, `Tabs`, `SpringDropdown`, and toasts. They must not embed Hosanna catalog URLs, auth redirects, or worship domain concepts.
- **Hooks and utilities:** reusable browser or React hooks and pure helpers, including motion math, class merging, accessibility helpers, and shared `@hosanna/i18n` resolution.
- **Suite chrome:** components shared across Hosanna products, such as `AccountMenu`, `AppSwitcher`, `SuiteAppIcon`, `ExternalAuthRedirect`, and inbox components.
- **Workspace components:** layout and worship-planning components shared by workspace apps, including `WorkspaceFrame`, `WorkspaceSidebar`, `WorkspaceAddressBar`, `SyncStatusBadge`, `BatchActionFloatingBar`, `DurationField`, and service components and modals.
- **App-specific code:** route pages, app data bindings, local workflows, and single-app modals stay in `apps/<app>/`.

## Entry points

Root `@hosanna/ui` re-exports the main public modules. Focused subpath exports are available for narrower imports:

- `@hosanna/ui/primitives`
- `@hosanna/ui/hooks`
- `@hosanna/ui/utils`
- `@hosanna/ui/motion` (`src/utils/motion.ts`)
- `@hosanna/ui/icons`
- `@hosanna/ui/command-palette`
- `@hosanna/ui/permissions`
- `@hosanna/ui/suite`
- `@hosanna/ui/settings`
- `@hosanna/ui/workspace`
- `@hosanna/ui/spring-dropdown`
- `@hosanna/ui/notification-chat-box`
- `@hosanna/ui/css` (`src/styles/global.css`)
- `@hosanna/ui/tokens.css` (`src/styles/tokens.css`)
- `@hosanna/ui/workspace.css` (`src/styles/workspace.css`)

## Internal conventions

- Internal imports within `src/` use relative paths, not `@/` aliases, because apps consume the package directly from source.
- Top-level module directories expose an `index.ts` barrel used by `src/index.ts` and subpath exports.
- Keep `"use client"` directives on modules that use React client hooks, DOM refs, or browser event listeners.

## Scripts

```bash
pnpm --filter @hosanna/ui typecheck
pnpm --filter @hosanna/ui test
pnpm --filter @hosanna/ui lint
```

## License

Licensed under `AGPL-3.0-only`. See [LICENSE.md](../../LICENSE.md).
