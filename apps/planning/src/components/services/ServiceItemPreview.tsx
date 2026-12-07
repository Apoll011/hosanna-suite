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
import { ChordProPreviewSettings, usePreviewSettings } from "@hosanna/print";
import { Spinner } from "@hosanna/ui";
import type { ServiceElement } from "@hosanna/workspace-data/types";
import { useSong } from "@hosanna/workspace-data/react";
import { LayoutTemplate, Settings2 } from "lucide-react";
import React, { useDeferredValue, useMemo, useState } from "react";

export const ServiceItemPreview: React.FC<{ element: ServiceElement; chrome?: boolean }> = ({
  element,
  chrome = true,
}) => {
  const { t } = useI18n();
  const { data: song, isLoading } = useSong(element.songId ?? null);
  const [showSettings, setShowSettings] = useState(false);
  const deferredContent = useDeferredValue(song?.content || "");

  const parsed = useMemo(
    () => parseChordPro(deferredContent || song?.content || ""),
    [deferredContent, song?.content],
  );

  const directiveDefaults = useMemo(
    () => ({
      transposeVal: parseKeyShiftValue(parsed.metadata.keyShift),
      capoVal: parseCapoValue(parsed.metadata.capo),
    }),
    [parsed.metadata.keyShift, parsed.metadata.capo],
  );

  const { settings, updateSetting, resetSettings } = usePreviewSettings(
    element.songId,
    directiveDefaults,
  );

  const supportsCapo = instrumentRegistry.get(settings.instrument)?.supportsCapo ?? false;

  const { capoLabel } = useMemo(
    () =>
      resolveChords({
        chords: [],
        key: parsed.metadata.key,
        keyShift: settings.transposeVal,
        capo: settings.capoVal,
        instrument: settings.instrument,
      }),
    [parsed.metadata.key, settings.transposeVal, settings.capoVal, settings.instrument],
  );

  const transformedSong = useMemo(() => {
    const delta = settings.transposeVal - (supportsCapo ? settings.capoVal : 0);
    let transformed = parsed.transpose(delta).instrument(settings.instrument);
    if (!settings.showChords) transformed = transformed.removeChords(true);
    return transformed;
  }, [
    parsed,
    settings.instrument,
    settings.showChords,
    settings.transposeVal,
    settings.capoVal,
    supportsCapo,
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
          <ChordProPreviewSettings
            isOpen={showSettings}
            settings={settings}
            updateSetting={updateSetting}
            resetSettings={resetSettings}
            supportsCapo={supportsCapo}
          />
        </>
      )}
      {!chrome && (
        <>
          <button
            type="button"
            aria-pressed={showSettings}
            aria-label={t("serviceDetailPage.readingSettings")}
            title={t("serviceDetailPage.readingSettings")}
            onClick={() => setShowSettings((current) => !current)}
            className={`absolute right-3 top-3 z-30 inline-flex h-10 w-10 items-center justify-center rounded-md border border-m3-border bg-m3-card/95 shadow-sm transition-colors ${
              showSettings
                ? "text-m3-primary"
                : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
            }`}
          >
            <Settings2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <ChordProPreviewSettings
            isOpen={showSettings}
            settings={settings}
            updateSetting={updateSetting}
            resetSettings={resetSettings}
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
