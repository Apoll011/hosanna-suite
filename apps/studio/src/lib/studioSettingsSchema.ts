/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Pure Studio settings schema: types, defaults, and normalization for the
 * `apps.studio` personal-settings scope.
 */

import type { SongSortBy } from "./songSort";

export const EDITOR_THEME_VALUES = [
  "textmate",
  "github",
  "tomorrow",
  "solarized_light",
  "monokai",
  "dracula",
  "tomorrow_night",
  "solarized_dark",
] as const;

export type EditorTheme = (typeof EDITOR_THEME_VALUES)[number];

export const EDITOR_LAYOUT_VALUES = ["split", "editor", "preview"] as const;

export type EditorLayout = (typeof EDITOR_LAYOUT_VALUES)[number];

export const SONG_OPEN_MODE_VALUES = ["edit", "view"] as const;

export type SongOpenMode = (typeof SONG_OPEN_MODE_VALUES)[number];

export const LIBRARY_PAGE_SIZES = [25, 50, 100, 0] as const;

export type LibraryPageSize = (typeof LIBRARY_PAGE_SIZES)[number];

export const SORT_BY_VALUES: readonly SongSortBy[] = [
  "relevance",
  "title",
  "artist",
  "updatedAt",
  "number",
];

export type StudioSortOrder = "asc" | "desc";

export const EDITOR_FONT_SIZE_MIN = 10;
export const EDITOR_FONT_SIZE_MAX = 24;

export type StudioSettings = {
  showFolderTree: boolean;
  showChordsDefault: boolean;
  sidebarCollapsed: boolean;
  viewMode: "grid" | "list";
  explorerDensity: "comfortable" | "compact";
  explorerOpenBehavior: "single" | "double";
  /** Selection checkboxes on item cards when items open on double click. */
  showCheckboxInDoubleClickMode: boolean;
  showSongScore: boolean;
  songScoreLayout: "ring" | "bar" | "dots" | "badge";
  defaultSortBy: SongSortBy;
  defaultSortOrder: StudioSortOrder;
  libraryPageSize: LibraryPageSize;
  defaultSongOpenMode: SongOpenMode;
  defaultEditorLayout: EditorLayout;
  editorTheme: EditorTheme;
  editorFontSize: number;
  editorWordWrap: boolean;
  editorLineNumbers: boolean;
  /**
   * Product tour state.
   * - `null` — legacy user (flag never written) → offer “missed tour” once
   * - `false` — new user / not completed → auto-start when eligible
   * - `true` — finished the product tour
   */
  productTourCompleted: boolean | null;
  /** ISO timestamp when the user dismissed/skipped the product tour offer. */
  productTourDismissedAt: string | null;
  /** Interactive (sandbox) onboarding completed. */
  interactiveOnboardingCompleted: boolean;
};

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  showFolderTree: true,
  showChordsDefault: true,
  sidebarCollapsed: false,
  viewMode: "grid",
  explorerDensity: "comfortable",
  explorerOpenBehavior: "single",
  showCheckboxInDoubleClickMode: false,
  showSongScore: true,
  songScoreLayout: "ring",
  defaultSortBy: "relevance",
  defaultSortOrder: "asc",
  libraryPageSize: 50,
  defaultSongOpenMode: "edit",
  defaultEditorLayout: "split",
  editorTheme: "textmate",
  editorFontSize: 14,
  editorWordWrap: true,
  editorLineNumbers: true,
  productTourCompleted: null,
  productTourDismissedAt: null,
  interactiveOnboardingCompleted: false,
};

export function isEditorTheme(value: unknown): value is EditorTheme {
  return typeof value === "string" && (EDITOR_THEME_VALUES as readonly string[]).includes(value);
}

export function isEditorLayout(value: unknown): value is EditorLayout {
  return typeof value === "string" && (EDITOR_LAYOUT_VALUES as readonly string[]).includes(value);
}

export function isSongOpenMode(value: unknown): value is SongOpenMode {
  return typeof value === "string" && (SONG_OPEN_MODE_VALUES as readonly string[]).includes(value);
}

export function isLibraryPageSize(value: unknown): value is LibraryPageSize {
  return typeof value === "number" && (LIBRARY_PAGE_SIZES as readonly number[]).includes(value);
}

export function isSortBy(value: unknown): value is SongSortBy {
  return typeof value === "string" && SORT_BY_VALUES.includes(value as SongSortBy);
}

export function isSortOrder(value: unknown): value is StudioSortOrder {
  return value === "asc" || value === "desc";
}

export function normalizeEditorFontSize(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_STUDIO_SETTINGS.editorFontSize;
  }
  return Math.min(EDITOR_FONT_SIZE_MAX, Math.max(EDITOR_FONT_SIZE_MIN, Math.round(value)));
}

/** Returns the same object when every value is already valid. */
export function sanitizeStudioSettings(settings: StudioSettings): StudioSettings {
  const editorTheme = isEditorTheme(settings.editorTheme)
    ? settings.editorTheme
    : DEFAULT_STUDIO_SETTINGS.editorTheme;
  const defaultSongOpenMode = isSongOpenMode(settings.defaultSongOpenMode)
    ? settings.defaultSongOpenMode
    : DEFAULT_STUDIO_SETTINGS.defaultSongOpenMode;
  const defaultEditorLayout = isEditorLayout(settings.defaultEditorLayout)
    ? settings.defaultEditorLayout
    : DEFAULT_STUDIO_SETTINGS.defaultEditorLayout;
  const defaultSortBy = isSortBy(settings.defaultSortBy)
    ? settings.defaultSortBy
    : DEFAULT_STUDIO_SETTINGS.defaultSortBy;
  const defaultSortOrder = isSortOrder(settings.defaultSortOrder)
    ? settings.defaultSortOrder
    : DEFAULT_STUDIO_SETTINGS.defaultSortOrder;
  const libraryPageSize = isLibraryPageSize(settings.libraryPageSize)
    ? settings.libraryPageSize
    : DEFAULT_STUDIO_SETTINGS.libraryPageSize;
  const editorFontSize = normalizeEditorFontSize(settings.editorFontSize);

  if (
    editorTheme === settings.editorTheme &&
    defaultSongOpenMode === settings.defaultSongOpenMode &&
    defaultEditorLayout === settings.defaultEditorLayout &&
    defaultSortBy === settings.defaultSortBy &&
    defaultSortOrder === settings.defaultSortOrder &&
    libraryPageSize === settings.libraryPageSize &&
    editorFontSize === settings.editorFontSize
  ) {
    return settings;
  }

  return {
    ...settings,
    editorTheme,
    defaultSongOpenMode,
    defaultEditorLayout,
    defaultSortBy,
    defaultSortOrder,
    libraryPageSize,
    editorFontSize,
  };
}
