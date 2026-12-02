/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

export interface PreviewSettings {
  showChords: boolean;
  transposeVal: number;
  capoVal: number;
  fontSize: number;
  instrument: string;
  showDiagrams: boolean;
  showYoutubePlayer: boolean;
}

export interface SongPitchOverlay {
  transposeVal: number;
  capoVal: number;
}

const DEFAULT_SETTINGS: PreviewSettings = {
  showChords: true,
  transposeVal: 0,
  capoVal: 0,
  fontSize: 16,
  instrument: "guitar",
  showDiagrams: true,
  showYoutubePlayer: false,
};

const STORAGE_KEY = "chordpro-preview-settings";
const OVERLAYS_STORAGE_KEY = "chordpro-preview-overlays";

export function loadAllSongPitchOverlays(): Record<string, SongPitchOverlay> {
  try {
    const raw = localStorage.getItem(OVERLAYS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function loadSongPitchOverlay(songId: string): SongPitchOverlay | null {
  return loadAllSongPitchOverlays()[songId] ?? null;
}

export function saveSongPitchOverlay(songId: string, overlay: SongPitchOverlay): void {
  try {
    const all = loadAllSongPitchOverlays();
    all[songId] = overlay;
    localStorage.setItem(OVERLAYS_STORAGE_KEY, JSON.stringify(all));
  } catch {}
}

export function clearSongPitchOverlay(songId: string): void {
  try {
    const all = loadAllSongPitchOverlays();
    delete all[songId];
    localStorage.setItem(OVERLAYS_STORAGE_KEY, JSON.stringify(all));
  } catch {}
}

function loadSettings(): PreviewSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let state = loadSettings();
const listeners = new Set<() => void>();

function setState(updater: (previous: PreviewSettings) => PreviewSettings) {
  state = updater(state);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      state = { ...DEFAULT_SETTINGS, ...JSON.parse(event.newValue) };
      listeners.forEach((listener) => listener());
    } catch {}
  });
}

export function usePreviewSettings(
  songId?: string | null,
  directiveDefaults?: { transposeVal: number; capoVal: number },
  variantId?: string | null,
) {
  const settings = useSyncExternalStore(subscribe, getSnapshot);
  const previousScope = useRef<string | null>(null);

  useEffect(() => {
    if (!songId) return;
    const scope = `${songId}|${variantId ?? "default"}`;
    const sameSong = previousScope.current?.split("|")[0] === songId;
    previousScope.current = scope;
    const overlay = sameSong ? null : loadSongPitchOverlay(songId);
    if (overlay) {
      setState((previous) => ({
        ...previous,
        transposeVal: overlay.transposeVal,
        capoVal: overlay.capoVal,
      }));
    } else if (directiveDefaults) {
      setState((previous) => ({
        ...previous,
        transposeVal: directiveDefaults.transposeVal,
        capoVal: directiveDefaults.capoVal,
      }));
    }
  }, [
    directiveDefaults,
    directiveDefaults?.capoVal,
    directiveDefaults?.transposeVal,
    songId,
    variantId,
  ]);

  const updateSetting = useCallback(
    <K extends keyof PreviewSettings>(key: K, value: PreviewSettings[K]) => {
      setState((previous) => {
        const next = { ...previous, [key]: value };
        if (songId && (key === "transposeVal" || key === "capoVal")) {
          saveSongPitchOverlay(songId, {
            transposeVal: next.transposeVal,
            capoVal: next.capoVal,
          });
        }
        return next;
      });
    },
    [songId],
  );

  const resetSettings = useCallback(() => {
    if (songId) {
      clearSongPitchOverlay(songId);
      setState((previous) => ({
        ...DEFAULT_SETTINGS,
        fontSize: previous.fontSize,
        instrument: previous.instrument,
        showDiagrams: previous.showDiagrams,
        showChords: previous.showChords,
        transposeVal: directiveDefaults?.transposeVal ?? 0,
        capoVal: directiveDefaults?.capoVal ?? 0,
      }));
    } else {
      setState(() => DEFAULT_SETTINGS);
    }
  }, [directiveDefaults?.capoVal, directiveDefaults?.transposeVal, songId]);

  return { settings, updateSetting, resetSettings };
}
