# Hosanna visual language

Canonical look-and-feel for Hosanna product surfaces: **Studio**, **Auth** (login, account center, **suite home**), and anything that shares `@hosanna/ui`.

This is not a new brand brief. It records what already ships. Prefer tokens and shared components over one-off styling. When UI direction moves in code, **update this file** in the same change.

**Source of truth**

| Layer             | Where                                                                                                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CSS tokens        | `packages/ui/src/styles/tokens.css`, imported by `packages/ui/src/styles/workspace.css` (Studio and Planning) and `apps/auth/app/globals.css` (Auth)                                                                                                                                                                                 |
| Shared primitives | `packages/ui` (`Button`, `Input`, `Textarea`, `Select`, `Switch`, `Checkbox`, `Radio`, `Alert`, `Avatar`, `Accordion`, `Skeleton`, `Badge`, `Tabs`, `Modal`, `Drawer`, `ActionMenu`, `EmptyState`, `PageHeader`, `Surface`, `AppSwitcher`, `AccountMenu`, `InboxButton`, `NotificationChatBox`, `SpringDropdown`, `SuiteAppIcon`, …) |
| Workspace chrome  | `@hosanna/ui` workspace shell, shared tokens and primitives; Studio and Planning provide app-specific navigation, explorer menus/toolbars, service Plan/Read, and address-bar suite controls                                                                                                                                         |
| Account / hub     | Auth home (`/home`), `AccountNav` / account layouts, header: Inbox → Logos → App Switcher → AccountMenu                                                                                                                                                                                                                              |

When Studio and Auth disagree, **Studio tokens win** and Auth should catch up — except Auth has no lyric/score surface, so it may omit `--font-lyric`.

Cross-app prefs and suite catalog behavior: [`architecture/platform/suite-hub-and-preferences.md`](architecture/platform/suite-hub-and-preferences.md).

---

## Brand stance

Hosanna is a calm workspace for planning worship: songs, collections, services, agenda. It should feel like a well-set desk — not a marketing site, not a second product, not a dashboard of colored cards.

One accent (sky). Quiet chrome. Figtree everywhere in the UI. Serif only for words people sing or speak.

Do not invent a second palette, display face, gradient system, or motion style.

### Apple-aligned interaction principles

Use Apple's Human Interface Guidelines as a reference for the quality of the interaction, while keeping Hosanna's own visual language, web conventions, and shared components. Aim for interfaces that feel calm, direct, and predictable, not for literal copies of iOS or macOS chrome.

- **Purpose and hierarchy:** make the primary task obvious, establish a clear reading order, and group controls near the content they affect. Use spacing, type, and contrast before adding boxes or color. Do not put a card around every row or add chrome without a functional reason. Reveal secondary actions where they are needed instead of crowding the common path.
- **Familiarity and consistency:** reuse established web and Hosanna patterns. Controls that look alike should behave alike; preserve expected keyboard, pointer, touch, and browser behavior. Do not make a gesture the only way to discover or operate an action.
- **Feedback and agency:** show clear, immediate feedback for actions and state changes, including pressed, selected, loading, success, and error states where relevant. Keep people in control, make dismissal and recovery discoverable, and prefer undo for reversible actions. Reserve confirmation for genuinely destructive or difficult-to-reverse actions.
- **Adaptive and accessible by default:** account for narrow and wide layouts, text expansion, localization and text direction, contrast in light and dark themes, keyboard use, visible focus, semantic roles and names, and reduced-motion preferences. Use comfortable target sizes and do not communicate state through color alone.
- **Restraint and craft:** use motion to explain a change, relationship, or result. Keep it brief and tied to the input; preserve continuity when an interaction can be interrupted. Avoid gratuitous bounce, decorative loops, stacked glass effects, and motion that delays interaction.

#### Layout and hierarchy

- Design around the content and the user's next decision. Keep the primary action easy to find, secondary actions visually quieter, and related information grouped in a predictable order.
- Adapt the layout to available space and content, not only to named device breakpoints. Allow long labels, larger text, and translated copy to wrap without overlap, clipping, or hiding controls.
- Prefer a small number of meaningful surfaces over repeated nested cards. Use borders, elevation, and background changes only when they clarify grouping or interaction.

#### Interaction and motion

