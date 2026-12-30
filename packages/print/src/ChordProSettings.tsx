// SPDX-License-Identifier: AGPL-3.0-only
import { instrumentRegistry } from "@hosanna/chordpro";
import { SpringDropdown, usePresence, type SpringDropdownOption } from "@hosanna/ui";
import { Eye, EyeOff, Minus, Plus, RotateCcw } from "lucide-react";
import React, { useMemo } from "react";
import { usePrintRuntime } from "./runtime";
import { usePreviewSettings } from "./usePreviewSettings";

export const ChordProPreviewSettings: React.FC<{
  settings: ReturnType<typeof usePreviewSettings>["settings"];
  updateSetting: ReturnType<typeof usePreviewSettings>["updateSetting"];
  resetSettings: ReturnType<typeof usePreviewSettings>["resetSettings"];
  supportsCapo?: boolean;
  isOpen: boolean;
}> = ({ settings, updateSetting, resetSettings, supportsCapo, isOpen }) => {
  const { t } = usePrintRuntime();
  const { showChords, transposeVal, capoVal = 0, fontSize, instrument, showDiagrams } = settings;
  const instrumentOptions = useMemo<SpringDropdownOption<string>[]>(
    () =>
      instrumentRegistry.list().map((profile) => ({ id: profile.id, label: profile.displayName })),
    [],
  );
  const effectiveSupportsCapo =
    supportsCapo ?? instrumentRegistry.get(instrument)?.supportsCapo ?? false;
  const panelMounted = usePresence(isOpen);

  const handleTranspose = (delta: number) => {
    updateSetting("transposeVal", transposeVal + delta);
  };

  const handleCapo = (delta: number) => {
    updateSetting("capoVal", Math.max(0, Math.min(11, capoVal + delta)));
  };

  if (!panelMounted) return null;

  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={`absolute right-2 top-11 w-64 bg-m3-card border border-m3-border rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] z-40 p-4 space-y-4 [--hosanna-origin:top_right] ${isOpen ? "hosanna-surface-enter" : "hosanna-surface-exit"}`}
    >
      <div className="border-b border-m3-border/30 pb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-m3-text uppercase tracking-wider">
          {t("misc.chordproSettings.title")}
        </span>
        <button
          onClick={resetSettings}
          className="text-m3-secondary hover:text-m3-primary transition-colors cursor-pointer"
          title={t("misc.chordproSettings.resetTitle")}
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      <div className="space-y-2">
        <span className="text-[10px] font-bold text-m3-secondary uppercase">
          {t("misc.chordproSettings.display")}
        </span>
        <div className="flex bg-m3-sidebar p-0.5 rounded-lg border border-m3-border/30">
          <button
            onClick={() => updateSetting("showChords", false)}
            className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all flex items-center justify-center gap-1 cursor-pointer ${!showChords ? "bg-m3-primary text-m3-on-primary" : "text-m3-secondary hover:text-m3-text"}`}
          >
            <EyeOff className="w-3 h-3" /> {t("misc.chordproSettings.lyrics")}
          </button>
          <button
            onClick={() => updateSetting("showChords", true)}
            className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all flex items-center justify-center gap-1 cursor-pointer ${showChords ? "bg-m3-primary text-m3-on-primary" : "text-m3-secondary hover:text-m3-text"}`}
          >
            <Eye className="w-3 h-3" /> {t("misc.chordproSettings.chords")}
          </button>
        </div>
      </div>

      {showChords && (
        <>
          {effectiveSupportsCapo && (
            <div className="space-y-2 border-t border-m3-border/30 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-m3-secondary uppercase">
                  {t("misc.chordproSettings.capo")}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded font-mono">
                  {capoVal > 0 ? `${capoVal}ª` : t("misc.chordproSettings.off")}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-m3-sidebar p-0.5 rounded-lg border border-m3-border/30">
                <button
                  onClick={() => handleCapo(-1)}
                  disabled={capoVal <= 0}
                  className="py-1 flex justify-center items-center text-m3-text hover:bg-m3-hover disabled:opacity-30 rounded-md cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  onClick={() => updateSetting("capoVal", 0)}
                  className={`py-1 text-[10px] font-bold rounded-md cursor-pointer ${capoVal === 0 ? "bg-m3-primary text-m3-on-primary" : "text-m3-secondary hover:bg-m3-hover"}`}
                >
                  {t("misc.chordproSettings.off")}
                </button>
                <button
                  onClick={() => handleCapo(1)}
                  disabled={capoVal >= 11}
                  className="py-1 flex justify-center items-center text-m3-text hover:bg-m3-hover disabled:opacity-30 rounded-md cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-m3-border/30 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-m3-secondary uppercase">
                {t("misc.chordproSettings.transposition")}
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-m3-primary/10 text-m3-primary rounded font-mono">
                {transposeVal > 0 ? `+${transposeVal}` : transposeVal}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 bg-m3-sidebar p-0.5 rounded-lg border border-m3-border/30">
              <button
                onClick={() => handleTranspose(-1)}
                className="py-1 flex justify-center items-center text-m3-text hover:bg-m3-hover rounded-md cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                onClick={() => updateSetting("transposeVal", 0)}
                className={`py-1 text-[10px] font-bold rounded-md cursor-pointer ${transposeVal === 0 ? "bg-m3-primary text-m3-on-primary" : "text-m3-secondary hover:bg-m3-hover"}`}
              >
                {t("misc.chordproSettings.original")}
              </button>
              <button
                onClick={() => handleTranspose(1)}
                className="py-1 flex justify-center items-center text-m3-text hover:bg-m3-hover rounded-md cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="space-y-3 border-t border-m3-border/30 pt-3">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-m3-secondary uppercase">
                {t("misc.chordproSettings.diagrams")}
              </span>
              <div className="flex bg-m3-sidebar p-0.5 rounded-lg w-24 border border-m3-border/30">
                <button
                  onClick={() => updateSetting("showDiagrams", false)}
                  className={`flex-1 py-1 text-[9px] font-bold rounded-md cursor-pointer ${!showDiagrams ? "bg-m3-primary text-m3-on-primary" : "text-m3-secondary"}`}
                >
                  {t("misc.chordproSettings.off")}
                </button>
                <button
                  onClick={() => updateSetting("showDiagrams", true)}
                  className={`flex-1 py-1 text-[9px] font-bold rounded-md cursor-pointer ${showDiagrams ? "bg-m3-primary text-m3-on-primary" : "text-m3-secondary"}`}
                >
                  {t("misc.chordproSettings.on")}
                </button>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-m3-secondary uppercase">
                {t("misc.chordproSettings.instrument")}
              </span>
              <SpringDropdown
                mode="single"
                options={instrumentOptions}
                selected={instrument}
                onChange={(value) => updateSetting("instrument", value)}
                className="max-w-36 text-[10px]"
                ariaLabel={t("misc.chordproSettings.instrument")}
              />
            </div>
          </div>
        </>
      )}

      <div className="flex items-center justify-between border-t border-m3-border/30 pt-3">
        <span className="text-[10px] font-bold text-m3-secondary uppercase">
          {t("misc.chordproSettings.size")}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateSetting("fontSize", Math.max(10, fontSize - 1))}
            className="min-h-10 min-w-10 rounded-[var(--radius-md)] bg-m3-sidebar hover:bg-m3-hover flex justify-center items-center border border-m3-border/40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5 text-m3-secondary" />
          </button>
          <span className="text-xs font-mono font-semibold min-w-6 text-center text-m3-text tabular-nums">
            {fontSize}
          </span>
          <button
            type="button"
            onClick={() => updateSetting("fontSize", Math.min(28, fontSize + 1))}
            className="min-h-10 min-w-10 rounded-[var(--radius-md)] bg-m3-sidebar hover:bg-m3-hover flex justify-center items-center border border-m3-border/40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-m3-secondary" />
          </button>
        </div>
      </div>
    </div>
  );
};
