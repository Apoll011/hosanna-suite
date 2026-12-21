/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EditorSettingsPanel } from "@/src/components/EditorSettingsPanel";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useEditorSettings } from "@/src/hooks/useEditorSettings";
import { useStudioSettings, type EditorLayout } from "@/src/lib/studioSettings";
import { useI18n } from "@/src/lib/i18n";
import { emitOnboardingEvent } from "@/src/lib/tour";
import { ChordProPreviewSettings, usePreviewSettings } from "@hosanna/print";
import {
  Button,
  Can,
  Modal,
  Spinner,
  SpringDropdown,
  useCan,
  type SpringDropdownOption,
} from "@hosanna/ui";

import {
  ChordProRenderer,
  SCORE_CRITERION_POINTS,
  instrumentRegistry,
  parseChordPro,
  resolveChords,
  resolveVariantDefaults,
} from "@hosanna/chordpro";
import { Editor, type EditorDirectiveFocus } from "@hosanna/chordpro/editor";
import { ChordProDiffEditor } from "@hosanna/chordpro/diff";
import {
  DIFF_THEME_STYLE,
  aiContextBridge,
  aiProposals,
  useDiffLabels,
  useSongProposal,
} from "@hosanna/logos-ai";
import { usePrint } from "@hosanna/print";
import { useSong, useSongs } from "@hosanna/workspace-data/react";
import { Song } from "@hosanna/workspace-data/types";
import {
  ArrowLeft,
  Columns,
  EditIcon,
  File,
  HelpCircle,
  LayoutTemplate,
  PanelRight,
  Printer,
  Save,
  Settings,
  Settings2,
  X,
} from "lucide-react";
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { HelpModal } from "../../components/modals/HelpModal";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";
import { track } from "../../lib/posthog";
import { songRowMetadataFromContent } from "../../lib/songRowMetadata";
import { getAutoFixForCriterion } from "../../lib/libraryHealth/autoFixes/registry";
import {
  clearSongConflict,
  subscribeSongConflict,
  type SongConflict,
} from "../../lib/songConflicts";
import { getDatabase } from "@hosanna/workspace-data/db";
import { SongSaveQueue, type SongSaveState } from "../../lib/songSaveQueue";

type LayoutMode = "editor" | "split" | "preview";

const METADATA_DIRECTIVE_BY_CRITERION: Partial<Record<string, string>> = {
  title: "title",
  artist: "artist",
  key: "key",
  tempo: "tempo",
  songNumber: "song_number",
  ccli: "ccli",
  youtube: "youtube",
  duration: "duration",
};

function resolveEditorLayout(canUpdate: boolean, preferred: EditorLayout): LayoutMode {
  if (!canUpdate) return "preview";
  if (
    preferred === "split" &&
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 767px)").matches
  ) {
    return "editor";
  }
  return preferred;
}

