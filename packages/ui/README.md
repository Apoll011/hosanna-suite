# `@hosanna/ui`

Shared UI primitives, hooks, suite chrome, RBAC helpers, workspace shell, and design tokens for Hosanna web applications (`studio`, `planning`, `auth`, and `saas`) and shared UI packages.

Private package with source exports only (no build step). Consumers transpile and bundle TypeScript/TSX directly.

## Directory structure

```
src/
  index.ts                # Root convenience barrel re-exporting all public modules
  styles/                 # Shared CSS tokens, base workspace styles, and component/motion styles
  utils/                  # Pure utilities: cn, a11y, avatar helpers, image compression, i18n, motion math
  hooks/                  # Reusable React hooks (usePresence, useFocusTrap, useOnline, useMarqueeSelection, usePersonalSettings)
  icons/                  # Shared brand/social SVG icons
  primitives/             # Domain-agnostic UI building blocks (Button, Input, Modal, Tabs, SpringDropdown, Toast, ...)
  command-palette/        # CommandPaletteProvider, useCommandPalette, CommandPalette, CommandPaletteTrigger
  permissions/            # RBAC PermissionsProvider, permission/role hooks, cache helpers, and gate components
  suite/                  # Cross-app Hosanna suite chrome (AccountMenu, AppSwitcher, SuiteAppIcon, catalog cache/labels, inbox/)
  workspace/              # Workspace shell and worship-planning components shared across Studio and Planning
    shell/                # WorkspaceFrame, WorkspaceSidebar, WorkspaceNavItem, WorkspaceAddressBar
    services/             # ServiceExplorerItems, ServiceForm, service-modals/
```

## Where new code belongs

1. **Reusable UI primitives (`src/primitives/`):**
   Domain-agnostic controls, overlays, feedback, and layout building blocks (`Button`, `Input`, `Modal`, `Tabs`, `Surface`, `SpringDropdown`, `ToastContainer`). Must not embed Hosanna catalog URLs, auth redirects, or worship domain concepts.
2. **Hooks & pure utilities (`src/hooks/`, `src/utils/`):**
   Reusable browser/React hooks and pure helpers (motion math, class merging, accessibility helpers, shared `@hosanna/i18n` resolution).
3. **Suite-level chrome (`src/suite/`):**
   Components shared across multiple Hosanna suite products (`auth`, `studio`, `planning`), such as `AccountMenu`, `AppSwitcher`, `SuiteAppIcon`, `ExternalAuthRedirect`, `InboxButton`/`InboxPanel`, and suite catalog cache/localization helpers.
4. **Workspace & shared domain UI (`src/workspace/`):**
   Layout shell and worship-planning components shared between workspace apps (`studio` and `planning`), such as `WorkspaceSidebar`, `WorkspaceAddressBar`, `SyncStatusBadge`, `BatchActionFloatingBar`, `DurationField`, `ServiceForm`, `ServiceExplorerItems`, and `service-modals/`.
5. **App-specific code (stays in `apps/<app>/`):**
   Route-specific pages, app data bindings, local business workflows, and single-app modals stay in the host app.

## Package entry points

Root `@hosanna/ui` re-exports all public symbols for convenience. Focused subpath exports are available when you only need one area:

- `@hosanna/ui/primitives`
- `@hosanna/ui/hooks`
- `@hosanna/ui/utils`
- `@hosanna/ui/motion`
- `@hosanna/ui/icons`
- `@hosanna/ui/command-palette`
- `@hosanna/ui/permissions`
- `@hosanna/ui/suite`
- `@hosanna/ui/workspace`
- `@hosanna/ui/spring-dropdown`
- `@hosanna/ui/notification-chat-box`
- `@hosanna/ui/css` (`src/styles/global.css`)
- `@hosanna/ui/workspace.css` (`src/styles/workspace.css`)

## Internal import conventions

- Because `@hosanna/ui` is consumed directly from TypeScript source across Vite and Next.js apps, internal imports within `src/` must use relative paths (not `@/` tsconfig path aliases, which belong to host apps).
- Each top-level module directory exposes an `index.ts` barrel that `src/index.ts` and subpath exports reference.
- Keep `"use client"` directives on modules that use React client hooks, DOM refs, or browser-only event listeners, and keep pure helpers (`utils/`, `suite/suiteAppsCache.ts`, `suite/suiteLabels.ts`) free of client-only directives.

## Scripts

```bash
pnpm --filter @hosanna/ui test
pnpm --filter @hosanna/ui typecheck
pnpm --filter @hosanna/ui lint
```

## License

Licensed under `AGPL-3.0-only`. See [LICENSE.md](../../LICENSE.md).
