/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Studio-scoped personal settings (`apps.studio`) — registered on the shared
 * `@hosanna/auth` personal-settings store.
 */

import {
  createAppSettingsAccessor,
  defineAppSettingsScope,
  registerAppSettingsScope,
} from "@hosanna/auth";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  DEFAULT_STUDIO_SETTINGS,
  isEditorTheme,
  normalizeEditorFontSize,
  sanitizeStudioSettings,
  type StudioSettings,
} from "./studioSettingsSchema";

export {
  DEFAULT_STUDIO_SETTINGS,
  EDITOR_FONT_SIZE_MAX,
  EDITOR_FONT_SIZE_MIN,
  EDITOR_LAYOUT_VALUES,
  EDITOR_THEME_VALUES,
  LIBRARY_PAGE_SIZES,
  SONG_OPEN_MODE_VALUES,
  SORT_BY_VALUES,
  isEditorLayout,
  isEditorTheme,
  isLibraryPageSize,
  isSongOpenMode,
  isSortBy,
  isSortOrder,
  normalizeEditorFontSize,
  sanitizeStudioSettings,
  type EditorLayout,
  type EditorTheme,
  type LibraryPageSize,
  type SongOpenMode,
  type StudioSettings,
  type StudioSortOrder,
} from "./studioSettingsSchema";

export type ViewMode = "grid" | "list";
export type ExplorerDensity = "comfortable" | "compact";
export type ExplorerOpenBehavior = "single" | "double";
export type SongScoreLayout = "ring" | "bar" | "dots" | "badge";

/** New accounts start with an explicit pending tour (not the legacy `null`). */
export const NEW_USER_TOUR_SETTINGS: Pick<
  StudioSettings,
  "productTourCompleted" | "productTourDismissedAt" | "interactiveOnboardingCompleted"
> = {
  productTourCompleted: false,
  productTourDismissedAt: null,
  interactiveOnboardingCompleted: false,
};

const LEGACY_LOCAL_KEYS = {
  showChordsDefault: "@hosanna:showChordsDefault",
  sidebarCollapsed: "sidebarCollapsed",
  viewMode: "viewMode",
  explorerDensity: "explorer_density",
} as const;

const LEGACY_EDITOR_KEY = "chordpro-editor-settings";

const FLAT_ROOT_KEYS = [
  "showFolderTree",
  "showChordsDefault",
  "sidebarCollapsed",
  "viewMode",
  "explorerDensity",
  "explorerOpenBehavior",
  "showSongScore",
  "songScoreLayout",
  "productTourCompleted",
  "productTourDismissedAt",
  "interactiveOnboardingCompleted",
] as const;

function readLegacyLocal(): Partial<StudioSettings> {
  if (typeof window === "undefined") return {};
  const out: Partial<StudioSettings> = {};
  try {
    const chords = localStorage.getItem(LEGACY_LOCAL_KEYS.showChordsDefault);
    if (chords !== null) out.showChordsDefault = chords === "true";
    const collapsed = localStorage.getItem(LEGACY_LOCAL_KEYS.sidebarCollapsed);
    if (collapsed !== null) out.sidebarCollapsed = collapsed === "true";
    const viewMode = localStorage.getItem(LEGACY_LOCAL_KEYS.viewMode);
    if (viewMode === "grid" || viewMode === "list") out.viewMode = viewMode;
    const density = localStorage.getItem(LEGACY_LOCAL_KEYS.explorerDensity);
    if (density === "comfortable" || density === "compact") out.explorerDensity = density;
  } catch {
    /* private mode */
  }
  return out;
}

function readLegacyEditorLocal(): Partial<StudioSettings> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(LEGACY_EDITOR_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const out: Partial<StudioSettings> = {};
    if (parsed && typeof parsed === "object") {
      const values = parsed as Record<string, unknown>;
      if (isEditorTheme(values.theme)) out.editorTheme = values.theme;
      if (typeof values.fontSize === "number") {
        out.editorFontSize = normalizeEditorFontSize(values.fontSize);
      }
      if (typeof values.wordWrap === "boolean") out.editorWordWrap = values.wordWrap;
      if (typeof values.showLineNumbers === "boolean") {
        out.editorLineNumbers = values.showLineNumbers;
      }
    }
    localStorage.removeItem(LEGACY_EDITOR_KEY);
    return out;
  } catch {
    return {};
  }
}

function clearLegacyLocal(): void {
  if (typeof window === "undefined") return;
  try {
    Object.values(LEGACY_LOCAL_KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    /* ignore */
  }
}

function migrateFromRoot(root: Record<string, unknown>): Partial<StudioSettings> {
  const fromFlat: Partial<StudioSettings> = {};
  for (const key of FLAT_ROOT_KEYS) {
    if (key in root && root[key] !== undefined) {
      (fromFlat as Record<string, unknown>)[key] = root[key];
    }
  }
  const fromLocal = readLegacyLocal();
  const fromEditor = readLegacyEditorLocal();
  const merged = { ...fromEditor, ...fromLocal, ...fromFlat };
  if (Object.keys(merged).length > 0) {
    clearLegacyLocal();
  }
  return merged;
}

export const studioSettingsScope = defineAppSettingsScope<StudioSettings>({
  id: "studio",
  defaults: DEFAULT_STUDIO_SETTINGS,
  migrateFromRoot,
});

/** Idempotent — safe to call from multiple boot paths. */
export function ensureStudioSettingsRegistered(): void {
  registerAppSettingsScope(studioSettingsScope);
}

// Register as soon as Studio loads this module so accessors never see a missing scope.
ensureStudioSettingsRegistered();

export const studioSettings = createAppSettingsAccessor(studioSettingsScope);

export function shouldAutoStartProductTour(settings: StudioSettings): boolean {
  return settings.productTourCompleted === false && !settings.productTourDismissedAt;
}

export function shouldOfferMissedProductTour(settings: StudioSettings): boolean {
  return settings.productTourCompleted === null;
}

export function shouldShowCardCheckbox(
  settings: Pick<StudioSettings, "explorerOpenBehavior" | "showCheckboxInDoubleClickMode">,
): boolean {
  return settings.explorerOpenBehavior !== "double" || settings.showCheckboxInDoubleClickMode;
}

export function useStudioSettings() {
  ensureStudioSettingsRegistered();
  const stored = useSyncExternalStore(
    studioSettings.subscribe,
    studioSettings.get,
    () => DEFAULT_STUDIO_SETTINGS,
  );
  const settings = useMemo(() => sanitizeStudioSettings(stored), [stored]);

  const updateSetting = useCallback(
    <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
      studioSettings.setKey(key, value);
    },
    [],
  );

  const updateSettings = useCallback((patch: Partial<StudioSettings>) => {
    studioSettings.set(patch);
  }, []);

  return { settings, updateSetting, updateSettings };
}