export const SongEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { navigate } = useAppNavigate();
  const { t, language } = useI18n();
  const { organization } = useAuth();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";

  const { granted: canUpdateSong } = useCan("song.update");

  const { data: song, isLoading, isError, error } = useSong(id || null);
  const { updateSong, isUpdating } = useSongs();
  const { printSong } = usePrint();
  const { showToast } = useSync();

  const [content, setContent] = useState(() => song?.content ?? "");
  // Pending AI edit for this song (lives in a global store, so it is here
  // even if the AI proposed it while the user was somewhere else).
  const aiProposal = useSongProposal(canUpdateSong ? id : null);
  const diffLabels = useDiffLabels();

  const deferredContent = useDeferredValue(content);

  const { settings: studioPrefs } = useStudioSettings();

  const [chosenLayoutMode, setChosenLayoutMode] = useState<LayoutMode | null>(null);
  const layoutMode =
    chosenLayoutMode ?? resolveEditorLayout(canUpdateSong, studioPrefs.defaultEditorLayout);
  const setUserLayoutMode = useCallback((mode: LayoutMode) => {
    setChosenLayoutMode(mode);
  }, []);

  const [showEditorSettings, setShowEditorSettings] = useState(false);
  const [showPreviewSettings, setShowPreviewSettings] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showScoreDrawer, setShowScoreDrawer] = useState(false);
  const [initializedSongId, setInitializedSongId] = useState<string | null>(song?.id ?? null);
  const [directiveFocus, setDirectiveFocus] = useState<EditorDirectiveFocus | null>(null);
  const directiveFocusTokenRef = useRef(0);
  const [songConflicts, setSongConflicts] = useState<SongConflict[]>([]);
  const songConflict = songConflicts.find((conflict) => conflict.server.id === song?.id) ?? null;
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [resolvingConflict, setResolvingConflict] = useState(false);
  const [saveState, setSaveState] = useState<SongSaveState>("saved");
  const isMountedRef = useRef(true);
  const currentSongIdRef = useRef<string | null>(null);
  const songConflictRef = useRef<SongConflict | null>(songConflict);
  const updateSongRef = useRef(updateSong);
  const trackRef = useRef(track);
  const layoutModeRef = useRef(layoutMode);
  const previousPendingSaveRef = useRef<{ songId: string; content: string } | null>(null);
  songConflictRef.current = songConflict;
  updateSongRef.current = updateSong;
  trackRef.current = track;
  layoutModeRef.current = layoutMode;

  const saveQueueRef = useRef<SongSaveQueue | null>(null);
  if (!saveQueueRef.current) {
    const queue = new SongSaveQueue({
      persist: async (songId, snapshot) => {
        const updates: Partial<Song> = {
          content: snapshot,
          ...songRowMetadataFromContent(snapshot),
        };
        return updateSongRef.current({ id: songId, data: updates });
      },
      onStateChange: (next) => {
        if (isMountedRef.current) setSaveState(next);
      },
      onSaved: () => {
        trackRef.current("song_saved", { layout_mode: layoutModeRef.current });
        emitOnboardingEvent("song-saved");
      },
    });
    if (song) queue.bindSong(song.id, song.content, song.updatedAt);
    saveQueueRef.current = queue;
  }
  const saveQueue = saveQueueRef.current;

  const markEditorDirty = useCallback(
    (next: string) => {
      saveQueue.edit(next);
    },
    [saveQueue],
  );

  if (song && song.id !== initializedSongId) {
    if (initializedSongId && saveQueue.isDirty() && !songConflictRef.current) {
      previousPendingSaveRef.current = {
        songId: initializedSongId,
        content: saveQueue.getContent(),
      };
    }
    setInitializedSongId(song.id);
    setContent(song.content);
    saveQueue.bindSong(song.id, song.content, song.updatedAt);
  }

  const requestDirectiveFocus = useCallback((name: string) => {
    directiveFocusTokenRef.current += 1;
    setDirectiveFocus({ name, token: directiveFocusTokenRef.current });
  }, []);

  useEffect(() => subscribeSongConflict(setSongConflicts), []);

  const {
    settings: editorSettings,
    updateSetting: updateEditorSetting,
    resetSettings: resetEditorSettings,
  } = useEditorSettings();

  const renderContent = deferredContent || content;
  const parsedSong = useMemo(() => parseChordPro(renderContent), [renderContent]);
  const songScore = parsedSong.score();
  const missingCriteria = new Set(songScore.missing);

  useEffect(() => {
    if (!showScoreDrawer) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowScoreDrawer(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showScoreDrawer]);
  const variantOptions = useMemo<SpringDropdownOption<string>[]>(
    () => [
      { id: "", label: t("songEditor.defaultVariant") },
      ...(parsedSong.variants ?? []).map((variant) => ({ id: variant.id, label: variant.name })),
    ],
    [parsedSong.variants, t],
  );

  const directiveDefaults = useMemo(() => {
    const variant = selectedVariant
      ? parsedSong.variants?.find((item) => item.id === selectedVariant)
      : undefined;
    const defaults = resolveVariantDefaults(parsedSong.default!, variant);
    return { transposeVal: defaults.keyShift, capoVal: defaults.capo };
  }, [parsedSong, selectedVariant]);

  const { settings, updateSetting, resetSettings } = usePreviewSettings(
    song?.id,
    directiveDefaults,
    selectedVariant,
  );
  const { fontSize, showDiagrams } = settings;

  useEffect(() => {
    if (!song?.id) return;
    updateSetting("showChords", studioPrefs.showChordsDefault);
  }, [song?.id, studioPrefs.showChordsDefault, updateSetting]);

  const supportsCapo = useMemo(() => {
    return instrumentRegistry.get(settings.instrument)?.supportsCapo ?? false;
  }, [settings.instrument]);

  const { capoLabel } = useMemo(() => {
    const version = selectedVariant
      ? parsedSong.variants?.find((item) => item.id === selectedVariant)
      : parsedSong.default;
    return resolveChords({
      chords: [],
      key: typeof version?.metadata.key === "string" ? version.metadata.key : undefined,
      keyShift: settings.transposeVal,
      capo: settings.capoVal,
      instrument: settings.instrument,
    });
  }, [parsedSong, selectedVariant, settings.transposeVal, settings.capoVal, settings.instrument]);

  const transformedSong = useMemo(() => {
    const delta = settings.transposeVal - (supportsCapo ? settings.capoVal : 0);
    let transformed = parsedSong
      .selectVariant(selectedVariant)
      .transpose(delta)
      .instrument(settings.instrument);
    if (!settings.showChords) transformed = transformed.removeChords(true);
    return transformed;
  }, [
    parsedSong,
    selectedVariant,
    settings.instrument,
    settings.showChords,
    settings.transposeVal,
    settings.capoVal,
    supportsCapo,
  ]);

  useEffect(() => {
    if (!song) return;

    if (song.id !== currentSongIdRef.current) {
      currentSongIdRef.current = song.id;
      return;
    }

    if (saveQueue.applyRemote(song.id, song.content, song.updatedAt)) {
      setContent(song.content);
    }
  }, [song, saveQueue]);

  const [prevSongIdForVariant, setPrevSongIdForVariant] = useState(song?.id);
  if (song?.id !== prevSongIdForVariant) {
    setPrevSongIdForVariant(song?.id);
    setSelectedVariant(null);
  }

  const [prevAiProposal, setPrevAiProposal] = useState(aiProposal);
  if (aiProposal !== prevAiProposal) {
    setPrevAiProposal(aiProposal);
    if (aiProposal) {
      setUserLayoutMode(layoutMode === "preview" ? "split" : layoutMode);
    }
  }

  useEffect(() => {
    if (!song) {
      aiContextBridge.setSong(null);
      return;
    }
    aiContextBridge.setSong({
      songId: song.id,
      title: song.title,
      artist: song.artist,
      content: deferredContent,
      updatedAt: song.updatedAt,
      folderId: song.folderId ?? null,
    });
  }, [song, deferredContent]);

  useEffect(() => {
    return () => {
      aiContextBridge.setSong(null);
    };
  }, []);

  const acceptAiProposal = useCallback(
    (next: string) => {
      if (!aiProposal) return;
      setContent(next);
      markEditorDirty(next);
      aiProposals.resolve(aiProposal.key, "accepted");
      showToast(t("ai.chat.appliedToEditor"), "success");
    },
    [aiProposal, markEditorDirty, showToast, t],
  );

  const declineAiProposal = useCallback(() => {
    if (aiProposal) aiProposals.resolve(aiProposal.key);
  }, [aiProposal]);

  const editorProposal = useMemo(
    () =>
      aiProposal
        ? {
            content: aiProposal.content,
            title: t("ai.chat.proposalTitle"),
            labels: diffLabels,
            style: DIFF_THEME_STYLE,
            onAccept: acceptAiProposal,
            onReject: declineAiProposal,
          }
        : null,
    [aiProposal, diffLabels, acceptAiProposal, declineAiProposal, t],
  );

  const handleEditorChange = useCallback(
    (value: string) => {
      if (value === saveQueue.getContent()) return;
      setContent(value);
      saveQueue.edit(value);
    },
    [saveQueue],
  );

  const performSave = useCallback(async (): Promise<boolean> => {
    const targetSongId = saveQueue.getSongId();
    if (!targetSongId) return false;
    if (songConflictRef.current?.server.id === targetSongId) return false;
    return saveQueue.save();
  }, [saveQueue]);

  const handleSave = useCallback(
    async (updatedContent: string) => {
      const targetSongId = saveQueue.getSongId();
      if (!targetSongId) return;
      if (songConflictRef.current?.server.id === targetSongId) return;
      if (updatedContent !== saveQueue.getContent()) {
        setContent(updatedContent);
        saveQueue.edit(updatedContent);
      }
      await saveQueue.save();
    },
    [saveQueue],
  );

  const flushIfDirty = useCallback(() => {
    if (!saveQueue.isDirty()) return;
    const targetSongId = saveQueue.getSongId();
    if (!targetSongId) return;
    if (songConflictRef.current?.server.id === targetSongId) return;
    void saveQueue.save();
  }, [saveQueue]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const pending = previousPendingSaveRef.current;
    if (!pending) return;
    previousPendingSaveRef.current = null;

    void (async () => {
      await saveQueue.waitForSong(pending.songId);
      if (songConflictRef.current?.server.id === pending.songId) return;
      try {
        const updated = await updateSongRef.current({
          id: pending.songId,
          data: {
            content: pending.content,
            ...songRowMetadataFromContent(pending.content),
          },
        });
        if (updated?.updatedAt) {
          trackRef.current("song_saved", { layout_mode: layoutModeRef.current });
        }
      } catch {}
    })();
  }, [song?.id, saveQueue]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flushIfDirty();
    };
    const handlePageHide = () => flushIfDirty();
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      flushIfDirty();
    };
  }, [flushIfDirty]);

  const resolveSongConflict = useCallback(
    async (choice: "mine" | "theirs", merged?: string) => {
      if (!songConflict || resolvingConflict) return;
      setResolvingConflict(true);
      setConflictError(null);
      try {
        if (choice === "theirs") {
          const db = await getDatabase();
          if (songConflict.server._deleted) {
            await db.songs._purgeIds([songConflict.server.id]);
          } else {
            await db.songs._mergeBatchFromServer([songConflict.server], { force: true });
          }
          setContent(songConflict.server.content);
          saveQueue.bindSong(
            songConflict.server.id,
            songConflict.server.content,
            songConflict.server.updatedAt,
          );
        } else {
          const source = merged ?? songConflict.local.content;
          const meta = songRowMetadataFromContent(source);
          const data: Partial<Song> = {
            content: source,
            ...meta,
            title: meta.title || songConflict.local.title,
            artist: meta.artist || songConflict.local.artist,
          };
          const updated = await updateSong({ id: songConflict.server.id, data });
          setContent(source);
          saveQueue.bindSong(songConflict.server.id, source, updated?.updatedAt);
        }
        clearSongConflict(songConflict.server.id);
      } catch {
        setConflictError(t("songEditor.conflictSaveError"));
      } finally {
        setResolvingConflict(false);
      }
    },
    [songConflict, resolvingConflict, saveQueue, updateSong, t],
  );

  useEffect(() => {
    if (saveState !== "dirty" && saveState !== "failed") return;
    if (songConflict?.server.id === song?.id) return;

    const timer = setTimeout(() => {
      void performSave();
    }, 15000);

    return () => clearTimeout(timer);
  }, [saveState, content, performSave, songConflict, song?.id]);

  const saveStatusLabel =
    saveState === "saved"
      ? t("songEditor.saved")
      : saveState === "saving"
        ? t("songEditor.saving")
        : saveState === "failed"
          ? t("songEditor.saveFailedStatus")
          : t("songEditor.unsaved");

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <Spinner size="lg" label={t("songEditor.loading")} />
      </div>
    );
  }

  if (isError || !song) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t("songEditor.notFoundTitle")}
        </h2>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          {error ? (error as Error).message : t("songEditor.notFoundDesc")}
        </p>
        <Button
          variant="primary"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => {
            if (window.history.length > 2) {
              navigate(-1);
            } else {
              navigate(`${slugPrefix}/folders`);
            }
          }}
        >
          {t("common.back")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-m3-sidebar/10">
      <div className="min-h-14 bg-m3-sidebar border-b border-m3-border flex items-center justify-between px-3 sm:px-4 shrink-0 gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-[11px] font-bold text-m3-text flex min-w-0 items-center gap-1.5">
                <File className="w-3.5 h-3.5 shrink-0 text-m3-primary" />
                <span className="truncate">{song.title || t("songEditor.untitled")}</span>
              </span>
              <span
                role="status"
                aria-live="polite"
                title={saveStatusLabel}
                className="flex items-center gap-1.5 text-[11px] font-medium text-m3-secondary"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    saveState === "saved"
                      ? "bg-emerald-500"
                      : saveState === "saving"
                        ? "bg-sky-500 animate-pulse"
                        : saveState === "failed"
                          ? "bg-red-500"
                          : "bg-amber-500 animate-pulse"
                  }`}
                />
                <span className="hidden sm:inline">{saveStatusLabel}</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowScoreDrawer(true)}
            aria-label={t("songEditor.scoreOpen", { score: songScore.score })}
            aria-haspopup="dialog"
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-m3-border bg-m3-card px-2.5 text-xs font-semibold text-m3-text hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
          >
            <span className="tabular-nums text-m3-primary">{songScore.score}%</span>
            <span className="hidden sm:inline">{t("songEditor.scoreLabel")}</span>
          </button>
        </div>

        <Can permission="song.update">
          <div className="flex bg-m3-card/50 border border-m3-border rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setUserLayoutMode("editor")}
              aria-label={t("songEditor.editorOnly")}
              aria-pressed={layoutMode === "editor"}
              className={`inline-flex items-center justify-center rounded-md transition-all min-h-8 min-w-8 ${layoutMode === "editor" ? "bg-m3-primary/10 text-m3-primary shadow-sm" : "text-m3-secondary hover:bg-m3-hover"}`}
              title={t("songEditor.editorOnly")}
            >
              <EditIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setUserLayoutMode("split")}
              aria-label={t("songEditor.split")}
              aria-pressed={layoutMode === "split"}
              className={`hidden  items-center justify-center rounded-md transition-all md:inline-flex min-h-8 min-w-8 ${layoutMode === "split" ? "bg-m3-primary/10 text-m3-primary shadow-sm" : "text-m3-secondary hover:bg-m3-hover"}`}
              title={t("songEditor.split")}
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setUserLayoutMode("preview")}
              aria-label={t("songEditor.previewOnly")}
              aria-pressed={layoutMode === "preview"}
              className={`inline-flex items-center justify-center rounded-md transition-all min-h-8 min-w-8 ${layoutMode === "preview" ? "bg-m3-primary/10 text-m3-primary shadow-sm" : "text-m3-secondary hover:bg-m3-hover"}`}
              title={t("songEditor.previewOnly")}
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="hidden p-2 text-m3-secondary hover:text-m3-primary hover:bg-m3-primary/10 rounded-lg transition-all sm:inline-flex"
              title={t("songEditor.chordproHelp")}
              aria-label={t("songEditor.chordproHelp")}
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />

            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="w-4 h-4 text-sky-500" />}
              onClick={() => {
                if (song) {
                  printSong(
                    { ...song, content },
                    {
                      showChords: settings.showChords,
                      fontSize: settings.fontSize,
                    },
                  );
                }
              }}
              title={t("print.buttons.printSong")}
              aria-label={t("print.buttons.printSong")}
              className="h-10 rounded-xl px-2 text-xs font-bold sm:h-8 sm:px-3"
            >
              <span className="hidden sm:inline">{t("common.print")}</span>
            </Button>

            <Button
              data-tour="song-save"
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              isLoading={isUpdating || saveState === "saving"}
              disabled={songConflict?.server.id === song.id}
              onClick={() => void handleSave(content)}
              aria-label={t("common.save")}
              className="ml-1 h-10 min-w-10 rounded-xl px-2 text-xs font-bold sm:ml-2 sm:h-8 sm:min-w-0 sm:px-3"
            >
              <span className="hidden sm:inline">{t("common.save")}</span>
            </Button>
          </div>
        </Can>
      </div>
      {saveState === "failed" && (
        <div
          role="alert"
          className="shrink-0 flex items-center justify-between gap-3 border-b border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300 sm:px-4"
        >
          <span>{t("songEditor.saveFailed")}</span>
          <button
            type="button"
            onClick={() => void performSave()}
            className="shrink-0 rounded-md border border-current px-2 py-1 font-semibold hover:bg-red-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
          >
            {t("songEditor.retrySave")}
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        <div
          data-tour="song-editor"
          className={[
            "flex flex-col overflow-hidden relative bg-m3-card min-w-0",
            "transition-all duration-300 ease-in-out",
            layoutMode === "preview" ? "max-md:hidden" : "",
            layoutMode === "editor" ? "h-full" : layoutMode === "split" ? "h-1/2" : "",
            "md:h-auto",
            layoutMode === "editor"
              ? "md:basis-full"
              : layoutMode === "split"
                ? "md:basis-1/2 md:border-r border-m3-border"
                : "md:basis-0",
            layoutMode === "preview" ? "md:opacity-0" : "md:opacity-100",
          ].join(" ")}
        >
          <div className="h-9 bg-m3-sidebar/30 border-b border-m3-border flex items-center justify-between px-3 shrink-0">
            <span className="text-[10px] font-semibold text-m3-secondary uppercase tracking-wider flex items-center gap-1.5">
              <EditIcon className="w-3 h-3" />
              {t("songEditor.code")}
            </span>
            <button
              type="button"
              onClick={() => setShowEditorSettings(!showEditorSettings)}
              aria-pressed={showEditorSettings}
              aria-label={t("songEditor.editorSettings")}
              className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded p-1 transition-colors md:min-h-0 md:min-w-0 ${showEditorSettings ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"}`}
              title={t("songEditor.editorSettings")}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          <EditorSettingsPanel
            isOpen={showEditorSettings}
            onClose={() => setShowEditorSettings(false)}
            settings={editorSettings}
            updateSetting={updateEditorSetting}
            resetSettings={resetEditorSettings}
          />

          <div className="flex-1 overflow-hidden relative">
            <Editor
              value={content}
              onChange={handleEditorChange}
              settings={editorSettings}
              readOnly={!canUpdateSong || songConflict?.server.id === song.id}
              onSave={handleSave}
              proposal={editorProposal}
              focusDirective={directiveFocus}
              mode="chordpro"
              language={language}
              fallback={
                <div className="h-full w-full flex items-center justify-center">
                  <Spinner size="md" label={t("songEditor.loadingEditor")} />
                </div>
              }
            />
          </div>
        </div>

        <div
          data-tour="song-preview"
          className={[
            "flex flex-col overflow-hidden relative bg-m3-card min-w-0",
            "transition-all duration-300 ease-in-out",
            layoutMode === "editor" ? "max-md:hidden" : "",
            layoutMode === "preview" ? "h-full" : layoutMode === "split" ? "h-1/2" : "",
            "md:h-auto",
            layoutMode === "preview"
              ? "md:basis-full"
              : layoutMode === "split"
                ? "md:basis-1/2"
                : "md:basis-0",
            layoutMode === "editor" ? "md:opacity-0" : "md:opacity-100",
          ].join(" ")}
        >
          <div className="h-9 bg-m3-sidebar/30 border-b border-m3-border flex items-center justify-between px-3 shrink-0">
            <span className="text-[10px] font-semibold text-m3-secondary uppercase tracking-wider flex items-center gap-1.5">
              <LayoutTemplate className="w-3 h-3" />
              {t("songEditor.preview")}
            </span>
            <div className="flex items-center gap-2">
              {parsedSong.variants && parsedSong.variants.length > 0 && (
                <SpringDropdown
                  mode="single"
                  options={variantOptions}
                  selected={selectedVariant ?? ""}
                  onChange={(variant) => setSelectedVariant(variant || null)}
                  ariaLabel={t("songEditor.variant")}
                  className="h-10 max-w-36 text-[10px] md:h-8 md:max-w-32"
                />
              )}
              <button
                type="button"
                onClick={() => setShowPreviewSettings(!showPreviewSettings)}
                aria-pressed={showPreviewSettings}
                aria-label={t("songEditor.readingSettings")}
                className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded p-1 transition-colors md:min-h-0 md:min-w-0 ${showPreviewSettings ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"}`}
                title={t("songEditor.readingSettings")}
              >
                <Settings2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {
            <ChordProPreviewSettings
              isOpen={showPreviewSettings}
              settings={settings}
              updateSetting={updateSetting}
              resetSettings={resetSettings}
              supportsCapo={supportsCapo}
            />
          }
          <div
            role="presentation"
            className="hosanna-sheet flex-1 overflow-auto bg-m3-card relative"
            onClick={() => showPreviewSettings && setShowPreviewSettings(false)}
          >
            <ChordProRenderer
              song={transformedSong}
              fontSize={fontSize}
              showDiagrams={showDiagrams}
              capoLabel={capoLabel}
            />
          </div>
        </div>
      </div>
      <div
        inert={!showScoreDrawer}
        className={`fixed inset-0 z-90 flex justify-end transition-all duration-300 ease-in-out motion-reduce:transition-none ${showScoreDrawer ? "" : "pointer-events-none"}`}
      >
        <button
          type="button"
          className={`absolute inset-0 bg-black/30 transition-opacity duration-300 ease-in-out motion-reduce:transition-none ${showScoreDrawer ? "opacity-100" : "opacity-0"}`}
          aria-label={t("songEditor.scoreClose")}
          onClick={() => setShowScoreDrawer(false)}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-hidden={!showScoreDrawer}
          aria-labelledby="song-score-title"
          className={`relative flex h-full w-full max-w-md flex-col border-l border-m3-border bg-m3-card shadow-lg transition-all duration-300 ease-in-out motion-reduce:transition-none ${showScoreDrawer ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"}`}
        >
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-m3-border px-5 py-4">
              <div>
                <h2 id="song-score-title" className="text-title">
                  {t("songEditor.scoreTitle")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowScoreDrawer(false)}
                aria-label={t("songEditor.scoreClose")}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-m3-secondary hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <div className="flex items-end gap-2">
                <span className="text-4xl font-semibold tabular-nums text-m3-primary">
                  {songScore.score}
                </span>
                <span className="pb-1 text-muted">/ 100</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-m3-sidebar">
                <div
                  className="h-full rounded-full bg-m3-primary transition-[width] duration-300"
                  style={{ width: `${songScore.score}%` }}
                />
              </div>
              <p className="mt-3 text-body">{t("songEditor.scoreMethod")}</p>
              <p className="mt-2 text-caption">{t("songEditor.scoreOptionalNote")}</p>
              <h3 className="mt-6 border-b border-m3-border pb-2 text-label">
                {t("songEditor.scoreBreakdown")}
              </h3>
              <ul className="divide-y divide-m3-border">
                {(
                  [
                    ["title", "required"],
                    ["artist", "required"],
                    ["sections", "required"],
                    ["errors", "required"],
                    ["chords", "recommended"],
                    ["key", "recommended"],
                    ["tempo", "recommended"],
                    ["songNumber", "optional"],
                    ["ccli", "optional"],
                    ["youtube", "optional"],
                    ["duration", "optional"],
                  ] as const
                ).map(([criterion, importance]) => {
                  const missing = missingCriteria.has(criterion);
                  const fixer = getAutoFixForCriterion(criterion);
                  const fixable = fixer?.canFix({ ...song, content }) === true;
                  return (
                    <li key={criterion} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-medium">
                            {t(`songEditor.scoreCategories.${criterion}`)}
                          </span>
                          <span className="text-caption">
                            {t(`songEditor.scoreImportance.${importance}`)}
                          </span>
                          <span className="text-caption tabular-nums">
                            {missing
                              ? `−${SCORE_CRITERION_POINTS[criterion]}`
                              : `+${SCORE_CRITERION_POINTS[criterion]}`}{" "}
                            pts
                          </span>
                        </div>
                        <p className={`mt-0.5 text-caption ${missing ? "text-m3-warning" : ""}`}>
                          {missing ? t("songEditor.scoreMissing") : t("songEditor.scorePresent")}
                        </p>
                      </div>
                      {(missing || fixable) && (
                        <div className="flex shrink-0 items-center gap-1">
                          {fixable && fixer && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={async () => {
                                const patch = await fixer.apply({ ...song, content });
                                if (patch?.content) {
                                  setContent(patch.content);
                                  await handleSave(patch.content);
                                }
                              }}
                            >
                              {t("songEditor.scoreFix")}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setShowScoreDrawer(false);
                              setUserLayoutMode("editor");
                              const directive = METADATA_DIRECTIVE_BY_CRITERION[criterion];
                              if (directive) requestDirectiveFocus(directive);
                            }}
                          >
                            {t("songEditor.scoreEdit")}
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>
      </div>
      <Modal
        isOpen={songConflict?.server.id === song.id}
        onClose={() => {}}
        title={t("songEditor.conflictTitle")}
        maxWidth="2xl"
        footer={
          <div className="flex w-full flex-wrap justify-between gap-2">
            <Button
              variant="secondary"
              disabled={resolvingConflict}
              onClick={() => void resolveSongConflict("theirs")}
            >
              {t("songEditor.keepTheirs")}
            </Button>
            <Button
              variant="primary"
              disabled={resolvingConflict}
              onClick={() => void resolveSongConflict("mine")}
            >
              {t("songEditor.keepMine")}
            </Button>
          </div>
        }
      >
        {songConflict && (
          <div className="space-y-3">
            <p className="text-sm text-m3-secondary">{t("songEditor.conflictDescription")}</p>
            {conflictError && (
              <p role="alert" className="text-sm text-m3-danger">
                {conflictError}
              </p>
            )}
            <div className="max-h-[55vh] overflow-auto">
              <ChordProDiffEditor
                original={songConflict.server.content}
                modified={songConflict.local.content}
                title={t("songEditor.conflictDiffTitle")}
                labels={{
                  ...diffLabels,
                  original: t("songEditor.keepTheirs"),
                  modified: t("songEditor.keepMine"),
                }}
                defaultView="split"
                onReject={() => {}}
                onAccept={(merged) => void resolveSongConflict("mine", merged)}
              />
            </div>
            <p className="text-xs text-m3-secondary">{t("songEditor.conflictManualHint")}</p>
          </div>
        )}
      </Modal>
    </div>
  );
};
