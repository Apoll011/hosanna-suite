// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowRightLeft, Music } from "lucide-react";
import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { IAceEditorProps } from "react-ace";
import type { ChordProDiffEditorProps } from "../diff/DiffEditor";
import { ChordProDiffEditor } from "../diff/DiffEditor";
import { registerFormatShortcut } from "../formatter/integrations/ace";
import type { FormatResult } from "../formatter/types";
import { createChordCompleter } from "./chordCompletions";
import { createDirectiveCompleter, createFilteredTextCompleter } from "./directiveCompletions";
import type { ChordProDiagnostic, LintController } from "./lint";
import { attachChordProLinter, injectChordProLintStyles } from "./lint";
import { computeDirectiveInsertion, findDirectiveValueRange } from "./directiveFocus";
import { registerChordproMode } from "./mode-chordpro";
import {
  buildSectionWrap,
  nextVerseLabel,
  offsetFromRowColumn,
  SECTION_LABELS,
  type SectionType,
} from "./sections";
import { registerChordproSnippets } from "./snippets-chordpro";
import { getChordProMessages } from "../i18n";
import { transposeChordProSource } from "../parser/transposeSource";

let aceLoaderPromise: Promise<React.ComponentType<IAceEditorProps>> | null = null;

/**
 * Preloads Ace Editor, its themes, and ChordPro syntax modes in the background.
 * Call this after your app finishes loading or in an idle callback so that clicking
 * a song or opening the editor renders immediately with zero delay.
 */
export function preloadEditor(): Promise<React.ComponentType<IAceEditorProps>> {
  if (!aceLoaderPromise) {
    aceLoaderPromise = (async () => {
      try {
        // 1. First import and initialize ace-builds
        const aceModule = await import("ace-builds");
        const ace = (aceModule as any)?.default || aceModule;

        if (typeof window !== "undefined" && ace) {
          (window as any).ace = ace;
        }

        // 2. Once window.ace is defined, import react-ace and all themes/extensions
        const [reactAceModule] = await Promise.all([
          import("react-ace"),
          import("ace-builds/src-noconflict/ext-language_tools"),
          import("ace-builds/src-noconflict/ext-searchbox"),
          import("ace-builds/src-noconflict/theme-dracula"),
          import("ace-builds/src-noconflict/theme-github"),
          import("ace-builds/src-noconflict/theme-monokai"),
          import("ace-builds/src-noconflict/theme-solarized_dark"),
          import("ace-builds/src-noconflict/theme-solarized_light"),
          import("ace-builds/src-noconflict/theme-textmate"),
          import("ace-builds/src-noconflict/theme-tomorrow"),
          import("ace-builds/src-noconflict/theme-tomorrow_night"),
        ]);

        const AceEditor = (reactAceModule as any)?.default || reactAceModule;

        if (ace) {
          await registerChordproMode(ace);
          await registerChordproSnippets(ace);

          if (typeof ace.require === "function") {
            try {
              const langTools = ace.require("ace/ext/language_tools");
              if (
                langTools &&
                typeof langTools.setCompleters === "function" &&
                typeof window !== "undefined" &&
                !(window as any)._chordproCompleterRegistered
              ) {
                const chordCompleter = createChordCompleter();

                // Drop directive names from Ace "local" word completion so they
                // only appear via snippets / the dedicated directive completer.
                langTools.setCompleters([
                  langTools.snippetCompleter,
                  createDirectiveCompleter(),
                  createFilteredTextCompleter(langTools.textCompleter),
                  langTools.keyWordCompleter,
                  chordCompleter,
                ]);
                (window as any)._chordproCompleterRegistered = true;
              }
            } catch {
              // Ignore completer registration errors
            }
          }
        }

        if (!AceEditor) {
          throw new Error("Failed to resolve AceEditor component");
        }

        return AceEditor;
      } catch (error) {
        console.error("Failed to load Ace editor:", error);
        aceLoaderPromise = null; // allow retry if failed
        const ErrorFallback: React.FC<any> = () => (
          <div className="w-full h-full flex items-center justify-center p-4 text-center text-sm text-red-500 bg-red-50/50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-900/30">
            Failed to load code editor. Please ensure &apos;ace-builds&apos; and
            &apos;react-ace&apos; are installed.
          </div>
        );
        return ErrorFallback;
      }
    })();
  }
  return aceLoaderPromise;
}

