/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { EditorLayout, SongOpenMode } from "./studioSettingsSchema";

export const SONG_MODE_QUERY_PARAM = "mode";

export type SongModeOverride = "edit" | "view";
export type ResolvedEditorLayout = "editor" | "split" | "preview";

export function parseSongModeOverride(search: string): SongModeOverride | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const value = params.get(SONG_MODE_QUERY_PARAM);
  return value === "edit" || value === "view" ? value : null;
}

export function buildSongPath(slugPrefix: string, songId: string, mode?: SongModeOverride): string {
  const path = `${slugPrefix}/songs/${songId}`;
  return mode ? `${path}?${SONG_MODE_QUERY_PARAM}=${mode}` : path;
}

export function resolveEditingLayout(preferred: EditorLayout): "split" | "editor" {
  return preferred === "editor" ? "editor" : "split";
}

export interface ResolveInitialSongLayoutOptions {
  canUpdate: boolean;
  preferredLayout: EditorLayout;
  openMode: SongOpenMode;
  override: SongModeOverride | null;
  narrowViewport: boolean;
}

export function resolveInitialSongLayout({
  canUpdate,
  preferredLayout,
  openMode,
  override,
  narrowViewport,
}: ResolveInitialSongLayoutOptions): ResolvedEditorLayout {
  if (!canUpdate) return "preview";
  if (override === "view") return "preview";

  if (override === "edit") {
    const editingLayout = resolveEditingLayout(preferredLayout);
    return narrowViewport && editingLayout === "split" ? "editor" : editingLayout;
  }

  if (openMode === "view") return "preview";
  if (preferredLayout === "split" && narrowViewport) return "editor";
  return preferredLayout;
}
