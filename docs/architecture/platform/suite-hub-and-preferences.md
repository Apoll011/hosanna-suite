# Suite hub and personal preferences

Cross-app chrome and user preferences shared by Auth, Studio, Planning, and future suite apps. Implementation lives mainly in `@hosanna/auth`, `@hosanna/ui`, and `apps/auth`.

## Mental model

```mermaid
flowchart LR
  User([User]) --> Home["auth /home"]
  User --> Switcher[App Switcher]
  User --> Account[AccountMenu]
  Home --> Catalog["GET /api/suite/apps"]
  Switcher --> Catalog
  Catalog --> Registry["SUITE_APP_REGISTRY\n@hosanna/auth"]
  Account --> CorePrefs["theme + language"]
  StudioUI[Studio UI] --> StudioScope["apps.studio"]
  PlanningUI[Planning UI] --> PlanningScope["apps.planning"]
  CorePrefs --> Store["personal-settings store"]
  StudioScope --> Store
  PlanningScope --> Store
  Store --> LS[localStorage]
  Store --> Meta["user.metadata"]
```

| Concern                                                    | Where it lives                                               | Persisted how                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------- |
| Suite product catalog                                      | `@hosanna/auth` `SUITE_APP_REGISTRY` + `GET /api/suite/apps` | Server registry; clients SWR-cache the DTO                 |
| Home + App Switcher + AccountMenu                          | Auth chrome + `@hosanna/ui`                                  | Session-gated catalog fetch                                |
| Theme + language                                           | Core personal settings                                       | `user.metadata` + per-origin `localStorage` + theme cookie |
| App-only prefs (e.g. Studio view mode, Planning dashboard) | Registered `apps.<id>` scopes                                | Same blob; unknown scopes always preserved                 |

---

## 1. Auth home

Post-login hub on the **auth** site (not a separate suite app):

- URL: `auth.hosanna.live/home` (dev: auth app `/home`)
- Default after login and for `/` when signed in (explicit redirect query params still win)
- Header chrome: Inbox bell → Logos AI → App Switcher → AccountMenu (org switching lives in the menu, not the header)
- Body: organization-scoped widget dashboard, with the app launcher and favorites drawing from the suite catalog

Product copy for the grid / switcher lives in `@hosanna/i18n` under `suite.*`.

### Dashboard engine

@hosanna/dashboard is the reusable engine. Its core export owns serializable widget definitions, registry composition, layout normalization, defaults, configuration schemas, and persistence contracts without React or Hosanna application imports. The react export renders CSS Grid view mode and widget configuration. The gridstack export is loaded only when Auth enters desktop customization; Gridstack positions outer shells and React renders widget contents.

Auth registers widgets separately from their renderers in apps/auth/components/dashboard/. Widget ownership is the suite app ID (auth, music, or planning), while the dashboard itself is composed by each host. Registry entries for unimplemented or coming-soon apps stay unavailable until the suite catalog marks the owner live. The reusable `WidgetGallery` in `@hosanna/dashboard/react` provides the searchable, previewable widget picker to Auth and Planning; each host supplies its translations, eligible widgets, renderers, and preview context.

On first use, Auth presents three curated dashboard starting layouts for the member's highest organization role (owner, admin, or member), grouped by organization, planning, personal, and worship views. Each choice renders a scaled layout preview. Choosing one stores the resulting organization-scoped layout in the same home settings scope as later edits. Existing layouts load and remain customizable, including a deliberately empty saved layout, which shows an empty-state prompt instead of reopening the preset chooser. Auth and Planning both render the shared `TodoWidget` from `@hosanna/dashboard/react`.

Layouts and favorites are stored in the registered apps.home personal-settings scope. Layouts are keyed by organization ID, normalized when loaded, and saved only when customization is committed. Layouts use a versioned 12-column desktop grid; mobile renders one column in stored vertical/horizontal order and uses keyboard controls instead of drag editing.

The existing localStorage favorites key is copied into the settings scope once. The source key is retained, and a migration marker prevents a later empty favorites selection from being repopulated.

