// SPDX-License-Identifier: AGPL-3.0-only
import { useI18n } from "@/src/lib/i18n";
import type { ExplorerOpenBehavior, SongScoreLayout } from "@/src/lib/studioSettings";
import { Button, activateOnKey } from "@hosanna/ui";
import type { SongSearchMatch } from "@hosanna/workspace-data/search";
import { Folder, Song } from "@hosanna/workspace-data/types";
import { FileMusicIcon, MoreVertical } from "lucide-react";
import React from "react";
import { getFolderColorStyle, getFolderIconComponent } from "../../utils/folderCustomization";
import { SearchMatchHint } from "./SearchMatchHint";
import { SelectionCheckbox } from "./SelectionCheckbox";
import { SongScoreVisualizer } from "./SongScoreVisualizer";

export interface FolderGridCardProps {
  folder: Folder;
  isSelected: boolean;
  hasAnySelection?: boolean;
  openBehavior?: ExplorerOpenBehavior;
  showSelectionCheckbox?: boolean;
  isSearchingOrFiltering?: boolean;
  isDropTarget?: boolean;
  isDropDisabled?: boolean;
  isInternalDragActive?: boolean;
  getFolderPathString?: (folderId: string | null | undefined) => string;
  density?: "comfortable" | "compact";
  onClick: (e: React.MouseEvent) => void;
  onOpen: () => void;
  onToggleSelect: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export const FolderGridCard: React.FC<FolderGridCardProps> = React.memo(
  ({
    folder,
    isSelected,
    hasAnySelection = false,
    openBehavior = "single",
    showSelectionCheckbox = true,
    isSearchingOrFiltering,
    isDropTarget,
    isDropDisabled,
    isInternalDragActive,
    getFolderPathString,
    density = "comfortable",
    onClick,
    onOpen,
    onToggleSelect,
    onContextMenu,
    onDragStart,
    onDragEnd,
    onDragOver,
    onDragLeave,
    onDrop,
  }) => {
    const { t } = useI18n();
    const showDisabledDuringDrag = isInternalDragActive && isDropDisabled;
    const isCompact = density === "compact";

    return (
      <div
        data-item-id={folder.id}
        data-item-type="folder"
        role="button"
        tabIndex={0}
        draggable={Boolean(onDragStart)}
        onClick={onClick}
        onKeyDown={activateOnKey}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (openBehavior === "double") onOpen();
        }}
        onContextMenu={onContextMenu}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`${isCompact ? "px-2.5 pt-2 pb-3" : "px-3.5 pt-2.5 pb-4"} rounded-lg border transition-colors cursor-pointer flex flex-col items-center text-center group relative select-none ${
          isDropTarget && !isDropDisabled
            ? "border-m3-primary border-dashed bg-m3-primary/5 ring-2 ring-m3-primary/30"
            : isSelected
              ? "border-m3-primary/40 bg-m3-primary/5 ring-2 ring-m3-primary/30"
              : "border-m3-border/50 bg-m3-card hover:bg-m3-hover hover:border-m3-primary/40"
        } ${showDisabledDuringDrag ? "opacity-40 cursor-not-allowed" : ""}`}
      >
        <div
          className={`absolute inset-x-1.5 z-10 flex items-center justify-between gap-1 pointer-events-none ${
            isCompact ? "top-0.5 h-9" : "top-0.5 h-11"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 pointer-events-auto">
            {showSelectionCheckbox && (
              <SelectionCheckbox
                checked={isSelected}
                hasAnySelection={hasAnySelection}
                openBehavior={openBehavior}
                compact={isCompact}
                label={t("explorer.selectItem", { name: folder.name })}
                onToggle={onToggleSelect}
              />
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              onContextMenu(e);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`pointer-events-auto ${isCompact ? "h-8 w-8 min-h-8 min-w-8" : ""} ${
              isSelected ? "" : "hover-reveal"
            }`}
            title={t("explorer.moreOptions")}
            aria-label={t("explorer.moreOptions")}
          >
            <MoreVertical className={isCompact ? "w-3.5 h-3.5" : "w-4.5 h-4.5"} />
          </Button>
        </div>

        <button
          type="button"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
              e.preventDefault();
              e.stopPropagation();
              onOpen();
            }
          }}
          className="w-full flex flex-col items-center text-center cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        >
          {(() => {
            const IconComponent = getFolderIconComponent(folder.icon);
            const colorStyle = getFolderColorStyle(folder.color);
            return (
              <div
                className={`${isCompact ? "w-9 h-9 mb-2" : "w-11 h-11 mb-2.5"} rounded-md ${colorStyle.bgClass} border ${colorStyle.borderClass} flex items-center justify-center ${colorStyle.textClass}`}
              >
                <IconComponent className={`${isCompact ? "w-4 h-4" : "w-5 h-5"} opacity-90`} />
              </div>
            );
          })()}

          <span
            className={`${isCompact ? "text-xs" : "text-sm"} font-medium text-m3-text transition-colors truncate w-full px-1`}
          >
            {folder.name}
          </span>

          <span className="text-caption mt-0.5 opacity-70">
            {t("explorer.itemsCount", {
              count: (folder.songCount || 0) + (folder.folderCount || 0),
            })}
          </span>

          {isSearchingOrFiltering && getFolderPathString && (
            <span className="text-caption text-m3-primary bg-m3-primary/10 px-2 py-0.5 rounded-md mt-2 truncate max-w-full">
              {getFolderPathString(folder.parentId)}
            </span>
          )}
        </button>
      </div>
    );
  },
);
FolderGridCard.displayName = "FolderGridCard";

export interface SongGridCardProps {
  song: Song;
  isSelected: boolean;
  hasAnySelection?: boolean;
  openBehavior?: ExplorerOpenBehavior;
  showSelectionCheckbox?: boolean;
  isSearchingOrFiltering?: boolean;
  getFolderPathString?: (folderId: string | null | undefined) => string;
  density?: "comfortable" | "compact";
  /** Whether to show the song score visualizer */
  showSongScore?: boolean;
  /** Which layout to use for the score visualizer */
  songScoreLayout?: SongScoreLayout;
  searchMatch?: SongSearchMatch;
  onClick: (e: React.MouseEvent) => void;
  onOpen: () => void;
  onToggleSelect: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}

export const SongGridCard: React.FC<SongGridCardProps> = React.memo(
  ({
    song,
    isSelected,
    hasAnySelection = false,
    openBehavior = "single",
    showSelectionCheckbox = true,
    isSearchingOrFiltering,
    getFolderPathString,
    density = "comfortable",
    showSongScore = false,
    songScoreLayout = "ring",
    searchMatch,
    onClick,
    onOpen,
    onToggleSelect,
    onContextMenu,
    onDragStart,
    onDragEnd,
  }) => {
    const { t } = useI18n();
    const isCompact = density === "compact";
    const scoreValue = (song as { score?: { score: number } }).score?.score;
    const hasScore = showSongScore && scoreValue !== undefined;
    const hasCornerScore = hasScore && songScoreLayout !== "bar";
    const scoreBesideCheckbox = hasCornerScore && showSelectionCheckbox;
    const scoreInCheckboxSlot = hasCornerScore && !showSelectionCheckbox;

    return (
      <div
        data-item-id={song.id}
        data-item-type="song"
        role="button"
        tabIndex={0}
        draggable={Boolean(onDragStart)}
        onClick={onClick}
        onKeyDown={activateOnKey}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (openBehavior === "double") onOpen();
        }}
        onContextMenu={onContextMenu}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={`${isCompact ? "px-2.5 pt-2 pb-3" : "px-3.5 pt-2.5 pb-4"} rounded-lg border transition-colors cursor-pointer flex flex-col items-center text-center group relative overflow-hidden select-none ${
          isSelected
            ? "border-m3-primary/40 bg-m3-primary/5 ring-2 ring-m3-primary/30"
            : "border-m3-border/50 bg-m3-card hover:bg-m3-hover hover:border-m3-primary/40"
        }`}
      >
        <div
          className={`absolute inset-x-1.5 z-10 flex items-center justify-between gap-1 pointer-events-none ${
            isCompact ? "top-2 h-9" : "top-2.5 h-11"
          }`}
        >
          <div className="pointer-events-auto flex items-center">
            {showSelectionCheckbox && (
              <SelectionCheckbox
                checked={isSelected}
                hasAnySelection={hasAnySelection}
                openBehavior={openBehavior}
                compact={isCompact}
                label={t("explorer.selectItem", { name: song.title })}
                onToggle={onToggleSelect}
              />
            )}
            {scoreInCheckboxSlot && (
              <span className="pointer-events-none inline-flex items-center justify-center">
                <SongScoreVisualizer
                  score={scoreValue!}
                  layout={songScoreLayout}
                  compact={isCompact}
                />
              </span>
            )}
          </div>
          <div
            className={`pointer-events-auto relative flex shrink-0 items-center justify-end ${
              isCompact ? "h-8 min-w-8" : "h-10 min-w-10"
            }`}
          >
            {scoreBesideCheckbox && (
              <span
                className={`pointer-events-none inline-flex items-center justify-center transition-opacity duration-150 ${
                  isSelected ? "opacity-0" : "hover-hide"
                }`}
              >
                <SongScoreVisualizer
                  score={scoreValue!}
                  layout={songScoreLayout}
                  compact={isCompact}
                />
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onContextMenu(e);
              }}
              onDoubleClick={(e) => e.stopPropagation()}
              className={`pointer-events-auto absolute right-0 top-1/2 -translate-y-1/2 ${
                isCompact ? "h-8 w-8 min-h-8 min-w-8" : ""
              } ${isSelected ? "" : "hover-reveal"}`}
              title={t("explorer.moreOptions")}
              aria-label={t("explorer.moreOptions")}
            >
              <MoreVertical className={isCompact ? "w-3.5 h-3.5" : "w-4.5 h-4.5"} />
            </Button>
          </div>
        </div>

        <button
          type="button"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
              e.preventDefault();
              e.stopPropagation();
              onOpen();
            }
          }}
          className="w-full flex-1 flex flex-col items-center text-center cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        >
          <div
            className={`${isCompact ? "w-9 h-9 mb-2" : "w-11 h-11 mb-2.5"} rounded-md bg-m3-primary/10 border border-m3-primary/20 flex items-center justify-center text-m3-primary`}
          >
            <FileMusicIcon className={`${isCompact ? "w-4 h-4" : "w-5 h-5"} opacity-90`} />
          </div>

          <span
            className={`${isCompact ? "text-xs" : "text-sm"} font-medium text-m3-text transition-colors truncate w-full px-1`}
          >
            {song.title}
          </span>

          <div className="w-full flex items-center justify-center gap-1.5 px-1 mt-0.5 min-w-0">
            <span className="text-caption truncate opacity-70">
              {song.artist || t("explorer.cifra")}
              {song.song_number
                ? ` · ${t("explorer.songNumber", { number: song.song_number })}`
                : ""}
            </span>
          </div>

          {isSearchingOrFiltering && searchMatch && (
            <span className="w-full px-1 text-left">
              <SearchMatchHint match={searchMatch} />
            </span>
          )}

          {isSearchingOrFiltering && getFolderPathString && (
            <span className="text-caption text-m3-secondary bg-m3-bg px-2 py-0.5 rounded-md mt-2 truncate max-w-full border border-m3-border/50">
              {getFolderPathString(song.folderId)}
            </span>
          )}

          {hasScore && songScoreLayout === "bar" && (
            <div className="mt-auto flex w-full justify-center px-1 pt-2">
              <SongScoreVisualizer
                score={scoreValue!}
                layout={songScoreLayout}
                compact={isCompact}
              />
            </div>
          )}
        </button>
      </div>
    );
  },
);
SongGridCard.displayName = "SongGridCard";
