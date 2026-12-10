// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useMemo } from "react";
import {
  DEFAULT_STUDIO_SETTINGS,
  isEditorTheme,
  normalizeEditorFontSize,
  studioSettings,
  useStudioSettings,
  type EditorTheme,
} from "../lib/studioSettings";

export interface EditorSettings {
  theme: string;
  fontSize: number;
  wordWrap: boolean;
  showLineNumbers: boolean;
}

export const EDITOR_THEMES: { value: EditorTheme; label: string }[] = [
  { value: "textmate", label: "Textmate (claro)" },
  { value: "github", label: "GitHub (claro)" },
  { value: "tomorrow", label: "Tomorrow (claro)" },
  { value: "solarized_light", label: "Solarized Light (claro)" },
  { value: "monokai", label: "Monokai (escuro)" },
  { value: "dracula", label: "Dracula (escuro)" },
  { value: "tomorrow_night", label: "Tomorrow Night (escuro)" },
  { value: "solarized_dark", label: "Solarized Dark (escuro)" },
];

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  theme: DEFAULT_STUDIO_SETTINGS.editorTheme,
  fontSize: DEFAULT_STUDIO_SETTINGS.editorFontSize,
  wordWrap: DEFAULT_STUDIO_SETTINGS.editorWordWrap,
  showLineNumbers: DEFAULT_STUDIO_SETTINGS.editorLineNumbers,
};

export function useEditorSettings() {
  const { settings } = useStudioSettings();

  const editorSettings = useMemo<EditorSettings>(
    () => ({
      theme: settings.editorTheme,
      fontSize: settings.editorFontSize,
      wordWrap: settings.editorWordWrap,
      showLineNumbers: settings.editorLineNumbers,
    }),
    [
      settings.editorTheme,
      settings.editorFontSize,
      settings.editorWordWrap,
      settings.editorLineNumbers,
    ],
  );

  const updateSetting = useCallback(
    <K extends keyof EditorSettings>(key: K, value: EditorSettings[K]) => {
      if (key === "theme") {
        if (isEditorTheme(value)) studioSettings.setKey("editorTheme", value);
        return;
      }
      if (key === "fontSize") {
        if (typeof value === "number") {
          studioSettings.setKey("editorFontSize", normalizeEditorFontSize(value));
        }
        return;
      }
      if (key === "wordWrap") {
        studioSettings.setKey("editorWordWrap", Boolean(value));
        return;
      }
      if (key === "showLineNumbers") {
        studioSettings.setKey("editorLineNumbers", Boolean(value));
      }
    },
    [],
  );

  const resetSettings = useCallback(() => {
    studioSettings.set({
      editorTheme: DEFAULT_STUDIO_SETTINGS.editorTheme,
      editorFontSize: DEFAULT_STUDIO_SETTINGS.editorFontSize,
      editorWordWrap: DEFAULT_STUDIO_SETTINGS.editorWordWrap,
      editorLineNumbers: DEFAULT_STUDIO_SETTINGS.editorLineNumbers,
    });
  }, []);

  return { settings: editorSettings, updateSetting, resetSettings };
}
