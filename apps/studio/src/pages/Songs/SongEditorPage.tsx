/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ChordProPreviewSettings } from "@/src/components/ChordProSettings";
import { EditorSettingsPanel } from "@/src/components/EditorSettingsPanel";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { activateOnKey } from "@/src/lib/a11y";
import { useEditorSettings } from "@/src/hooks/useEditorSettings";
import { usePreviewSettings } from "@/src/hooks/usePreviewSettings";
import { useI18n } from "@/src/lib/i18n";
import { emitOnboardingEvent } from "@/src/lib/tour";
import {
  Button,
  Can,
  Spinner,
  SpringDropdown,
  useCan,
  type SpringDropdownOption,
} from "@hosanna/ui";

import { Song } from "@hosanna/workspace-data/types";
import {
  ChordProRenderer,
  instrumentRegistry,
  parseChordPro,
  resolveVariantDefaults,
  resolveChords,
} from "@hosanna/chordpro";
import { Editor } from "@hosanna/chordpro/editor";
import {
  DIFF_THEME_STYLE,
  aiContextBridge,
  aiProposals,
  useDiffLabels,
  useSongProposal,
} from "@hosanna/logos-ai";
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
} from "lucide-react";
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { HelpModal } from "../../components/modals/HelpModal";
import { useAuth } from "../../contexts/AuthContext";
import { usePrint } from "@hosanna/print";
import { useSync } from "../../contexts/SyncContext";
import { useSong, useSongs } from "@hosanna/workspace-data/react";
import { track } from "../../lib/posthog";