- Give feedback at the point of interaction and keep it consistent with the result. A control should visibly communicate whether it is available, active, selected, busy, or unavailable.
- Preserve familiar browser and input behaviors. Support keyboard navigation and focus, and make the result of an action clear without relying on motion, sound, hover, or color alone.
- Make transient surfaces enter and exit from a spatially consistent, trigger-relative origin. Keep the surface mounted for its exit, prevent further interaction once closing begins, and allow the user to dismiss it through expected controls such as Escape and outside click where appropriate.
- Use the shared spring behavior when a user can redirect or interrupt the movement. For other state changes, use the shortest motion that explains what changed. Reduced-motion mode must retain the state change and feedback without requiring the same travel or scale animation.

#### Materials, color, and type

- Use Hosanna's semantic color tokens and existing type roles. Preserve contrast and legibility in both themes; translucency must not make text or controls depend on whatever happens to be behind them.
- Treat blur and transparency as functional hierarchy for a floating control layer, not as decoration for every card or content surface. Avoid stacking translucent layers; prefer a solid token surface when it is clearer.
- Keep type hierarchy readable and restrained. Let headings, labels, and body copy do distinct jobs, and make layouts tolerate enlarged text and longer localized strings.

These are working principles, not a substitute for checking the live component patterns below. Apple's source guidance: [Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles), [Motion](https://developer.apple.com/design/human-interface-guidelines/motion), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Materials](https://developer.apple.com/design/human-interface-guidelines/materials), and [Animate with springs (WWDC23)](https://developer.apple.com/videos/play/wwdc2023/10158/).

---

## Color

Semantic tokens (`--m3-*`). One accent; status colors only for status.

### Light

| Role                        | Token                           | Value     |
| --------------------------- | ------------------------------- | --------- |
| Accent                      | `--m3-primary`                  | `#0369a1` |
| Accent pressed              | `--m3-primary-dark`             | `#075985` |
| Accent tint                 | `--m3-primary-light`            | `#e0f2fe` |
| Text                        | `--m3-text`                     | `#1a1d24` |
| Secondary text              | `--m3-secondary`                | `#5c6570` |
| Page                        | `--m3-bg`                       | `#f4f6f8` |
| Sidebar / toolbar           | `--m3-sidebar` / `--m3-toolbar` | `#eef1f4` |
| Card                        | `--m3-card`                     | `#ffffff` |
| Border                      | `--m3-border`                   | `#d0d7e0` |
| Hover                       | `--m3-hover`                    | `#e8ecf0` |
| Placeholder / muted control | `--m3-input`                    | `#6b7280` |
| Success                     | `--m3-success`                  | `#059669` |
| Warning                     | `--m3-warning`                  | `#d97706` |
| Danger                      | `--m3-danger`                   | `#e11d48` |

### Dark

| Role                       | Value                                         |
| -------------------------- | --------------------------------------------- |
| Accent                     | `#5babdb` (pressed `#3d8ab8`, tint `#0f2d40`) |
| Surfaces                   | `#0b0d12` / `#12151c` / `#181b23`             |
| Text / secondary           | `#eceef2` / `#9aa0b0`                         |
| Border / hover             | `#2d3244` / `#1f2330`                         |
| Success / warning / danger | `#34d399` / `#fbbf24` / `#fb7185`             |

**Use accent for:** current selection, active nav, links, focus rings, primary commits.

**Per-app accent:** Auth chrome uses suite registry `auth` (`#0F766E` teal). Studio / Music uses `music` (`#0369a1` sky). Apply via `applySuiteAppAccent` / `suiteAppAccentStyle` from `@hosanna/auth` so `--m3-primary*` stay in sync with the catalog. App tiles use each DTO’s `accent` wash behind `SuiteAppIcon`.

**Do not** paint menu icons emerald/amber/sky for decoration. Status color belongs on status: score, sync, destructive action, toast.

---

## Type

| Face           | Token                            | Use                               |
| -------------- | -------------------------------- | --------------------------------- |
| Figtree        | `--font-sans` / `--font-display` | All chrome, titles, nav, forms    |
| Source Serif 4 | `--font-lyric`                   | Lyrics and readings only (Studio) |
| JetBrains Mono | `--font-mono`                    | Chord symbols                     |

Never add a second display face (no Outfit, Inter-as-brand, poster type).

### Scale (do not go larger)