// Dynamically lazy-load AceEditor and all Ace themes/extensions on demand
const LazyAce = React.lazy<React.ComponentType<IAceEditorProps>>(async () => {
  const Component = await preloadEditor();
  return { default: Component };
});

function wrapSelectionInSection(editor: any, sectionType: SectionType) {
  if (!editor || !editor.getSelection || !editor.session) return;
  if (
    typeof editor.session.getTextRange !== "function" ||
    typeof editor.session.replace !== "function"
  ) {
    return;
  }

  const selection = editor.getSelection();
  if (!selection || typeof selection.getRange !== "function") return;

  const range = selection.getRange();
  if (!range) return;

  const selectedText = editor.session.getTextRange(range);
  if (!selectedText || !selectedText.trim()) return;

  let label = SECTION_LABELS[sectionType].defaultLabel;
  if (sectionType === "verse" && typeof editor.getValue === "function") {
    const currentText = editor.getValue();
    const start = range.start ?? { row: 0, column: 0 };
    const offset = offsetFromRowColumn(currentText, start.row, start.column);
    label = nextVerseLabel(currentText, offset);
  }

  editor.session.replace(range, buildSectionWrap(selectedText, sectionType, label));
}

const ALL_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const NOTE_MAP: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};
function getKeyFromText(text: string): string | null {
  const match = text.match(/\{key:\s*([^}]+)\}/i);
  return match ? match[1].trim() : null;
}

function getOriginalKeyFromText(text: string): string | null {
  const match = text.match(/\{original_key:\s*([^}]+)\}/i);
  return match ? match[1].trim() : null;
}

function getSemitones(fromNote: string, toNote: string): number {
  const from = NOTE_MAP[fromNote];
  const to = NOTE_MAP[toNote];
  if (from === undefined || to === undefined) return 0;
  return (to - from + 12) % 12;
}

interface TransposeModalProps {
  visible: boolean;
  currentText: string;
  hasSelection: boolean;
  language?: string;
  onConfirm: (newText: string, targetNote: string) => void;
  onClose: () => void;
}