Widgets fetch from their domain endpoints. The current Auth widgets use GET /api/suite/apps, GET /api/services, GET /api/songs, and Auth GET /api/billing/entitlement. Song and service endpoints keep their existing server-side permission and subscription checks. Widget data cache keys include the organization ID, and the suite catalog URL includes the active organization ID because its app URLs can be organization-specific.

For adding consumer-owned widgets, see [Creating dashboard widgets](../guides/dashboard-widgets.md).

---

## 2. Suite app catalog

**Source of truth:** `packages/auth/src/suite/apps.ts` (`SUITE_APP_REGISTRY`, `listSuiteApps`, `getSuiteApp`, `getSuiteAppUrl`).

**HTTP:** `GET /api/suite/apps` on the auth app — session-gated, CORS via `withAuthCors` so Studio, Planning, and other origins can call it with credentials.

Each DTO includes id, status (`live` | `coming_soon`), URLs, logo (resolved via per-app `logoHost`), **accent**, and i18n keys. Clients must not hardcode the product list.

**Per-app accent:** registry `accent` hex is the source of truth. Hosts apply it with `applySuiteAppAccent(id)` / `suiteAppAccentStyle(id)` (`packages/auth/src/suite/accent.ts`), which sets `--brand-*` / `--m3-primary*`. `@hosanna/ui` already consumes those CSS variables — no per-component rewiring. Favicons live in each app’s `public/` (Auth ≠ Studio/SaaS).

**Client cache:** suite apps are fetched once per page lifetime and shared (SWR-style) between home and the App Switcher so opening the waffle does not refetch every time. Cache key / helpers live next to the UI (`suiteAppsCache` in `@hosanna/ui` / auth consumers).

---

## 3. App Switcher

Shared Google-style waffle in `@hosanna/ui`:

- Popover with greeting + app grid (same catalog as home)
- Link back to auth **home**
- Square cropped logos (`SuiteAppIcon` / brand marks) so mark artwork does not letterbox oddly
- Mounted on Auth headers and on the Studio and Planning workspace chrome (AI then grid); reusable by any suite web app against the same API

---

## 4. AccountMenu

Shared account menu in `@hosanna/ui` (Auth wires it as `AuthAccountMenu`; Studio sidebar uses `variant="extended"`):

- Profile header: name + email, icon-only sign-out on the right
- Org switcher (name + `@slug` only; expands when the user has more than one org)
- Theme via `theme={{ darkMode, onToggle }}` — AccountMenu owns the row and uses shared `MenuThemeToggle`
- Language via `languageControl` (control only; AccountMenu owns the label row) — omit or `hide.language` to hide
- Links into account / org surfaces (grouped; one divider before `sections` when both exist)
- Optional host `sections` (ReactNode or `(close) => ReactNode`) — use `AccountMenuDivider` only when you want a split inside custom items
- `hide?: { theme?, language?, organization?, links?, sections? }` to suppress regions without dropping props
- Extended sidebar triggers show a localized summary of the active organization role. This is presentation only; permission checks use canonical role data.

**Variants:** `popover` (circular avatar, Auth header) and `extended` (full-width sidebar footer row that expands upward; supports `collapsed` for the rail).

**i18n:** chrome copy lives in `@hosanna/i18n` (`suite.accountMenu.*`, `suite.switcher.*`, `suite.inbox.*`). Shared UI components resolve it themselves via `language` (or `document.documentElement.lang`). Do **not** duplicate those strings in app locales or pass them through a `labels={{…}}` bag unless the host truly needs different wording (rare override). Same rule for App Switcher and the inbox bell.

Theme and language writes go through the **personal-settings** store (below), not ad-hoc `localStorage` keys.

---

## 5. Personal settings

Package: `packages/auth/src/personal-settings/`.

One JSON blob is stored in:

1. **Better Auth `user.metadata`** (stringified JSON) — cross-origin source of truth
2. **`localStorage["personal-settings"]`** — per-origin cache for instant paint and offline edits
3. **Cookie `hosanna_color_scheme`** — theme preference (`light` | `dark` | `system`), shared on `.hosanna.live` for first paint **and** live pull on window focus (`syncThemeFromSharedCookie`)

Host apps call `configurePersonalSettings({ updateUserMetadata, cachedUserKey? })` once at boot (Auth providers, Studio `usePersonalSettings`). Writes debounce (~300ms) into metadata and keep the cached session user warm when `cachedUserKey` is set.

**Multi-window / cross-app:** each write bumps `revisedAt`. Session metadata hydrate must not revert a fresher local (or peer-tab) edit. Same-origin tabs sync via `storage` events; different suite origins sync theme via the shared cookie on focus/visibility. Always write the preference (`system` included) to the cookie — never the resolved light/dark class.

### 5.1 Core (shared) keys

Only cross-app prefs live at the root:

```json
{
  "theme": "dark",
  "language": "en",
  "apps": {}
}
```

- `theme`: `"light" | "dark" | "system"`
- `language`: `"pt" | "en" | "es" | "auto"`
- `CROSS_APP_KEYS` drives `syncSettingsFromMetadata` so a change on Studio shows up on Auth (and the reverse) without wiping localStorage

**First paint:** `buildThemeBootScript()` (Auth layout / Studio `index.html`) reads personal-settings → optional legacy keys → shared cookie (wins when set) → default light, then toggles `.dark` before paint. Cookie wins so Auth↔Studio handoffs match before React hydrates; providers also call `syncThemeFromSharedCookie()` on mount and on focus/visibility.

**Transitions:** `runThemeTransition` prefers the View Transition API (root crossfade ~220ms). CSS fallback only on `html`/`body` via `html.theme-transition` — never a universal `*` transition (that was laggy and fought VT).

**Safe writes:** `updatePersonalSettingsSafe(patch, { readRemoteMetadata })` merges remote metadata before patching so Auth cannot clobber Studio `apps.*` (and the reverse). Prefer this for theme/language toggles.

**Logout:** `clearPersonalSettingsCache()` drops the device cache; next login rehydrates from metadata.

**bfcache:** `pageshow` (persisted) reloads from local cache via `reloadPersonalSettingsFromCache`.

### 5.2 Scoped app settings registry

App-specific prefs must **not** sit on the root blob. Each app registers a typed scope under `apps.<id>`.

```ts
import {
  defineAppSettingsScope,
  registerAppSettingsScope,
  createAppSettingsAccessor,
} from "@hosanna/auth";

export const myScope = defineAppSettingsScope({
  id: "planning", // unique suite app id
  defaults: {
    weekStartsOn: 0,
    compactAgenda: false,
  },
  // Optional: lift old flat root keys (or other legacy shapes) once
  migrateFromRoot: (root) => {
    const out: Record<string, unknown> = {};
    if (typeof root.weekStartsOn === "number") out.weekStartsOn = root.weekStartsOn;
    return out;
  },
});

registerAppSettingsScope(myScope);

export const planningSettings = createAppSettingsAccessor(myScope);
// planningSettings.get() / .set(patch) / .setKey(k, v) / .subscribe(fn)
```

**API surface** (`@hosanna/auth`):

| API                                                            | Role                                                     |
| -------------------------------------------------------------- | -------------------------------------------------------- |
| `defineAppSettingsScope`                                       | Typed definition (defaults + optional migration)         |
| `registerAppSettingsScope`                                     | Idempotent register; re-runs flat→nested migration       |
| `getAppSettings` / `updateAppSetting(s)`                       | Read/write with cache + debounced metadata sync          |
| `updateAppSettingsSafe`                                        | Merge remote `apps` before write                         |
| `subscribeAppSettings`                                         | Scope-filtered listener for React `useSyncExternalStore` |
| `createAppSettingsAccessor`                                    | Stable `{ get, set, setKey, subscribe }` bundle          |
| `mergeAppSettingsMaps` / `mergePersonalSettingsPreservingApps` | Used internally; **unknown scopes are always kept**      |