| Role          | Class / token                      | Size                              | Weight | Tracking           |
| ------------- | ---------------------------------- | --------------------------------- | ------ | ------------------ |
| Page title    | `.text-display` / `--text-display` | 24px (clamped on small viewports) | 600    | -0.02em            |
| Section title | `.text-title` / `--text-title`     | 17px                              | 600    | -0.015em           |
| Body          | `.text-body` / `--text-body`       | 14px                              | 400    | —                  |
| Secondary     | `.text-muted` / `--text-secondary` | 13px                              | 500    | secondary color    |
| Label         | `.text-label` / `--text-label`     | 12px                              | 600    | +0.01em, secondary |
| Caption       | `.text-caption` / `--text-caption` | 11px                              | 500    | secondary          |

Numbers that are compared (durations, counts, hymn numbers) use tabular figures (`.tabular-nums`). Song and folder titles are medium, not bold.

---

## Shape, elevation, density

### Radius

| Token           | Size | Use                                           |
| --------------- | ---- | --------------------------------------------- |
| `--radius-sm`   | 6px  | Chips, dense controls, pill-tab selected chip |
| `--radius-md`   | 10px | Buttons, inputs, inset surfaces               |
| `--radius-lg`   | 14px | Cards, panels, empty states                   |
| `--radius-xl`   | 20px | Menus, dialogs, toasts                        |
| `--radius-pill` | full | Counts, scrollbar thumbs                      |

### Shadows (quiet)

| Token           | Use                                 |
| --------------- | ----------------------------------- |
| Hairline border | Resting structure                   |
| `--shadow-sm`   | Resting cards / primary button lift |
| `--shadow-md`   | Popovers, float surfaces            |
| `--shadow-lg`   | Dialogs                             |

No glow, no colored shadow.

### Surfaces (`Surface` / CSS)

- **default** (`.surface`) — card + border + `--radius-lg`
- **quiet** (`.surface-quiet`) — card, no border
- **inset** (`.surface-inset`) — recessed sidebar tone + soft border

### Density

Two real densities (Studio explorers):

|                   | Comfortable (default) | Compact                  |
| ----------------- | --------------------- | ------------------------ |
| Card padding      | ~16px                 | tighter                  |
| Icon targets      | 40–44px               | smaller but still usable |
| List rows         | ~56px                 | shorter                  |
| Collection covers | ~144px tall           | reduced                  |

Compact tightens padding, type, icons, and cover height. It does not remove actions or metadata. Hit targets stay ≥40px; primary commit / sole icon actions ≥44px. On phone, respect safe areas; comfortable is the default density.

---

## Components (`@hosanna/ui`)

Reuse these instead of restyling from scratch.

### Shared components first

Before building a UI element, inspect `@hosanna/ui` and use the closest existing component, hook, token, or interaction pattern. This includes basic controls and larger shared surfaces such as `AppSwitcher`, `AccountMenu`, `Modal`, `ContextMenuSurface`, `CommandPalette`, and `SpringDropdown`. Do not copy a shared component into an app or create a subtly different local version just to avoid importing it.

If a needed shared pattern is missing, check whether it belongs in `@hosanna/ui`; extend the shared component when multiple hosts can use it, and keep app-specific composition in the host. Preserve the shared component's accessibility, localization, and interaction contract.

Use [SpringDropdown](../packages/ui/src/primitives/SpringDropdown.tsx) as the reference for selection menus: anchored placement, spring-based selection and hover feedback, keyboard navigation, and reduced-motion-aware tuning. Prefer the component itself over reproducing its behavior.

### Buttons

Variants: `primary` | `secondary` | `danger` | `ghost` | `outline` | `link`.

Sizes: `sm` (min 32px) | `md` (min 40px) | `lg` (min 56px) | `icon` (40×40).

Primary = filled accent + white text. Secondary = sidebar fill + border. Ghost = quiet hover. Link = accent text only. Color transitions ~150ms; focus-visible = 2px accent outline, offset 2.

### Inputs

Label uses `.text-label`. Field: `--radius-md`, card fill, body text, min height 40px. Focus: accent border + soft accent ring (`ring-m3-primary/25`). Error: danger border/ring + danger helper. Leading icons mute → accent on focus-within.

### Badges

Variants: `accent` | `success` | `warning` | `danger` | `neutral` (legacy sky/emerald/amber/rose/slate map to these). Small radius (`--radius-sm`), tinted fill + matching border. Not for menu decoration.

### Tabs

- **underline** (default): 40px tall, bottom border; selected = accent text + 2px accent underline.
- **pill**: recessed track (`bg-m3-sidebar`), selected chip on card with `--shadow-sm`.

