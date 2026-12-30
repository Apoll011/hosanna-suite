/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import {
  ChordProRenderer,
  instrumentRegistry,
  parseCapoValue,
  parseChordPro,
  parseKeyShiftValue,
  resolveChords,
} from "@hosanna/chordpro";
import { ChordProPreviewSettings, usePreviewSettings, type PreviewSettings } from "@hosanna/print";
import { SpringDropdown, type SpringDropdownOption, Spinner } from "@hosanna/ui";
import type { ServiceElement } from "@hosanna/workspace-data/types";
import { useSong } from "@hosanna/workspace-data/react";
import { LayoutTemplate, Settings2 } from "lucide-react";
import React, { useCallback, useDeferredValue, useMemo, useState } from "react";

export const ServiceItemPreview: React.FC<{
  element: ServiceElement;
  chrome?: boolean;
  leaderMode?: boolean;
  onVersionChange?: (variantId: string) => void;
  selectedVariantId?: string;
}> = ({ element, chrome = true, leaderMode = false, onVersionChange, selectedVariantId }) => {
  const { t } = useI18n();
  const { data: song, isLoading } = useSong(element.songId ?? null);
  const [showSettings, setShowSettings] = useState(false);
  const defaultVersionId = selectedVariantId ?? element.variantId ?? "default";
  const [versionChoice, setVersionChoice] = useState(() => ({
    key: defaultVersionId,
    id: defaultVersionId,
  }));
  const selectedVersionId =
    versionChoice.key === defaultVersionId ? versionChoice.id : defaultVersionId;
  const setSelectedVersionId = (id: string) => setVersionChoice({ key: defaultVersionId, id });
  const deferredContent = useDeferredValue(song?.content || "");

  const parsed = useMemo(
    () => parseChordPro(deferredContent || song?.content || ""),
    [deferredContent, song?.content],
  );
  const versionOptions = useMemo<SpringDropdownOption<string>[]>(
    () => [
      { id: "default", label: t("serviceDetail.leaderDefaultVersion") },
      ...(parsed.variants ?? []).map((variant) => ({ id: variant.id, label: variant.name })),
    ],
    [parsed.variants, t],
  );
  const effectiveVersionId = versionOptions.some((option) => option.id === selectedVersionId)
    ? selectedVersionId
    : "default";
  const selectedSong = useMemo(
    () =>
      effectiveVersionId === "default"
        ? parsed.selectVariant(null)
        : parsed.selectVariant(effectiveVersionId),
    [effectiveVersionId, parsed],
  );

  const directiveDefaults = useMemo(
    () => ({
      transposeVal: parseKeyShiftValue(selectedSong.metadata.keyShift),
      capoVal: parseCapoValue(selectedSong.metadata.capo),
    }),
    [selectedSong.metadata.keyShift, selectedSong.metadata.capo],
  );

  const { settings, updateSetting, resetSettings } = usePreviewSettings(
    element.songId,
    directiveDefaults,
    effectiveVersionId,
  );
  const [leaderShowChords, setLeaderShowChords] = useState(false);
  const showChords = leaderMode ? leaderShowChords : settings.showChords;
  const effectiveSettings = useMemo(
    () => (leaderMode ? { ...settings, showChords } : settings),
    [leaderMode, settings, showChords],
  );
  const handleUpdateSetting = useCallback(
    <K extends keyof PreviewSettings>(key: K, value: PreviewSettings[K]) => {
      if (leaderMode && key === "showChords") {
        setLeaderShowChords(Boolean(value));
        return;
      }
      updateSetting(key, value);
    },
    [leaderMode, updateSetting],
  );
  const handleResetSettings = useCallback(() => {
    resetSettings();
    if (leaderMode) setLeaderShowChords(false);
  }, [leaderMode, resetSettings]);

  const supportsCapo = instrumentRegistry.get(settings.instrument)?.supportsCapo ?? false;

  const { capoLabel } = useMemo(
    () =>
      resolveChords({
        chords: [],
        key: selectedSong.metadata.key,
        keyShift: settings.transposeVal,
        capo: settings.capoVal,
        instrument: settings.instrument,
      }),
    [selectedSong.metadata.key, settings.transposeVal, settings.capoVal, settings.instrument],
  );

  const transformedSong = useMemo(() => {
    const delta = settings.transposeVal - (supportsCapo ? settings.capoVal : 0);
    let transformed = selectedSong.transpose(delta).instrument(settings.instrument);
    if (!showChords) transformed = transformed.removeChords(true);
    return transformed;
  }, [
    selectedSong,
    settings.instrument,
    settings.transposeVal,
    settings.capoVal,
    supportsCapo,
    showChords,
  ]);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (!song) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center text-sm font-medium text-m3-danger">
        {t("serviceDetailPage.songNotFound")}
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {chrome && (
        <>
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-m3-border bg-m3-sidebar/50 px-3">
            <span className="text-label flex items-center gap-1.5">
              <LayoutTemplate className="h-3 w-3" aria-hidden="true" />
              {t("serviceDetailPage.previewTitle")}
            </span>
            <div className="flex items-center gap-2">
              {leaderMode && versionOptions.length > 1 && element.songId && (
                <SpringDropdown
                  mode="single"
                  options={versionOptions}
                  selected={effectiveVersionId}
                  ariaLabel={t("serviceDetail.leaderVersion")}
                  startAdornment={<span>{t("serviceDetail.leaderVersion")}</span>}
                  className="h-9 max-w-48 bg-m3-card text-xs"
                  summaryClassName="max-w-28"
                  onChange={(variantId) => {
                    setSelectedVersionId(variantId);
                    onVersionChange?.(variantId);
                  }}
                />
              )}
              <button
                type="button"
                aria-pressed={showSettings}
                aria-label={t("serviceDetailPage.readingSettings")}
                onClick={() => setShowSettings((current) => !current)}
                className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                  showSettings
                    ? "bg-m3-primary/10 text-m3-primary"
                    : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <ChordProPreviewSettings
            isOpen={showSettings}
            settings={effectiveSettings}
            updateSetting={handleUpdateSetting}
            resetSettings={handleResetSettings}
            supportsCapo={supportsCapo}
          />
        </>
      )}
      {!chrome && (
        <>
          <div className="absolute right-3 top-3 z-30 flex items-center gap-2">
            {leaderMode && versionOptions.length > 1 && element.songId && (
              <SpringDropdown
                mode="single"
                options={versionOptions}
                selected={effectiveVersionId}
                ariaLabel={t("serviceDetail.leaderVersion")}
                startAdornment={<span>{t("serviceDetail.leaderVersion")}</span>}
                className="h-10 max-w-48 bg-m3-card/95 text-sm shadow-sm"
                summaryClassName="max-w-28"
                onChange={(variantId) => {
                  setSelectedVersionId(variantId);
                  onVersionChange?.(variantId);
                }}
              />
            )}
            <button
              type="button"
              aria-pressed={showSettings}
              aria-label={t("serviceDetailPage.readingSettings")}
              title={t("serviceDetailPage.readingSettings")}
              onClick={() => setShowSettings((current) => !current)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-md border border-m3-border bg-m3-card/95 shadow-sm transition-colors ${
                showSettings
                  ? "text-m3-primary"
                  : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
              }`}
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <ChordProPreviewSettings
            isOpen={showSettings}
            settings={effectiveSettings}
            updateSetting={handleUpdateSetting}
            resetSettings={handleResetSettings}
            supportsCapo={supportsCapo}
          />
        </>
      )}

      <div
        role="presentation"
        className="hosanna-sheet custom-scrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-m3-card p-2"
        onClick={() => showSettings && setShowSettings(false)}
      >
        <ChordProRenderer
          song={transformedSong}
          fontSize={settings.fontSize}
          showDiagrams={settings.showDiagrams}
          capoLabel={capoLabel}
        />
      </div>
    </div>
  );
};
