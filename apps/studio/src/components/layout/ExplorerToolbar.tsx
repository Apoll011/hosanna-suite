/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button, Can, SpringDropdown, type SpringDropdownOption } from "@hosanna/ui";
import { useI18n } from "@/src/lib/i18n";

import {
  ArrowUpDown,
  Edit2,
  Filter,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ViewName } from "../../layouts/view";

export interface CollectionToolbarActions {
  onAddSongs: () => void;
  onPrint: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

interface ExplorerToolbarProps {
  view: ViewName;
  activeFiltersCount: number;
  sortBy: "title" | "artist" | "updatedAt" | "number";
  sortOrder: "asc" | "desc";
  onSortChange: (sb: "title" | "artist" | "updatedAt" | "number", so: "asc" | "desc") => void;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  density: "comfortable" | "compact";
  onDensityChange: (d: "comfortable" | "compact") => void;
  onOpenFilterPanel: () => void;
  collectionActions?: CollectionToolbarActions | null;
}

const MENU_ITEM =
  "w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer";
const MENU_ITEM_DANGER =
  "w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-danger hover:bg-m3-danger/10 font-semibold transition-colors text-left cursor-pointer";
const MENU_ICON = "w-4 h-4 text-m3-secondary shrink-0";

export const ExplorerToolbar: React.FC<ExplorerToolbarProps> = ({
  view,
  activeFiltersCount,
  sortBy,
  sortOrder,
  onSortChange,
  viewMode,
  onViewModeChange,
  density,
  onDensityChange,
  onOpenFilterPanel,
  collectionActions = null,
}) => {
  const { t } = useI18n();
  const sortOptions = useMemo<SpringDropdownOption<string>[]>(() => {
    if (view === "collections") {
      return [
        { id: "number-asc", label: t("toolbar.songNumberAsc") },
        { id: "number-desc", label: t("toolbar.songNumberDesc") },
        { id: "title-asc", label: t("toolbar.nameAsc") },
        { id: "title-desc", label: t("toolbar.nameDesc") },
        { id: "updatedAt-asc", label: t("toolbar.dateAsc") },
        { id: "updatedAt-desc", label: t("toolbar.dateDesc") },
      ];
    }
    return [
      { id: "number-asc", label: t("toolbar.numberAsc") },
      { id: "number-desc", label: t("toolbar.numberDesc") },
      { id: "title-asc", label: t("toolbar.nameAsc") },
      { id: "title-desc", label: t("toolbar.nameDesc") },
      { id: "artist-asc", label: t("toolbar.artistAsc") },
      { id: "artist-desc", label: t("toolbar.artistDesc") },
      { id: "updatedAt-asc", label: t("toolbar.dateAsc") },
      { id: "updatedAt-desc", label: t("toolbar.dateDesc") },
    ];
  }, [t, view]);
  const densityOptions = useMemo<SpringDropdownOption<"comfortable" | "compact">[]>(
    () => [
      { id: "comfortable", label: t("toolbar.comfortable") },
      { id: "compact", label: t("toolbar.compact") },
    ],
    [t],
  );
  const activeSortBy = useMemo(() => {
    if (view === "collections") return sortBy === "artist" ? "updatedAt" : sortBy;
    return sortBy;
  }, [view, sortBy]);
  const [isCollectionMenuOpen, setIsCollectionMenuOpen] = useState(false);
  const collectionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isCollectionMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (collectionMenuRef.current && !collectionMenuRef.current.contains(e.target as Node)) {
        setIsCollectionMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [isCollectionMenuOpen]);

  const [prevView, setPrevView] = useState(view);
  const [prevCollectionActions, setPrevCollectionActions] = useState(collectionActions);
  if (view !== prevView || collectionActions !== prevCollectionActions) {
    setPrevView(view);
    setPrevCollectionActions(collectionActions);
    setIsCollectionMenuOpen(false);
  }

  if (
    view !== "explorer" &&
    view !== "songs" &&
    view !== "collections" &&
    view !== "collection-detail"
  )
    return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-m3-border/40 bg-m3-sidebar/20 px-3 py-2 sm:px-4 sm:py-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SpringDropdown
          mode="single"
          options={sortOptions}
          selected={`${activeSortBy}-${sortOrder}`}
          onChange={(value) => {
            const [sortField, order] = value.split("-");
            if (
              (sortField === "title" ||
                sortField === "artist" ||
                sortField === "updatedAt" ||
                sortField === "number") &&
              (order === "asc" || order === "desc")
            ) {
              onSortChange(sortField, order);
            }
          }}
          ariaLabel={t("toolbar.sortFiles")}
          startAdornment={<ArrowUpDown className="h-4 w-4" aria-hidden="true" />}
          summaryClassName="hidden lg:inline"
          className="h-11 min-w-11 justify-center md:h-10"
        />

        {(view === "explorer" || view === "songs" || view === "collection-detail") && (
          <button
            onClick={onOpenFilterPanel}
            className={`relative flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md border px-2 text-label transition-colors sm:min-w-0 sm:justify-start sm:px-4 md:min-h-10 ${
              activeFiltersCount > 0
                ? "bg-m3-primary/10 border-m3-primary/30 text-m3-primary"
                : "bg-m3-card border-m3-border text-m3-secondary hover:bg-m3-hover hover:text-m3-text hover:border-m3-primary/30"
            }`}
            title={t("toolbar.openFilters")}
          >
            <Filter className="w-4 h-4" />
            <span className="hidden sm:inline">{t("toolbar.filters")}</span>
            {activeFiltersCount > 0 && (
              <span className="w-4.5 h-4.5 rounded-full bg-m3-primary text-white text-[10px] font-semibold flex items-center justify-center shadow-sm">
                {activeFiltersCount}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {view === "collection-detail" && collectionActions && (
          <div ref={collectionMenuRef} className="relative shrink-0">
            <button
              type="button"
              data-collection-context-menu
              onClick={() => setIsCollectionMenuOpen((v) => !v)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-m3-border bg-m3-card p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text md:min-h-10 md:min-w-10"
              title={t("explorer.moreOptions")}
              aria-expanded={isCollectionMenuOpen}
              aria-haspopup="menu"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {isCollectionMenuOpen && (
              <div
                data-collection-context-menu
                role="menu"
                aria-label={t("explorer.moreOptions")}
                className="absolute right-0 top-full mt-2 w-52 bg-m3-card border border-m3-border rounded-xl shadow-lg z-50 p-1.5 space-y-0.5 hosanna-enter"
              >
                <Can permission="export.pdf">
                  <button
                    type="button"
                    className={MENU_ITEM}
                    onClick={() => {
                      setIsCollectionMenuOpen(false);
                      collectionActions.onPrint();
                    }}
                  >
                    <Printer className={MENU_ICON} />
                    {t("print.buttons.printCollection")}
                  </button>
                </Can>
                <Can permission="collection.update">
                  <button
                    type="button"
                    className={MENU_ITEM}
                    onClick={() => {
                      setIsCollectionMenuOpen(false);
                      collectionActions.onEdit();
                    }}
                  >
                    <Edit2 className={MENU_ICON} />
                    {t("collectionsPage.editCollection")}
                  </button>
                </Can>
                <Can permission="collection.update">
                  <button
                    type="button"
                    className={MENU_ITEM}
                    onClick={() => {
                      setIsCollectionMenuOpen(false);
                      collectionActions.onAddSongs();
                    }}
                  >
                    <Plus className={MENU_ICON} />
                    {t("collectionsPage.addSongs")}
                  </button>
                </Can>
                <Can permission="collection.delete">
                  <div className="my-1 h-px bg-m3-border mx-1" />
                  <button
                    type="button"
                    className={MENU_ITEM_DANGER}
                    onClick={() => {
                      setIsCollectionMenuOpen(false);
                      collectionActions.onDelete();
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-m3-danger shrink-0" />
                    {t("collectionsPage.deleteTitle")}
                  </button>
                </Can>
              </div>
            )}
          </div>
        )}

        {view !== "songs" && view !== "collection-detail" && (
          <div
            role="group"
            aria-label={t("toolbar.viewMode")}
            className="inline-flex items-center bg-m3-bg p-px rounded-md border border-m3-border select-none shrink-0"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onViewModeChange("grid")}
              title={t("toolbar.gridView")}
              aria-label={t("toolbar.gridView")}
              aria-pressed={viewMode === "grid"}
              className={`min-h-11 min-w-11 md:min-h-10 md:min-w-10 ${
                viewMode === "grid"
                  ? "bg-m3-card text-m3-primary shadow-sm"
                  : "text-m3-secondary hover:text-m3-text"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onViewModeChange("list")}
              title={t("toolbar.listView")}
              aria-label={t("toolbar.listView")}
              aria-pressed={viewMode === "list"}
              className={`min-h-11 min-w-11 md:min-h-10 md:min-w-10 ${
                viewMode === "list"
                  ? "bg-m3-card text-m3-primary shadow-sm"
                  : "text-m3-secondary hover:text-m3-text"
              }`}
            >
              <List className="w-4 h-4" />
            </Button>
          </div>
        )}
        <SpringDropdown
          mode="single"
          options={densityOptions}
          selected={density}
          onChange={onDensityChange}
          ariaLabel={t("toolbar.density")}
          startAdornment={<LayoutGrid className="h-4 w-4 text-m3-primary" aria-hidden="true" />}
          summaryClassName="hidden lg:inline"
          className="h-11 min-w-11 justify-center md:h-10"
        />
      </div>
    </div>
  );
};