Tablists hide vertical scrollbars; keep height fixed so a 1px underline overlap does not spawn a tiny scrollbar.

Use the shared `SegmentedControl` for pressed-button view and mode switches that should look like the Events period selector. It keeps `aria-pressed` semantics while sharing its 40px height, restrained radius, typography, underline, and focus treatment. Reserve `Tabs` for actual tab panels; selected tabs use a tinted surface and stronger accent underline so the current section stays obvious.

### Empty state

Dashed border, sidebar-tint fill, centered. Optional muted icon chip, `.text-title`, short `.text-muted` description, **one** primary button when the user can act. No illustration heroes.

### Page header

`.text-display` title, optional muted description, actions aligned end on wide viewports. One title per screen — then the toolbar, then the work.

### Modal / confirm

Scrim: `bg-m3-bg/75` + light blur. Panel: card, border, `--radius-xl`, `--shadow-lg`. Open/close **200ms** ease-in-out; panel scales from `0.98` → `1`. Escape closes; focus moves into the panel on open.

### Drawer

Right-side sheet on the same scrim, card surface, border, and shadow tokens. Shared `Drawer` supports `size="sm" | "md" | "lg" | "xl"` and `headerExtra` for a persistent context control under the title. Planning embeds the Bible passage reader inside the widened right item details panel, together with title, duration, item notes, and feature-flagged assignees. Keep the panel body scrolling independent and footer actions fixed.

### Context menus (Studio explorer pattern)

Same object everywhere:

- Fixed to pointer/button, **224px** (`w-56`), `--radius-xl`, `p-1.5`, card + border + `--shadow-lg`
- Enter: `.hosanna-enter` (fade + scale 0.98→1, **180ms** ease-in-out)
- Optional one-line label header, then hairline
- Rows ≥40px, 14px icons in secondary color, medium label
- Destructive once: danger text/icon, danger tint on hover, separated by hairline

Do not color “edit” sky and “move” green. Monochrome, then one danger row.

### Logos AI

Logos is the assistant's character and launcher mark. Keep its idle movement small and let mood changes carry the expression. The launcher uses the active app accent, not a separate gradient palette. Chat controls use the same card, border, radius, and focus tokens as the rest of the suite. Use the shared `logos-icon-button`, `logos-popover`, and `logos-composer-field` treatments for chat actions, menus, and the prompt surface. Motion settles quickly with a small scale or position change; reduced-motion settings suppress the mascot loops and component transitions.

---

## Navigation and hierarchy

### Active nav

Tint + accent text — not a filled pill and **not** a leading accent bar:

`bg-m3-primary/10 text-m3-primary`

Inactive: secondary text, hover → `--m3-hover` + primary text.

Studio sidebar rows: `rounded-md`, min height 40px, ~13px medium. Auth account nav: same tint recipe, `rounded-lg`, fixed on desktop while content scrolls (spacer column keeps layout).

### Screen structure

One title, one toolbar, then the work. No hero banners, gradient headers, or a card around every row. Orders, folder tables, and song lists are **divided lists**: hairline separators, title first, metadata on a second line when narrow.

### Auth vs Studio

|        | Studio                         | Auth                                                              |
| ------ | ------------------------------ | ----------------------------------------------------------------- |
| Tokens | Full set + lyric font          | Same m3 tokens; no lyric surface                                  |
| Shell  | App sidebar + main stage       | Home hub, account nav + scrolling content                         |
| Header | Address bar: Inbox → AI → grid | Same order: Inbox → Logos AI → App Switcher → AccountMenu         |
| Toasts | Product toasts                 | Banner under header, **offset past the fixed sidebar** on desktop |
| Login  | —                              | Quiet form chrome; brand present but not a marketing hero         |

Account settings pages should feel like Studio settings: `PageHeader`, `Surface` / bordered cards, `Tabs`, shared buttons — not a separate “admin theme.”

### Suite shell (home, switcher, account menu)

Shared across Auth and Studio via `@hosanna/ui` — one composition language, not a second product skin.

**Home (`auth …/home`)**

- Quiet page header, then a customizable dashboard of useful suite widgets. Keep page titles at 24px, use Surface styling and hairline borders, and avoid decorative shadows or oversized card shapes.
- The app launcher and favorites use the live suite catalog. App marks use SuiteAppIcon with the existing per-app accent treatment.
- Widget ownership remains visible through the gallery's app grouping; widget icons stay monochromatic, and status colors only communicate status.
- View mode uses a single-column mobile stack and a 12-column desktop grid. Customization controls keep 40px minimum targets and visible focus states.

