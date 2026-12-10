/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button, SpringDropdown, Surface, useCan } from "@hosanna/ui";
import { SongScoreVisualizer } from "@/src/components/explorer/SongScoreVisualizer";
import { EDITOR_THEMES } from "@/src/hooks/useEditorSettings";
import type { ExplorerOpenBehavior, SongScoreLayout } from "@/src/hooks/usePersonalSettings";
import { useStudioSettings } from "@/src/hooks/usePersonalSettings";
import { useI18n, type TranslationKey } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import {
  DEFAULT_STUDIO_SETTINGS,
  LIBRARY_PAGE_SIZES,
  isEditorLayout,
  isEditorTheme,
  isLibraryPageSize,
  isSortBy,
  isSortOrder,
  type EditorLayout,
} from "@/src/lib/studioSettings";

import {
  BarChart2,
  BookOpen,
  Check,
  CheckSquare,
  Cloud,
  FolderTree,
  Layout,
  Library,
  MousePointerClick,
  Music2,
  RotateCcw,
  Sliders,
  Star,
} from "lucide-react";
import React, { useMemo } from "react";

export interface AppearanceTabProps {
  active: boolean;
  showToast?: (text: string, variant: "success" | "error" | "info" | "warning") => void;
}

export const AppearanceTab: React.FC<AppearanceTabProps> = ({ active, showToast }) => {
  const { settings, updateSetting, updateSettings } = useStudioSettings();
  const { t } = useI18n();
  const { granted: canViewLibraryHealth } = useCan("library.health");

  const sortOptions = useMemo(
    () =>
      (
        [
          { id: "relevance", key: "settings.libraryDefaults.sortOptions.relevance" },
          { id: "title", key: "settings.libraryDefaults.sortOptions.title" },
          { id: "artist", key: "settings.libraryDefaults.sortOptions.artist" },
          { id: "updatedAt", key: "settings.libraryDefaults.sortOptions.updatedAt" },
          { id: "number", key: "settings.libraryDefaults.sortOptions.number" },
        ] as const
      ).map((option) => ({ id: option.id, label: t(option.key) })),
    [t],
  );

  const sortOrderOptions = useMemo(
    () => [
      { id: "asc", label: t("settings.libraryDefaults.ascending") },
      { id: "desc", label: t("settings.libraryDefaults.descending") },
    ],
    [t],
  );

  const pageSizeOptions = useMemo(
    () =>
      LIBRARY_PAGE_SIZES.map((size) => ({
        id: String(size),
        label: size === 0 ? t("settings.libraryDefaults.allSongs") : String(size),
      })),
    [t],
  );

  const themeOptions = useMemo(
    () =>
      EDITOR_THEMES.map((theme) => {
        const key = `misc.editorSettings.themes.${theme.value}` as TranslationKey;
        const translated = t(key);
        return { id: theme.value, label: translated !== key ? translated : theme.label };
      }),
    [t],
  );

  const layoutOptions = useMemo(
    () =>
      [
        {
          id: "split" as EditorLayout,
          label: t("settings.editor.layoutOptions.split"),
          desc: t("settings.editor.layoutOptions.splitDesc"),
        },
        {
          id: "editor" as EditorLayout,
          label: t("settings.editor.layoutOptions.editor"),
          desc: t("settings.editor.layoutOptions.editorDesc"),
        },
        {
          id: "preview" as EditorLayout,
          label: t("settings.editor.layoutOptions.preview"),
          desc: t("settings.editor.layoutOptions.previewDesc"),
        },
      ] as const,
    [t],
  );

  if (!active) return null;

  const handleFolderTreeToggle = (checked: boolean) => {
    updateSetting("showFolderTree", checked);
    showToast?.(
      checked ? t("settings.toast.folderTreeVisible") : t("settings.toast.folderTreeHidden"),
      "success",
    );
  };

  const handleStudioSettingsChange = (checked: boolean) => {
    updateSetting("showChordsDefault", checked);
    showToast?.(
      checked ? t("settings.toast.chordsVisible") : t("settings.toast.chordsHidden"),
      "success",
    );
  };

  const handleOpenBehaviorChange = (mode: ExplorerOpenBehavior) => {
    if (settings.explorerOpenBehavior === mode) return;
    updateSetting("explorerOpenBehavior", mode);
    track("explorer_open_mode_changed", { mode });
    showToast?.(
      mode === "single"
        ? t("settings.toast.openBehaviorSingle")
        : t("settings.toast.openBehaviorDouble"),
      "success",
    );
  };

  const handleCheckboxVisibilityChange = (checked: boolean) => {
    updateSetting("showCheckboxInDoubleClickMode", checked);
    showToast?.(
      checked ? t("settings.toast.checkboxVisible") : t("settings.toast.checkboxHidden"),
      "success",
    );
  };

  const handleDefaultSortChange = (value: string) => {
    if (!isSortBy(value)) return;
    updateSetting("defaultSortBy", value);
  };

  const handleSortOrderChange = (value: string) => {
    if (!isSortOrder(value)) return;
    updateSetting("defaultSortOrder", value);
  };

  const handlePageSizeChange = (value: string) => {
    const size = Number(value);
    if (!isLibraryPageSize(size)) return;
    updateSetting("libraryPageSize", size);
  };

  const handleLayoutChange = (value: string) => {
    if (!isEditorLayout(value)) return;
    updateSetting("defaultEditorLayout", value);
  };

  const handleResetEditor = () => {
    updateSettings({
      defaultEditorLayout: DEFAULT_STUDIO_SETTINGS.defaultEditorLayout,
      editorTheme: DEFAULT_STUDIO_SETTINGS.editorTheme,
      editorFontSize: DEFAULT_STUDIO_SETTINGS.editorFontSize,
      editorWordWrap: DEFAULT_STUDIO_SETTINGS.editorWordWrap,
      editorLineNumbers: DEFAULT_STUDIO_SETTINGS.editorLineNumbers,
    });
    showToast?.(t("settings.toast.editorDefaultsReset"), "success");
  };

  return (
    <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="h-full">
          <div className="mb-6">
            <h3 className="text-title text-m3-text flex items-center gap-2">
              <Sliders className="w-5 h-5 text-m3-primary" />
              {t("settings.appearance.navigationTitle")}
            </h3>
            <p className="text-muted mt-1">{t("settings.appearance.navigationDesc")}</p>
          </div>

          <div className="space-y-5">
            <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
              <div className="flex items-center h-5 mt-0.5">
                <input
                  type="checkbox"
                  checked={settings.showFolderTree}
                  onChange={(e) => handleFolderTreeToggle(e.target.checked)}
                  className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-m3-text flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-m3-secondary" />
                  {t("settings.appearance.showFolderTree")}
                </span>
                <p className="text-caption mt-1">{t("settings.appearance.showFolderTreeDesc")}</p>
              </div>
            </label>

            <div>
              <div
                id="open-behavior-label"
                className="text-sm font-semibold text-m3-text flex items-center gap-2"
              >
                <MousePointerClick className="w-4 h-4 text-m3-secondary" />
                {t("settings.appearance.openBehaviorTitle")}
              </div>
              <p className="text-caption mt-1 mb-3">{t("settings.appearance.openBehaviorDesc")}</p>
              <div
                role="radiogroup"
                aria-labelledby="open-behavior-label"
                className="grid gap-3 sm:grid-cols-2"
              >
                {(
                  [
                    {
                      id: "single" as ExplorerOpenBehavior,
                      label: t("settings.appearance.openBehaviorOptions.single"),
                      desc: t("settings.appearance.openBehaviorOptions.singleDesc"),
                    },
                    {
                      id: "double" as ExplorerOpenBehavior,
                      label: t("settings.appearance.openBehaviorOptions.double"),
                      desc: t("settings.appearance.openBehaviorOptions.doubleDesc"),
                    },
                  ] as const
                ).map((opt) => {
                  const selected = settings.explorerOpenBehavior === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => handleOpenBehaviorChange(opt.id)}
                      onKeyDown={(e) => {
                        if (
                          e.key === "ArrowRight" ||
                          e.key === "ArrowDown" ||
                          e.key === "ArrowLeft" ||
                          e.key === "ArrowUp"
                        ) {
                          e.preventDefault();
                          const nextMode: ExplorerOpenBehavior =
                            opt.id === "single" ? "double" : "single";
                          handleOpenBehaviorChange(nextMode);
                          const sibling = (e.currentTarget.parentElement?.querySelectorAll(
                            '[role="radio"]',
                          ) ?? [])[nextMode === "single" ? 0 : 1] as HTMLElement | undefined;
                          sibling?.focus();
                        }
                      }}
                      className={`group relative rounded-lg border p-4 pr-10 text-left transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
                        selected
                          ? "border-m3-primary bg-m3-primary/5 ring-2 ring-m3-primary/25 shadow-sm"
                          : "border-m3-border hover:border-m3-primary/40 bg-m3-sidebar/40"
                      }`}
                    >
                      {selected && (
                        <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-m3-primary flex items-center justify-center shadow-sm">
                          <Check className="h-3.5 w-3.5 text-m3-on-primary stroke-[2.5]" />
                        </div>
                      )}
                      <span className="block font-semibold text-sm text-m3-text">{opt.label}</span>
                      <span className="block mt-1 text-caption leading-relaxed">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>

              {settings.explorerOpenBehavior === "double" && (
                <label className="mt-3 flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
                  <div className="flex items-center h-5 mt-0.5">
                    <input
                      type="checkbox"
                      checked={settings.showCheckboxInDoubleClickMode}
                      onChange={(e) => handleCheckboxVisibilityChange(e.target.checked)}
                      className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-m3-text flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-m3-secondary" />
                      {t("settings.appearance.showCardCheckbox")}
                    </span>
                    <p className="text-caption mt-1 leading-relaxed">
                      {t("settings.appearance.showCardCheckboxDesc")}
                    </p>
                  </div>
                </label>
              )}
            </div>
          </div>
        </Surface>

        <Surface className="h-full">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h3 className="text-title text-m3-text flex items-center gap-2">
                <Layout className="w-5 h-5 text-m3-primary" />
                {t("settings.appearance.studioTitle")}
              </h3>
              <p className="text-muted mt-1">{t("settings.appearance.studioDesc")}</p>
            </div>
            <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 shrink-0">
              <Cloud className="w-3.5 h-3.5" />
              {t("settings.appearance.synced")}
            </span>
          </div>

          <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
            <div className="flex items-center h-5 mt-0.5">
              <input
                type="checkbox"
                checked={settings.showChordsDefault}
                onChange={(e) => handleStudioSettingsChange(e.target.checked)}
                className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-m3-text flex items-center gap-2">
                <Music2 className="w-4 h-4 text-m3-secondary" />
                {t("settings.appearance.showChords")}
              </span>
              <p className="text-caption mt-1 leading-relaxed">
                {t("settings.appearance.showChordsDesc")}
              </p>
            </div>
          </label>
        </Surface>
      </div>

      <Surface>
        <div className="mb-6">
          <h3 className="text-title text-m3-text flex items-center gap-2">
            <Library className="w-5 h-5 text-m3-primary" />
            {t("settings.libraryDefaults.title")}
          </h3>
          <p className="text-muted mt-1">{t("settings.libraryDefaults.desc")}</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-label">{t("settings.libraryDefaults.sortBy")}</label>
            <SpringDropdown
              mode="single"
              options={sortOptions}
              selected={settings.defaultSortBy}
              onChange={handleDefaultSortChange}
              ariaLabel={t("settings.libraryDefaults.sortBy")}
              className="h-10 w-full justify-between text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-label">{t("settings.libraryDefaults.sortOrder")}</label>
            <SpringDropdown
              mode="single"
              options={sortOrderOptions}
              selected={settings.defaultSortOrder}
              onChange={handleSortOrderChange}
              ariaLabel={t("settings.libraryDefaults.sortOrder")}
              className="h-10 w-full justify-between text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-label">{t("settings.libraryDefaults.pageSize")}</label>
            <SpringDropdown
              mode="single"
              options={pageSizeOptions}
              selected={String(settings.libraryPageSize)}
              onChange={handlePageSizeChange}
              ariaLabel={t("settings.libraryDefaults.pageSize")}
              className="h-10 w-full justify-between text-xs"
            />
          </div>
        </div>
      </Surface>

      <Surface>
        <div className="mb-6">
          <h3 className="text-title text-m3-text flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-m3-primary" />
            {t("settings.editor.title")}
          </h3>
          <p className="text-muted mt-1">{t("settings.editor.desc")}</p>
        </div>

        <div className="space-y-5">
          <div>
            <p className="text-label mb-3">{t("settings.editor.layout")}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {layoutOptions.map((opt) => {
                const selected = settings.defaultEditorLayout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleLayoutChange(opt.id)}
                    aria-pressed={selected}
                    className={`group relative rounded-lg border p-4 pr-10 text-left transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
                      selected
                        ? "border-m3-primary bg-m3-primary/5 ring-2 ring-m3-primary/25 shadow-sm"
                        : "border-m3-border hover:border-m3-primary/40 bg-m3-sidebar/40"
                    }`}
                  >
                    {selected && (
                      <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-m3-primary flex items-center justify-center shadow-sm">
                        <Check className="h-3.5 w-3.5 text-m3-on-primary stroke-[2.5]" />
                      </div>
                    )}
                    <span className="block font-semibold text-sm text-m3-text">{opt.label}</span>
                    <span className="block mt-1 text-caption leading-relaxed">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-label">{t("settings.editor.theme")}</label>
              <SpringDropdown
                mode="single"
                options={themeOptions}
                selected={settings.editorTheme}
                onChange={(value) => {
                  if (isEditorTheme(value)) updateSetting("editorTheme", value);
                }}
                ariaLabel={t("settings.editor.theme")}
                className="h-10 w-full justify-between text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-label">
                {t("settings.editor.fontSize", { size: settings.editorFontSize })}
              </label>
              <input
                type="range"
                min={10}
                max={24}
                step={1}
                value={settings.editorFontSize}
                onChange={(e) => updateSetting("editorFontSize", Number(e.target.value))}
                className="w-full accent-m3-primary cursor-pointer"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
              <div className="flex items-center h-5 mt-0.5">
                <input
                  type="checkbox"
                  checked={settings.editorWordWrap}
                  onChange={(e) => updateSetting("editorWordWrap", e.target.checked)}
                  className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-m3-text">
                  {t("settings.editor.wordWrap")}
                </span>
                <p className="text-caption mt-1 leading-relaxed">
                  {t("settings.editor.wordWrapDesc")}
                </p>
              </div>
            </label>

            <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
              <div className="flex items-center h-5 mt-0.5">
                <input
                  type="checkbox"
                  checked={settings.editorLineNumbers}
                  onChange={(e) => updateSetting("editorLineNumbers", e.target.checked)}
                  className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-m3-text">
                  {t("settings.editor.lineNumbers")}
                </span>
                <p className="text-caption mt-1 leading-relaxed">
                  {t("settings.editor.lineNumbersDesc")}
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetEditor}
            >
              {t("settings.editor.reset")}
            </Button>
          </div>
        </div>
      </Surface>

      {canViewLibraryHealth && (
        <Surface>
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h3 className="text-title text-m3-text flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500" />
                {t("settings.appearance.songScoreTitle")}
              </h3>
              <p className="text-muted mt-1">{t("settings.appearance.songScoreDesc")}</p>
            </div>
            <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 shrink-0">
              <BarChart2 className="w-3.5 h-3.5" />
              {t("settings.appearance.songScoreBadge")}
            </span>
          </div>

          <div className="space-y-5">
            <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
              <div className="flex items-center h-5 mt-0.5">
                <input
                  type="checkbox"
                  checked={settings.showSongScore}
                  onChange={(e) => updateSetting("showSongScore", e.target.checked)}
                  className="w-4.5 h-4.5 text-amber-500 border-m3-border rounded focus:ring-amber-400 cursor-pointer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-m3-text flex items-center gap-2">
                  <Star className="w-4 h-4 text-m3-secondary" />
                  {t("settings.appearance.showSongScore")}
                </span>
                <p className="text-caption mt-1 leading-relaxed">
                  {t("settings.appearance.showSongScoreDesc")}
                </p>
              </div>
            </label>

            {settings.showSongScore && (
              <div>
                <p className="text-label mb-3">{t("settings.appearance.songScoreStyle")}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      {
                        id: "ring" as SongScoreLayout,
                        label: t("settings.appearance.scoreLayout.ring"),
                        desc: t("settings.appearance.scoreLayout.ringDesc"),
                      },
                      {
                        id: "bar" as SongScoreLayout,
                        label: t("settings.appearance.scoreLayout.bar"),
                        desc: t("settings.appearance.scoreLayout.barDesc"),
                      },
                      {
                        id: "dots" as SongScoreLayout,
                        label: t("settings.appearance.scoreLayout.dots"),
                        desc: t("settings.appearance.scoreLayout.dotsDesc"),
                      },
                      {
                        id: "badge" as SongScoreLayout,
                        label: t("settings.appearance.scoreLayout.badge"),
                        desc: t("settings.appearance.scoreLayout.badgeDesc"),
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = settings.songScoreLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSetting("songScoreLayout", opt.id)}
                        aria-pressed={selected}
                        className={`group relative rounded-lg border p-4 text-left transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50 ${
                          selected
                            ? "border-amber-400 bg-amber-50/60 dark:bg-amber-400/5 ring-2 ring-amber-400/25 shadow-sm"
                            : "border-m3-border hover:border-m3-primary/40 bg-m3-sidebar/40"
                        }`}
                      >
                        {selected && (
                          <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-amber-400 flex items-center justify-center shadow-sm">
                            <Check className="h-3.5 w-3.5 text-white stroke-[2.5]" />
                          </div>
                        )}

                        <div className="flex items-center justify-center mb-3 h-10">
                          <SongScoreVisualizer score={74} layout={opt.id} compact />
                        </div>

                        <span className="block font-semibold text-sm text-m3-text">
                          {opt.label}
                        </span>
                        <span className="block mt-1 text-caption leading-relaxed">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Surface>
      )}
    </div>
  );
};
