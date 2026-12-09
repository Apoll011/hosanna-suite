// SPDX-License-Identifier: AGPL-3.0-only
import { Button } from "@hosanna/ui";
import type { ExplorerOpenBehavior, SongScoreLayout } from "@/src/lib/studioSettings";
import { useI18n } from "@/src/lib/i18n";
import { Folder, Song } from "@hosanna/workspace-data/types";
import { ExternalLink, FileMusicIcon, FolderOpen, MoreVertical } from "lucide-react";
import React from "react";
import { getFolderColorStyle, getFolderIconComponent } from "../../utils/folderCustomization";
import { SelectionCheckbox } from "./SelectionCheckbox";
import { SongScoreVisualizer } from "./SongScoreVisualizer";

export interface FolderGridCardProps {
  folder: Folder;
  isSelected: boolean;
  hasAnySelection?: boolean;
  openBehavior?: ExplorerOpenBehavior;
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
        draggable={Boolean(onDragStart)}
        onClick={onClick}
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
          className={`w-full flex items-center justify-between gap-1 ${
            isCompact ? "mb-1 min-h-7" : "mb-1.5 min-h-8"
          }`}
        >
          <SelectionCheckbox
            checked={isSelected}
            hasAnySelection={hasAnySelection}
            openBehavior={openBehavior}
            compact={isCompact}
            label={t("explorer.selectItem", { name: folder.name })}
            onToggle={onToggleSelect}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              onContextMenu(e);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`${isCompact ? "h-8 w-8 min-h-8 min-w-8" : ""} ${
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

        {openBehavior === "double" && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`mt-2 inline-flex items-center gap-1 px-2.5 py-1 min-h-7 rounded-md text-xs font-medium text-m3-primary bg-m3-primary/10 hover:bg-m3-primary/15 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary ${
              isSelected ? "opacity-100" : "hover-reveal"
            }`}
          >
            <FolderOpen className="w-3 h-3" />
            <span>{t("explorer.open")}</span>
          </button>
        )}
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
  isSearchingOrFiltering?: boolean;
  getFolderPathString?: (folderId: string | null | undefined) => string;
  density?: "comfortable" | "compact";
  /** Whether to show the song score visualizer */
  showSongScore?: boolean;
  /** Which layout to use for the score visualizer */
  songScoreLayout?: SongScoreLayout;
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
    isSearchingOrFiltering,
    getFolderPathString,
    density = "comfortable",
    showSongScore = false,
    songScoreLayout = "ring",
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
    const scoreCorner = hasScore && (songScoreLayout === "ring" || songScoreLayout === "badge");

    return (
      <div
        data-item-id={song.id}
        data-item-type="song"
        draggable={Boolean(onDragStart)}
        onClick={onClick}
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
          className={`w-full flex items-center justify-between gap-1 ${
            isCompact ? "mb-1 min-h-7" : "mb-1.5 min-h-8"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <SelectionCheckbox
              checked={isSelected}
              hasAnySelection={hasAnySelection}
              openBehavior={openBehavior}
              compact={isCompact}
              label={t("explorer.selectItem", { name: song.title })}
              onToggle={onToggleSelect}
            />
            {song.song_number && !hasScore && (
              <span className="text-[10px] px-1.5 py-0.5 font-medium bg-m3-hover text-m3-secondary rounded-sm border border-m3-border tabular-nums shrink-0">
                {t("explorer.songNumber", { number: song.song_number })}
              </span>
            )}
            {scoreCorner && (
              <div className="relative flex items-center justify-center shrink-0">
                <SongScoreVisualizer score={scoreValue!} layout={songScoreLayout} compact />
              </div>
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
            className={`${isCompact ? "h-8 w-8 min-h-8 min-w-8" : ""} ${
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

          <span className="text-caption truncate w-full px-1 mt-0.5 opacity-70">
            {song.artist || t("explorer.cifra")}
            {hasScore && song.song_number
              ? ` · ${t("explorer.songNumber", { number: song.song_number })}`
              : ""}
          </span>

          {hasScore && (songScoreLayout === "bar" || songScoreLayout === "dots") && (
            <div className="w-full px-1">
              <SongScoreVisualizer
                score={scoreValue!}
                layout={songScoreLayout}
                compact={isCompact}
              />
            </div>
          )}

          {isSearchingOrFiltering && getFolderPathString && (
            <span className="text-caption text-m3-secondary bg-m3-bg px-2 py-0.5 rounded-md mt-2 truncate max-w-full border border-m3-border/50">
              {getFolderPathString(song.folderId)}
            </span>
          )}
        </button>

        {openBehavior === "double" && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`mt-2 inline-flex items-center gap-1 px-2.5 py-1 min-h-7 rounded-md text-xs font-medium text-m3-primary bg-m3-primary/10 hover:bg-m3-primary/15 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary ${
              isSelected ? "opacity-100" : "hover-reveal"
            }`}
          >
            <ExternalLink className="w-3 h-3" />
            <span>{t("explorer.open")}</span>
          </button>
        )}
      </div>
    );
  },
);
SongGridCard.displayName = "SongGridCard";