**App Switcher**

- Waffle opens a popover: short greeting, same catalog as home, link back to auth home.
- Popover follows menu elevation (`--radius-xl`, card, border, `--shadow-lg`); its open and close states use `usePresence` and `.hosanna-surface-enter` / `.hosanna-surface-exit`, with an origin anchored at the trigger edge.
- Current app can be highlighted as “here” (muted, not a second accent system).

**AccountMenu**

- Shared identity menu: name + email with icon-only sign-out on the right; org name + `@slug` (no “active space” chip); built-in theme row (`MenuThemeToggle`); optional language control; account/org links as one group, then one divider, then host `sections` (no auto-dividers inside either group).
- `hide` flags suppress theme / language / organization / links / sections per host (e.g. Studio hides language).
- Variants: `popover` (Auth header avatar) and `extended` (Studio sidebar footer — expands upward; collapses with the rail).
- Theme control is a compact 3-option radiogroup (system / light / dark) with Monitor / Sun / MoonStar; m3 tokens only.
- Org rows use the same quiet avatar + label pattern as elsewhere; destructive actions stay monochrome-until-danger.
- Chrome strings: `@hosanna/i18n` (`suite.accountMenu.*`, `suite.inbox.*`). Pass `language`; do not re-translate the same chrome in each app.

Theme and language persist through `@hosanna/auth` personal settings (cookie + metadata). Do not invent parallel `localStorage` theme keys on new surfaces.

---

## Motion

Motion explains size or presence. No bounce, flash, or blocking the next click.

| Pattern                                                         | Duration                                                                    | Notes                                                                                                                                      |
| --------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Panel open/close (editor panes, library beside order, sidebars) | **300ms** ease-in-out                                                       | Keep mounted; animate width/flex + opacity. Closed = width 0, opacity 0, no pointer events. Avoid `display: none` / `hidden` mid-animation |
| Mode crossfade (Plan ↔ Read)                                    | ~300ms                                                                      | Both views mounted; ~4px travel                                                                                                            |
| Expanding row body/notes                                        | ~300ms                                                                      | Animate height; keep content mounted                                                                                                       |
| Menu enter / exit                                               | **260ms / 150ms**                                                           | `usePresence` + `.hosanna-surface-enter` / `.hosanna-surface-exit`, anchored to the trigger edge                                           |
| Dialog / toast                                                  | **200ms**                                                                   | Scrim fade + panel scale 0.98                                                                                                              |
| Button / color hover                                            | ~150ms                                                                      | Color only                                                                                                                                 |
| Theme flip (menu toggle or cross-app hydrate)                   | ~220ms View Transition (root crossfade); CSS fallback on `html`/`body` only | `runThemeTransition` — never universal `*` transitions (laggy / fights VT)                                                                 |

On phone, a covering panel may **translate** instead of changing width — same duration and easing, still mounted through close.

`prefers-reduced-motion: reduce` collapses durations to near zero. Do not substitute a flashier animation.

Shared interaction primitives in `@hosanna/ui` include `SpringDropdown` for spring-positioned selection menus, shared spring physics and presets in `utils/motion.ts`, and `usePresence` for coordinated surface exit. Follow [AppSwitcher](../packages/ui/src/suite/AppSwitcher.tsx) for transient card-like surfaces: keep the panel mounted long enough to show its exit, use paired `.hosanna-surface-enter` / `.hosanna-surface-exit` states, and set the transform origin toward its trigger. Start closing interaction and focus handling immediately, so an exiting panel cannot receive pointer or keyboard input. Apply this to menus and popovers, not to static content cards, modal dialogs with their own shared component, or every item in a list.

`SpringInput` provides focus feedback, `HoldButton` deliberate destructive confirmation, `FileDrop` file selection and drop feedback, and `CheckboxList` compact checklist presentation. They use the existing M3 palette and preserve native keyboard and file input behavior. Keep motion brief, interruptible when input can change mid-transition, and tied to user intent. Honor reduced motion with the shared behavior; do not add a separate animation engine or substitute a more elaborate animation.

### Workspace shell