function TransposeModal({
  visible,
  currentText,
  hasSelection,
  language,
  onConfirm,
  onClose,
}: TransposeModalProps) {
  const m = getChordProMessages(language).editor;
  const sourceKey = visible
    ? (getKeyFromText(currentText) ?? getOriginalKeyFromText(currentText))
    : null;
  const currentKey = visible ? (sourceKey ?? "C") : null;
  const [targetNote, setTargetNote] = useState(currentKey ?? "C");

  useEffect(() => {
    if (visible && currentKey) setTargetNote(currentKey);
  }, [visible, currentKey]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (visible) document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [visible, onClose]);

  if (!visible || !currentKey) return null;

  const semitones = getSemitones(currentKey ?? "C", targetNote);
  const previewText = transposeChordProSource(currentText, {
    toKey: targetNote,
    fromKey: sourceKey ?? currentKey ?? "C",
  }).content;

  const handleConfirm = () => {
    onConfirm(previewText, targetNote);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-m3-bg/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chordpro-transpose-title"
        className="bg-m3-card rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] w-full max-w-[520px] max-h-[80dvh] flex flex-col border border-m3-border"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-m3-border/70">
          <h2 id="chordpro-transpose-title" className="text-title text-m3-text">
            {m.transposeTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={m.close}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-m3-secondary hover:bg-m3-hover hover:text-m3-text transition-colors text-xl leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-5 flex flex-col gap-4 overflow-y-auto flex-1">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <span className="block text-label text-m3-secondary mb-1.5">
                {m.currentKey}
              </span>
              <div className="min-h-10 px-3 flex items-center rounded-[var(--radius-md)] bg-m3-sidebar border border-m3-border text-sm font-semibold text-m3-text">
                {currentKey}
              </div>
            </div>

            <div className="mt-5 shrink-0 w-8 h-8 rounded-full bg-m3-primary/10 flex items-center justify-center">
              <ArrowRightLeft className="w-3.5 h-3.5 text-m3-primary" />
            </div>

            <div className="flex-1">
              <label
                htmlFor="chordpro-target-key"
                className="block text-label text-m3-secondary mb-1.5"
              >
                {m.targetKey}
              </label>
              <select
                id="chordpro-target-key"
                value={targetNote}
                onChange={(e) => setTargetNote(e.target.value)}
                className="w-full min-h-10 px-3 bg-m3-card border border-m3-control-border rounded-[var(--radius-md)] text-sm font-semibold text-m3-text focus:outline-none focus:border-m3-primary"
              >
                {ALL_NOTES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {semitones !== 0 && (
            <span className="inline-flex self-start text-label text-m3-primary bg-m3-primary/10 px-2.5 py-1 rounded-[var(--radius-sm)] border border-m3-primary/20 tabular-nums">
              {m.semitones(semitones)}
            </span>
          )}

          <div>
            <p className="mb-2 text-xs text-m3-secondary">
              {hasSelection ? m.selectionHint : m.fullSongHint}
            </p>
            <div className="flex items-center gap-1.5 text-label text-m3-secondary mb-1.5">
              <Music className="w-3.5 h-3.5" />
              {m.preview}
            </div>
            <pre className="text-xs bg-m3-sidebar rounded-[var(--radius-md)] p-3 overflow-auto max-h-[200px] text-m3-text border border-m3-border whitespace-pre-wrap font-mono">
              {previewText}
            </pre>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-m3-border/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-10 text-sm font-medium rounded-[var(--radius-md)] border border-m3-control-border text-m3-text hover:bg-m3-hover transition-colors cursor-pointer"
          >
            {m.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex items-center gap-1.5 px-4 min-h-10 text-sm font-medium rounded-[var(--radius-md)] bg-m3-primary hover:bg-m3-primary-dark text-m3-on-primary transition-colors cursor-pointer shadow-sm"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            {m.transpose}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ContextMenuState {
  x: number;
  y: number;
  visible: boolean;
}

function EditorContextMenu({
  state,
  language,
  onAction,
  onTranspose,
  onClose,
}: {
  state: ContextMenuState;
  language?: string;
  onAction: (type: SectionType) => void;
  onTranspose: () => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const m = getChordProMessages(language).editor;
  const menuItems: { type: SectionType; label: string; shortcut: string }[] = [
    { type: "verse", label: m.wrapVerse, shortcut: "Alt+V" },
    { type: "chorus", label: m.wrapChorus, shortcut: "Alt+R" },
    { type: "bridge", label: m.wrapBridge, shortcut: "Alt+P" },
  ];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (state.visible) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [state.visible, onClose]);

  if (!state.visible) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      className="fixed z-[9999] w-56 bg-m3-card border border-m3-border rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] py-1.5 animate-in fade-in zoom-in-95 duration-150"
      style={{ left: state.x, top: state.y }}
    >
      <div className="px-3 py-1.5 text-caption font-semibold text-m3-secondary uppercase tracking-wider select-none border-b border-m3-border/70 mb-1">
        {m.wrapSelectionIn}
      </div>
      {menuItems.map((item) => (
        <button
          key={item.type}
          type="button"
          role="menuitem"
          className="w-full flex items-center gap-2.5 px-3 min-h-9 text-left text-sm text-m3-text hover:bg-m3-hover transition-colors cursor-pointer"
          onClick={() => {
            onAction(item.type);
            onClose();
          }}
        >
          <span className="flex-1 font-medium">{item.label}</span>
          <span className="text-[11px] font-mono text-m3-secondary bg-m3-sidebar px-1.5 py-0.5 rounded-[var(--radius-sm)]">
            {item.shortcut}
          </span>
        </button>
      ))}
      <div className="border-t border-m3-border/70 mt-1 pt-1">
        <button
          type="button"
          role="menuitem"
          className="w-full flex items-center gap-2.5 px-3 min-h-9 text-left text-sm text-m3-text hover:bg-m3-hover transition-colors cursor-pointer"
          onClick={() => {
            onTranspose();
            onClose();
          }}
        >
          <span className="flex-1 font-medium">{m.transpose}</span>
          <span className="text-[11px] font-mono text-m3-secondary bg-m3-sidebar px-1.5 py-0.5 rounded-[var(--radius-sm)]">
            Alt+T
          </span>
        </button>
      </div>
    </div>
  );
}

export interface EditorSettings {
  theme?: string;
  fontSize?: number;
  wordWrap?: boolean;
  showLineNumbers?: boolean;
}

const DEFAULT_EDITOR_SETTINGS: Required<EditorSettings> = {
  theme: "textmate",
  fontSize: 14,
  wordWrap: true,
  showLineNumbers: true,
};

/**
 * A pending change (e.g. an AI suggestion) to review in place of the text
 * editor. While set, the editor shows a VS Code-style diff between `value`
 * and `content` with per-change keep/undo. The user's own text is untouched
 * until `onAccept` runs.
 */
export interface EditorProposal extends Omit<
  ChordProDiffEditorProps,
  "original" | "modified" | "theme" | "fontSize"
> {
  /** The proposed full source. */
  content: string;
}

export interface EditorDirectiveFocus {
  name: string;
  /** Change to move focus again for the same directive. */
  token: number;
}

export interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  onSave?: (value: string) => void;
  onDiagnostics?: (diagnostics: ChordProDiagnostic[]) => void;
  /**
   * Called after a format operation (Ctrl/Cmd+Shift+F) completes.
   * Provides the FormatResult so the consumer can show toast/notification feedback.
   */
  onFormat?: (result: FormatResult) => void;
  settings?: EditorSettings;
  mode?: string;
  readOnly?: boolean;
  language?: string;
  fallback?: React.ReactNode;
  /** When set, replaces the text editor with an inline diff review. */
  proposal?: EditorProposal | null;
  /** Focus (or create) a ChordPro directive value after the editor is ready. */
  focusDirective?: EditorDirectiveFocus | null;
}

const DARK_ACE_THEMES = new Set(["dracula", "monokai", "solarized_dark", "tomorrow_night"]);

export function Editor(props: EditorProps) {
  const { proposal, value, settings } = props;
  if (proposal) {
    const { content, ...diffProps } = proposal;
    const theme = settings?.theme;
    return (
      <ChordProDiffEditor
        {...diffProps}
        original={value}
        modified={content}
        fontSize={settings?.fontSize}
        theme={theme ? (DARK_ACE_THEMES.has(theme) ? "dark" : "light") : "auto"}
      />
    );
  }
  return <TextEditor {...props} />;
}

function TextEditor({
  value,
  onChange,
  onSave,
  onDiagnostics,
  onFormat,
  settings,
  mode = "chordpro",
  readOnly = false,
  language,
  fallback = null,
  focusDirective = null,
}: EditorProps) {
  const activeSettings = {
    ...DEFAULT_EDITOR_SETTINGS,
    ...settings,
  };
  const editorRef = useRef<any>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [transposeModal, setTransposeModal] = useState(false);
  const [transposeSelection, setTransposeSelection] = useState<{
    start: number;
    end: number;
  } | null>(null);

  const linterRef = useRef<LintController | null>(null);
  const pendingDirectiveFocusRef = useRef<EditorDirectiveFocus | null>(null);
  const appliedDirectiveFocusRef = useRef<number | null>(null);

  const focusDirectiveValue = useCallback(
    (focus: EditorDirectiveFocus) => {
      const editor = editorRef.current;
      if (!editor) return false;

      const doc = editor.session?.getDocument?.();
      if (!doc) return false;

      const range = findDirectiveValueRange(editor.getValue(), focus.name);
      if (range) {
        const start = doc.indexToPosition(range.start);
        editor.focus();
        if (!readOnly && range.end > range.start) {
          editor.selection.setRange({
            start,
            end: doc.indexToPosition(range.end),
          });
        } else {
          editor.moveCursorToPosition(start);
        }
        editor.scrollToLine(start.row, true, true, () => {});
        return true;
      }

      if (readOnly) {
        editor.focus();
        return true;
      }

      const insertion = computeDirectiveInsertion(editor.getValue(), focus.name);
      doc.insert(doc.indexToPosition(insertion.offset), insertion.text);
      editor.focus();
      editor.moveCursorToPosition(doc.indexToPosition(insertion.cursorOffset));
      editor.scrollToLine(doc.indexToPosition(insertion.cursorOffset).row, true, true, () => {});
      return true;
    },
    [readOnly],
  );

  useEffect(() => {
    if (!focusDirective) return;
    if (appliedDirectiveFocusRef.current === focusDirective.token) return;
    if (!editorRef.current) {
      pendingDirectiveFocusRef.current = focusDirective;
      return;
    }
    appliedDirectiveFocusRef.current = focusDirective.token;
    pendingDirectiveFocusRef.current = null;
    focusDirectiveValue(focusDirective);
  }, [focusDirective, focusDirectiveValue]);

  const handleContextMenuAction = useCallback((type: SectionType) => {
    if (editorRef.current) {
      wrapSelectionInSection(editorRef.current, type);
    }
  }, []);

  const openTransposeModal = useCallback(() => {
    const editor = editorRef.current;
    const selection = editor?.getSelectionRange?.();
    const doc = editor?.session?.doc;
    if (selection && doc) {
      const start = doc.positionToIndex(selection.start);
      const end = doc.positionToIndex(selection.end);
      setTransposeSelection(end > start ? { start, end } : null);
    } else {
      setTransposeSelection(null);
    }
    setTransposeModal(true);
  }, []);

  useEffect(() => {
    injectChordProLintStyles();

    return () => {
      if (linterRef.current) {
        linterRef.current.dispose();
      }
    };
  }, []);

  // Run linter whenever the text value or language changes
  useEffect(() => {
    if (linterRef.current) {
      linterRef.current.lint(value, language ? { language } : undefined);
    }
  }, [value, language]);

  const handleTransposeConfirm = useCallback(
    (newText: string, targetNote: string) => {
      if (transposeSelection) {
        const fromKey = getKeyFromText(value) ?? getOriginalKeyFromText(value) ?? "C";
        const selected = value.slice(transposeSelection.start, transposeSelection.end);
        const updated = transposeChordProSource(selected, {
          semitones: getSemitones(fromKey, targetNote),
        }).content;
        onChange(
          value.slice(0, transposeSelection.start) + updated + value.slice(transposeSelection.end),
        );
        setTransposeSelection(null);
        return;
      }
      let result = newText;

      const hasOriginalKey = /\{original_key:\s*[^}]+\}/i.test(result);
      const hasKey = /\{key:\s*[^}]+\}/i.test(result);

      if (!hasOriginalKey && hasKey) {
        // No original_key yet: save current key as original_key, then update key
        const currentKey = getKeyFromText(value) ?? getOriginalKeyFromText(value);
        if (currentKey) {
          result = result.replace(
            /\{key:\s*([^}]+)\}/i,
            `{original_key: ${currentKey}}\n{key: ${targetNote}}`,
          );
        } else {
          result = result.replace(/\{key:\s*[^}]+\}/i, `{key: ${targetNote}}`);
        }
      } else if (hasOriginalKey && hasKey) {
        // original_key already preserved: just update key
        result = result.replace(/\{key:\s*[^}]+\}/i, `{key: ${targetNote}}`);
      } else {
        // No directives at all: prepend original_key and key
        const currentKey = getKeyFromText(value) ?? "C";
        result = `{original_key: ${currentKey}}\n{key: ${targetNote}}\n` + result;
      }

      onChange(result);
    },
    [onChange, value, transposeSelection],
  );

  const handleLoad = useCallback(
    (editor: any) => {
      if (!editor) return;
      editorRef.current = editor;

      const aceInstance = (window as any).ace;
      if (aceInstance && mode === "chordpro") {
        linterRef.current = attachChordProLinter(
          aceInstance,
          editor,
          onDiagnostics,
          250,
          language ? { language } : undefined,
        );
        linterRef.current.lint(editor.getValue());
      }

      const pendingDirectiveFocus = pendingDirectiveFocusRef.current;
      if (pendingDirectiveFocus) {
        pendingDirectiveFocusRef.current = null;
        appliedDirectiveFocusRef.current = pendingDirectiveFocus.token;
        requestAnimationFrame(() => focusDirectiveValue(pendingDirectiveFocus));
      }

      if (editor.commands && typeof editor.commands.addCommand === "function") {
        editor.commands.addCommand({
          name: "save",
          bindKey: { win: "Ctrl-S", mac: "Cmd-S" },
          exec: (ed: any) => {
            if (ed && typeof ed.getValue === "function") {
              onSave?.(ed.getValue());
            }
          },
        });

        // Wrap-in-section keyboard shortcuts
        editor.commands.addCommand({
          name: "wrapInVerse",
          bindKey: { win: "Alt-V", mac: "Alt-V" },
          exec: (ed: any) => wrapSelectionInSection(ed, "verse"),
        });
        editor.commands.addCommand({
          name: "wrapInChorus",
          bindKey: { win: "Alt-R", mac: "Alt-R" },
          exec: (ed: any) => wrapSelectionInSection(ed, "chorus"),
        });
        editor.commands.addCommand({
          name: "wrapInBridge",
          bindKey: { win: "Alt-P", mac: "Alt-P" },
          exec: (ed: any) => wrapSelectionInSection(ed, "bridge"),
        });

        // Transpose shortcut (Alt+T)
        editor.commands.addCommand({
          name: "transpose",
          bindKey: { win: "Alt-T", mac: "Alt-T" },
          exec: () => setTransposeModal(true),
        });

        // Format document shortcut (Ctrl/Cmd + Shift + F)
        // Formats selection if active, otherwise formats the whole document.
        registerFormatShortcut(editor, (result) => {
          onFormat?.(result);
        });
      }

      // Context menu on right-click when text is selected
      if (editor.container && typeof editor.container.addEventListener === "function") {
        const handleContextMenu = (e: MouseEvent) => {
          if (!editor || typeof editor.getSelectedText !== "function") return;
          const selectedText = editor.getSelectedText();
          if (selectedText && selectedText.trim()) {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu({ x: e.clientX, y: e.clientY, visible: true });
          }
        };

        editor.container.addEventListener("contextmenu", handleContextMenu);
      }
    },
    [onSave, onFormat, focusDirectiveValue],
  );

  return (
    <>
      <Suspense fallback={fallback}>
        <LazyAce
          mode={mode}
          theme={activeSettings.theme}
          width="100%"
          height="100%"
          value={value}
          onChange={onChange}
          onLoad={handleLoad}
          readOnly={readOnly}
          fontSize={activeSettings.fontSize}
          wrapEnabled={activeSettings.wordWrap}
          showGutter={activeSettings.showLineNumbers}
          setOptions={{
            enableLiveAutocompletion: true,
            enableBasicAutocompletion: true,
            enableSnippets: true,
            showLineNumbers: activeSettings.showLineNumbers,
            tabSize: 2,
            useWorker: false,
          }}
        />
      </Suspense>
      <EditorContextMenu
        state={contextMenu}
        language={language}
        onAction={handleContextMenuAction}
        onTranspose={openTransposeModal}
        onClose={() => setContextMenu((s) => ({ ...s, visible: false }))}
      />
      <TransposeModal
        visible={transposeModal}
        currentText={
          transposeSelection ? value.slice(transposeSelection.start, transposeSelection.end) : value
        }
        hasSelection={transposeSelection !== null}
        language={language}
        onConfirm={handleTransposeConfirm}
        onClose={() => setTransposeModal(false)}
      />
    </>
  );
}

export default Editor;
