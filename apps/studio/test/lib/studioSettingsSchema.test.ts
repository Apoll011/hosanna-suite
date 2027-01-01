// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_STUDIO_SETTINGS,
  isEditorTheme,
  isLibraryPageSize,
  normalizeEditorFontSize,
  sanitizeStudioSettings,
} from "../../src/lib/studioSettingsSchema";

test("defaults expose the library and editor preferences", () => {
  assert.equal(DEFAULT_STUDIO_SETTINGS.defaultSortBy, "relevance");
  assert.equal(DEFAULT_STUDIO_SETTINGS.defaultSortOrder, "asc");
  assert.equal(DEFAULT_STUDIO_SETTINGS.libraryPageSize, 50);
  assert.equal(DEFAULT_STUDIO_SETTINGS.defaultSongOpenMode, "edit");
  assert.equal(DEFAULT_STUDIO_SETTINGS.defaultEditorLayout, "split");
  assert.equal(DEFAULT_STUDIO_SETTINGS.editorTheme, "textmate");
  assert.equal(DEFAULT_STUDIO_SETTINGS.editorFontSize, 14);
});

test("sanitize keeps a valid settings object unchanged", () => {
  assert.equal(sanitizeStudioSettings(DEFAULT_STUDIO_SETTINGS), DEFAULT_STUDIO_SETTINGS);
});

test("sanitize replaces invalid enum values with defaults", () => {
  const sanitized = sanitizeStudioSettings({
    ...DEFAULT_STUDIO_SETTINGS,
    defaultSongOpenMode: "presenter" as never,
    defaultEditorLayout: "floating" as never,
    editorTheme: "neon" as never,
    defaultSortBy: "random" as never,
    defaultSortOrder: "sideways" as never,
    libraryPageSize: 30 as never,
  });

  assert.equal(sanitized.defaultSongOpenMode, DEFAULT_STUDIO_SETTINGS.defaultSongOpenMode);
  assert.equal(sanitized.defaultEditorLayout, DEFAULT_STUDIO_SETTINGS.defaultEditorLayout);
  assert.equal(sanitized.editorTheme, DEFAULT_STUDIO_SETTINGS.editorTheme);
  assert.equal(sanitized.defaultSortBy, DEFAULT_STUDIO_SETTINGS.defaultSortBy);
  assert.equal(sanitized.defaultSortOrder, DEFAULT_STUDIO_SETTINGS.defaultSortOrder);
  assert.equal(sanitized.libraryPageSize, DEFAULT_STUDIO_SETTINGS.libraryPageSize);
});

test("font size is rounded and clamped to the supported range", () => {
  assert.equal(normalizeEditorFontSize(8), 10);
  assert.equal(normalizeEditorFontSize(30), 24);
  assert.equal(normalizeEditorFontSize(15.6), 16);
  assert.equal(normalizeEditorFontSize(Number.NaN), DEFAULT_STUDIO_SETTINGS.editorFontSize);
});

test("guards accept only supported values", () => {
  assert.equal(isEditorTheme("dracula"), true);
  assert.equal(isEditorTheme("dracula "), false);
  assert.equal(isLibraryPageSize(0), true);
  assert.equal(isLibraryPageSize(30), false);
});