type LayoutMode = "editor" | "split" | "preview";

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

  const [content, setContent] = useState("");
  // Pending AI edit for this song (lives in a global store, so it is here
  // even if the AI proposed it while the user was somewhere else).
  const aiProposal = useSongProposal(canUpdateSong ? id : null);
  const diffLabels = useDiffLabels();

  const deferredContent = useDeferredValue(content);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>(canUpdateSong ? "split" : "preview");

  const [prevCanUpdate, setPrevCanUpdate] = useState(canUpdateSong);
  if (canUpdateSong !== prevCanUpdate) {
    setPrevCanUpdate(canUpdateSong);
    setLayoutMode(canUpdateSong ? "split" : "preview");
  }

  const [showEditorSettings, setShowEditorSettings] = useState(false);
  const [showPreviewSettings, setShowPreviewSettings] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const {
    settings: editorSettings,
    updateSetting: updateEditorSetting,
    resetSettings: resetEditorSettings,
  } = useEditorSettings();

  const parsedSong = useMemo(() => parseChordPro(deferredContent), [deferredContent]);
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

  const isSavingRef = useRef(false);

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

  const currentSongIdRef = useRef<string | null>(null);
  const appliedUpdatedAtRef = useRef<string | null>(null);

  useEffect(() => {
    if (!song) return;

    if (song.id !== currentSongIdRef.current) {
      currentSongIdRef.current = song.id;
      appliedUpdatedAtRef.current = song.updatedAt;
      setContent(song.content);
      setHasUnsavedChanges(false);
      return;
    }

    // Same song: never overwrite active unsaved user changes!
    if (hasUnsavedChanges) return;

    if (song.updatedAt && song.updatedAt !== appliedUpdatedAtRef.current) {
      appliedUpdatedAtRef.current = song.updatedAt;
      setContent(song.content);
    }
  }, [song, hasUnsavedChanges]);

  const [prevSongIdForVariant, setPrevSongIdForVariant] = useState(song?.id);
  const [prevDeferredContent, setPrevDeferredContent] = useState(deferredContent);
  if (song?.id !== prevSongIdForVariant || deferredContent !== prevDeferredContent) {
    setPrevSongIdForVariant(song?.id);
    setPrevDeferredContent(deferredContent);
    setSelectedVariant(null);
  }

  const [prevAiProposal, setPrevAiProposal] = useState(aiProposal);
  if (aiProposal !== prevAiProposal) {
    setPrevAiProposal(aiProposal);
    if (aiProposal) {
      setLayoutMode((mode) => (mode === "preview" ? "split" : mode));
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
      setHasUnsavedChanges(true);
      aiProposals.resolve(aiProposal.key, "accepted");
      showToast(t("ai.chat.appliedToEditor"), "success");
    },
    [aiProposal, showToast, t],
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

  const handleEditorChange = useCallback((value: string) => {
    setContent(value);
    setHasUnsavedChanges(true);
  }, []);

  const handleSave = useCallback(
    async (updatedContent: string) => {
      if (isSavingRef.current) return;
      isSavingRef.current = true;

      try {
        if (!song) return;

        const parsed = parseChordPro(updatedContent);
        const meta = parsed.metadata;

        const updates: Partial<Song> = {
          content: updatedContent,
        };

        if (meta.title) updates.title = meta.title;
        if (meta.artist) updates.artist = meta.artist;

        updates.song_number =
          meta.songNumber && Number(meta.songNumber) ? Number(meta.songNumber) : null;

        updates.tags = meta.tags;

        const updated = await updateSong({ id: song.id, data: updates });
        if (updated?.updatedAt) {
          appliedUpdatedAtRef.current = updated.updatedAt;
        }
        track("song_saved", { layout_mode: layoutMode });
        setHasUnsavedChanges(false);
        emitOnboardingEvent("song-saved");
      } catch {
      } finally {
        isSavingRef.current = false;
      }
    },
    [song, updateSong, layoutMode],
  );

  useEffect(() => {
    if (!hasUnsavedChanges || isUpdating || isSavingRef.current) return;

    const timer = setTimeout(() => {
      handleSave(content);
    }, 15000);

    return () => clearTimeout(timer);
  }, [hasUnsavedChanges, content, handleSave, isUpdating]);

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
      <div className="h-14 bg-m3-sidebar border-b border-m3-border flex items-center justify-between px-4 shrink-0 gap-4">
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-m3-text flex items-center gap-1.5">
                <File className="w-3.5 h-3.5 text-m3-primary" />
                {song.title || t("songEditor.untitled")}
              </span>
              {hasUnsavedChanges && (
                <span
                  className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"
                  title={t("songEditor.unsaved")}
                />
              )}
            </div>
          </div>
        </div>

        <Can permission="song.update">
          <div className="hidden md:flex bg-m3-card/50 border border-m3-border rounded-lg p-0.5">
            <button
              onClick={() => setLayoutMode("editor")}
              className={`p-1.5 rounded-md transition-all ${layoutMode === "editor" ? "bg-m3-primary/10 text-m3-primary shadow-sm" : "text-m3-secondary hover:bg-m3-hover"}`}
              title={t("songEditor.editorOnly")}
            >
              <EditIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode("split")}
              className={`p-1.5 rounded-md transition-all ${layoutMode === "split" ? "bg-m3-primary/10 text-m3-primary shadow-sm" : "text-m3-secondary hover:bg-m3-hover"}`}
              title={t("songEditor.split")}
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode("preview")}
              className={`p-1.5 rounded-md transition-all ${layoutMode === "preview" ? "bg-m3-primary/10 text-m3-primary shadow-sm" : "text-m3-secondary hover:bg-m3-hover"}`}
              title={t("songEditor.previewOnly")}
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowHelp(true)}
              className="p-2 text-m3-secondary hover:text-m3-primary hover:bg-m3-primary/10 rounded-lg transition-all"
              title={t("songEditor.chordproHelp")}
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
              className="rounded-xl font-bold text-xs h-8"
            >
              <span className="hidden sm:inline">{t("common.print")}</span>
            </Button>

            <Button
              data-tour="song-save"
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              isLoading={isUpdating}
              onClick={() => handleSave(content)}
              className="rounded-xl font-bold text-xs h-8 ml-2"
            >
              {t("common.save")}
            </Button>
          </div>
        </Can>
      </div>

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
              onClick={() => setShowEditorSettings(!showEditorSettings)}
              className={`p-1 rounded transition-colors ${showEditorSettings ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"}`}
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
              readOnly={!canUpdateSong}
              onSave={handleSave}
              proposal={editorProposal}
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
                  className="h-8 max-w-32 text-[10px]"
                />
              )}
              <button
                onClick={() => setShowPreviewSettings(!showPreviewSettings)}
                className={`p-1 rounded transition-colors ${showPreviewSettings ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"}`}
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
    </div>
  );
};