**Invariant:** registration is for defaults, types, and migration — **not** permission to keep data. Auth never registers `studio`, but every Auth theme write must still preserve `apps.studio` when merging metadata.

### 5.3 Studio scope (reference implementation)

[`apps/studio/src/lib/studioSettings.ts`](../../../apps/studio/src/lib/studioSettings.ts) registers `id: "studio"` with:

- Explorer: `viewMode`, `explorerDensity`, `explorerOpenBehavior`, `showSongScore`, `songScoreLayout`
- Library defaults: `defaultSortBy`, `defaultSortOrder`, `libraryPageSize`
- Editor: `defaultSongOpenMode`, `defaultEditorLayout`, `editorTheme`, `editorFontSize`, `editorWordWrap`, `editorLineNumbers`
- Chrome: `showFolderTree`, `showChordsDefault`, `sidebarCollapsed`
- Tours: `productTourCompleted`, `productTourDismissedAt`, `interactiveOnboardingCompleted`

Types, defaults, and read-time normalization live in `studioSettingsSchema.ts`; `studioSettings.ts` owns registration, migration, and the React binding. Legacy `chordpro-editor-settings` localStorage is lifted into the scope once.

React: `useStudioSettings()` (also re-exported from `hooks/usePersonalSettings` for convenience).  
Core theme/language: keep using `usePersonalSettings()` / Auth `ThemeProvider` + `I18nProvider`.

Example stored blob after Studio has run:

```json
{
  "theme": "system",
  "language": "pt",
  "apps": {
    "studio": {
      "viewMode": "list",
      "explorerDensity": "compact",
      "explorerOpenBehavior": "single",
      "showSongScore": true,
      "songScoreLayout": "ring",
      "showFolderTree": true,
      "showChordsDefault": true,
      "sidebarCollapsed": false,
      "defaultSortBy": "relevance",
      "defaultSortOrder": "asc",
      "libraryPageSize": 50,
      "defaultSongOpenMode": "edit",
      "defaultEditorLayout": "split",
      "editorTheme": "textmate",
      "editorFontSize": 14,
      "editorWordWrap": true,
      "editorLineNumbers": true,
      "productTourCompleted": true,
      "productTourDismissedAt": null,
      "interactiveOnboardingCompleted": false
    }
  }
}
```

### 5.4 Adding prefs for a new suite app

1. Define + register a scope in that app’s boot path (same process as Studio).
2. Put **only** that app’s keys in `defaults` / `migrateFromRoot`.
3. Use `createAppSettingsAccessor` + `useSyncExternalStore` (or call get/set directly).
4. Do **not** add app keys to root `PersonalSettings` / `DEFAULT_PERSONAL_SETTINGS`.
5. Confirm Auth (or any other app) still round-trips metadata without stripping your `apps.<id>` — use `updatePersonalSettingsSafe` / `updateAppSettingsSafe` for cross-app writes.

---

## 6. Key files

| Area                               | Path                                            |
| ---------------------------------- | ----------------------------------------------- |
| Suite registry                     | `packages/auth/src/suite/apps.ts`               |
| Catalog API                        | `apps/auth/app/api/suite/apps/route.ts`         |
| Home UI                            | `apps/auth` home shell / pages                  |
| App Switcher / AccountMenu / icons | `packages/ui`                                   |
| Personal settings store            | `packages/auth/src/personal-settings/store.ts`  |
| Scope registry                     | `packages/auth/src/personal-settings/scopes.ts` |
| Theme boot / transitions           | `packages/auth/src/personal-settings/theme.ts`  |
| Studio scope                       | `apps/studio/src/lib/studioSettings.ts`         |
| Auth configure host                | `apps/auth/components/providers.tsx`            |
| Studio configure host              | `apps/studio/src/hooks/usePersonalSettings.tsx` |

Product-level intent for home + switcher also appears in [FUTURE_DIRECTION.md](../../FUTURE_DIRECTION.md) §4.1.