`@hosanna/ui` provides configurable `WorkspaceSidebar` and `WorkspaceAddressBar` components alongside `WorkspaceFrame`, `WorkspaceMain`, `WorkspaceSurface`, and the shared workspace tokens. Studio and Planning supply app identity, logo, localized navigation items, permission-filtered links, per-view breadcrumbs and optional search configuration. Route changes, permissions, and app-specific sections remain host-owned. The shared shell owns responsive layout, navigation affordances, breadcrumb rendering, search controls, and motion.

Use `SpringDropdown` for selection controls, including leading icons or text labels inside its trigger. Shared `ContextMenuSurface` and `CommandPalette` own their interaction surfaces and keyboard behavior. Hosts provide context actions and command definitions. Selection menus use the spring dropdown motion, while action and context menus use the shared anchored surface transition.

---

## Studio product patterns

### Explorer

Collections, folders, and songs share one gesture set:

- Click selects; Shift extends; ⌘/Ctrl toggles
- Double-click or Enter opens
- Escape clears selection and closes menus
- ⌘/Ctrl+A selects everything in view
- Delete confirms before remove
- Drag on empty space → selection rectangle
- Multi-select → quiet bar: count, print, delete, cancel
- Right-click and “…” → shared menu
- Sort follows the chosen label **and** direction
- Grid, list, comfortable, compact all work; list is rows, not a shrunken grid

### Song score

Compact score layouts (ring, dots, badge) sit inside the card in the top-left control slot when there is no selection checkbox. When the checkbox is shown, the score moves to the top-right control slot opposite it and gives way to the “…” control on hover or focus. The bar layout stays as a full-width footer. Never draw the score on the card border. In tables, every row gets a score cell when scores are on; a folder cell is the average of songs directly inside it (rounded). No scored songs → em dash, not a blank.

### Song open mode and reading view

Users choose whether songs open in Edit or View mode in Settings. Edit uses the saved editor layout. View opens a read-only reading sheet with a visible Viewing or Read only badge and Edit remains available from the mode switcher when the user can update the song. The song toolbar keeps an icon-only segmented Editor, Split, View mode group, and split stays a tablet and desktop mode. Users without song editing permission do not see editor settings and always open songs in View. Explicit Edit actions open `?mode=edit`; `?mode=view` opens the reading sheet. Plain links follow the saved preference.

The reading sheet keeps a comfortable measure: one column up to 820px, balanced two columns from the large breakpoint up to 1120px. Multi-section songs get a sticky section navigation strip with the active section highlighted. Chords stay mono and lyrics stay serif, sections have clear hierarchy, metadata is compact, and long lines wrap without horizontal page overflow on phones. View controls never edit song content or mark a song dirty.

### Service

Two modes, same service:

- **Plan** — library, order, preview. Library and preview open/close with panel motion; order stays readable.
- **Read** — short order + current item large enough to speak from. Arrow keys move the current item.
- **Leader mode** — a focused run-of-show view for non-musicians, with the current item prominent, a collapsible order rail on wide screens, a reachable order drawer on phones, touch/keyboard/button navigation, progress, and team notes. Hide the Planning workspace chrome while this mode is active. Song display controls stay out of the leader toolbar; when a song has ChordPro versions, show its version selector only in Leader Mode and persist the choice per song.

Phone Plan: Order + Library tabs; preview is a sheet over the order. Keep the service identity and mode switch compact, remove redundant back navigation and desktop-only drag/inspector controls, and expose supported actions through the item menu. Move general notes behind a compact toolbar action instead of reserving a full-width header row. Never let the library take the whole screen with no way back to the order.

Read mode uses a short horizontal order strip on phones, leaving the current item the majority of the screen. Studio editor: phone switches between editor and preview panes; split stays a tablet/desktop mode.

On narrow phones, the shared address bar becomes a compact menu, current-page title, search, primary-action, and More-action row. The breadcrumb container and in-app back button are hidden when they compete with those controls; the browser back action remains the navigation-history back action. The shared workspace fills the phone viewport instead of adding desktop card padding around the app.

Show only calendar views that are workable at the current width. Planning phones expose Month and Agenda; if a saved view is unavailable at that width, switch to Agenda rather than rendering an unusable desktop layout.

### Agenda events

Event creation starts compact. An empty slot, the header action, or another Planning entry point opens an anchored quick-create surface with just title, date, time, and duration, plus Create, Expand, and Dismiss. It is a popover, not a dialog: it keeps the calendar or list visible and returns focus to its trigger on close.

Expanding quick create, or opening an existing event, uses the same split-view editor beside the calendar or events list instead of a modal. Desktop shows a 380-420px pane that leaves the list usable; narrow screens switch to a focused full-screen sheet. The editor groups details, scheduling, and location/notes with clear labels, validates the title inline, and confirms before discarding unsaved edits. Automatic service-to-event links stay owned by the service flow; the event editor never asks the planner to pick a service.

---

## Focus, scroll, print

- Focus-visible: 2px solid `--m3-primary`, offset 2px (also `.focus-ring`)
- Scrollbars: 6px, transparent track, border thumb, accent on hover (`.custom-scrollbar` where named)
- Print (Studio): hide chrome; lyrics black; chord labels accent (`#0369a1`), bold

---

## What not to do

- Extra gradients, glass stacks, or pastel card piles
- Second display typeface
- Colored menu icons
- Whole-page scale animations, looping opacity flashes, or unmounting a pane before it finishes closing
- Score drawn outside the card
- Thin collection cover strips with the icon fighting the image — covers are real `object-cover` images, title underneath
- Changing permissions, saving, or service order just to restyle
- Inventing a separate Auth / mobile brand

---

## Mobile and other clients

Same tokens, type roles, and motion. Sheets and drawers are the panels. Menus stay monochrome. Comfortable density by default. Lyrics stay serif; chrome stays Figtree. Targets ≥44pt; content clears safe areas. Controls that reveal on hover (`.hover-reveal`) stay visible on coarse pointers, so menus are never hover-only.

A person who used Studio and then opens Auth or a native client should recognize the accent, type, menu, and how a panel arrives.

---

## AI implementation brief

Before writing UI, inspect this visual-language guide, the relevant live tokens, and existing `@hosanna/ui` components. Treat this guide as the design contract. Match Studio / Auth / `@hosanna/ui`; do not invent a parallel style.

- Reuse shared components, hooks, and tokens first. Use `SpringDropdown` for selection menus. Use `AppSwitcher`'s `usePresence` plus `.hosanna-surface-enter` / `.hosanna-surface-exit` pattern for transient panels, popovers, and menus, with a trigger-relative origin and a real close transition. Do not animate static content cards just because they are cards.
- Make the intended task and hierarchy clear; use one sky accent (`#0284c7` light / `#5babdb` dark), quiet neutrals, Figtree for chrome, Source Serif 4 only for lyrics/readings, and JetBrains Mono for chords. Page title ceiling 24px/600. Radius 6 / 10 / 14 / 20. Quiet shadows. Active nav = `bg-m3-primary/10 text-m3-primary`. Menus stay monochrome except a destructive row.
- Follow familiar web interaction conventions. Provide visible focus, semantic labels and roles, keyboard operation, clear action feedback, responsive layout, and reduced-motion behavior. Keep motion short and meaningful; preserve the ability to dismiss or redirect interactions without waiting for an unrelated animation.
- Keep panels mounted through their exit animation and disable their interaction as soon as closing starts. Pair entry and exit direction/origin. Avoid whole-page scale motion, gratuitous bounce, decorative loops, and animation that obscures content or delays input.
- Do not add a palette, display face, gradient system, or local duplicate of a shared component. Suite chrome (`AppSwitcher`, `AccountMenu`, `SuiteAppIcon`) stays shared. Theme changes use the personal-settings transition path.

When prompting an AI to implement a screen, state the user goal first, then the relevant shared components and expected states. For example:

> Implement [user task] in [screen or flow]. First read `docs/hosanna-visual-language.md` and inspect the relevant `@hosanna/ui` components, tokens, and call sites. Reuse shared components instead of making local copies. Follow Hosanna's visual language and Apple-aligned principles for clear hierarchy, predictable behavior, immediate feedback, adaptive layout, accessibility, and restrained motion. For a selection menu, use `SpringDropdown`; for an anchored popover or transient card-like panel, use `AppSwitcher`'s `usePresence` and paired surface enter/exit pattern. Preserve the existing behavior, localization, keyboard support, focus handling, and reduced-motion behavior. Implement the necessary loading, empty, error, disabled, open, and closing states for this flow. Do not copy iOS/macOS chrome, add a new design system, or animate static content cards. If a shared primitive is missing, explain the gap and extend `@hosanna/ui` when the behavior belongs across hosts. Verify the relevant responsive and interaction states.

If this guide drifts from code, update it with the UI change.
