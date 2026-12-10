/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { SearchMatchHint, SelectionCheckbox } from "@/src/components/explorer";
import { Table } from "@/src/components/common";
import { OverflowTagList } from "@/src/components/OverflowTagList";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import {
  resolveExplorerCheckboxToggle,
  resolveExplorerItemClick,
} from "@/src/lib/explorerSelection";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { sortSongs, type SongSearchRank, type SongSortBy } from "@/src/lib/songSort";
import {
  Badge,
  Button,
  Can,
  EmptyState,
  MarqueeSelectionBox,
  useMarqueeSelection,
  usePermissionValue,
} from "@hosanna/ui";

import { Song } from "@hosanna/workspace-data/types";
import { FileText, FolderInput, MoreVertical, Music, Trash2, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useFolders } from "@hosanna/workspace-data/react";
import { useStudioSettings } from "../../hooks/usePersonalSettings";
import { useAllSongs, useSearchableSongs } from "@hosanna/workspace-data/react";
import { searchSearchableSongs, type SongSearchMatch } from "@hosanna/workspace-data/search";

interface SongsPageProps {
  searchQuery?: string;
  sortBy?: SongSortBy;
  sortOrder?: "asc" | "desc";
  selectedKey?: string;
  selectedTag?: string;
}

export const SongsPage: React.FC<SongsPageProps> = ({
  searchQuery: externalSearchQuery,
  sortBy: externalSortBy,
  sortOrder: externalSortOrder,
  selectedKey,
  selectedTag,
}) => {
  const { navigate } = useAppNavigate();
  const { t, locale } = useI18n();
  const { settings } = useStudioSettings();
  const { organization } = useAuth();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const context = (useOutletContext<Record<string, unknown>>() || {}) as Record<string, unknown>;

  const contextDensity = context.density as "comfortable" | "compact" | undefined;

  const density = contextDensity ?? settings.explorerDensity;
  const isCompact = density === "compact";
  const openBehavior = settings.explorerOpenBehavior;
  const openSong = useCallback(
    (songId: string, source: "songs" | "context_menu" | "keyboard" | "action" = "songs") => {
      track("song_opened", { source, open_mode: openBehavior });
      navigate(`${slugPrefix}/songs/${songId}`);
    },
    [navigate, openBehavior, slugPrefix],
  );

  const contextSearchQuery = context.searchQuery as string | undefined;
  const contextSortBy = context.sortBy as SongSortBy | undefined;
  const contextSearchMatchesBySongId = context.searchMatchesBySongId as
    Map<string, SongSearchMatch> | undefined;
  const contextSortOrder = context.sortOrder as "asc" | "desc" | undefined;
  const actualSelectedKey = selectedKey ?? (context.selectedKey as string | null) ?? "";
  const actualSelectedTag = selectedTag ?? (context.selectedTag as string | null) ?? "";

  const [page, setPage] = useState(1);

  const finalSearchQuery: string =
    externalSearchQuery !== undefined
      ? externalSearchQuery
      : contextSearchQuery !== undefined
        ? contextSearchQuery
        : "";

  const finalSortBy: SongSortBy =
    externalSortBy !== undefined
      ? externalSortBy
      : contextSortBy !== undefined
        ? contextSortBy
        : "relevance";

  const finalSortOrder =
    externalSortOrder !== undefined
      ? externalSortOrder
      : contextSortOrder !== undefined
        ? contextSortOrder
        : "asc";

  const { value: emptyStateAction } = usePermissionValue(
    "song.create",
    t("songsPage.createSong"),
    undefined,
  );

  const [itemsPerPage, setItemsPerPage] = useState<number>(() => settings.libraryPageSize);

  const openModal = context.openModal as ((modal: string) => void) | undefined;
  const setMoveSongTarget = context.setMoveSongTarget as ((song: Song | null) => void) | undefined;
  const setDeleteSongTarget = context.setDeleteSongTarget as
    ((song: Song | null) => void) | undefined;

  const contextSelectedSongIds = context.selectedSongIds as Set<string> | undefined;
  const contextSetSelectedSongIds = context.setSelectedSongIds as
    React.Dispatch<React.SetStateAction<Set<string>>> | undefined;

  const [localSelectedSongIds, setLocalSelectedSongIds] = useState<Set<string>>(new Set());
  const selectedSongIds = contextSelectedSongIds ?? localSelectedSongIds;
  const setSelectedSongIds = useCallback<React.Dispatch<React.SetStateAction<Set<string>>>>(
    (action) => {
      if (contextSetSelectedSongIds) {
        contextSetSelectedSongIds(action);
      } else {
        setLocalSelectedSongIds(action);
      }
    },
    [contextSetSelectedSongIds],
  );

  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    song: Song | null;
    isMulti?: boolean;
  } | null>(null);

  const { songsQuery } = useAllSongs();
  const { foldersQuery } = useFolders();

  const folders = useMemo(
    () => (Array.isArray(foldersQuery.data?.folders) ? foldersQuery.data.folders : []),
    [foldersQuery.data],
  );

  const { searchableSongs } = useSearchableSongs(folders);
  const allSongs: Song[] = useMemo(
    () => (Array.isArray(songsQuery.data?.songs) ? songsQuery.data.songs : []),
    [songsQuery.data],
  );

  const folderMap = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  const searchResult = useMemo(
    () =>
      finalSearchQuery.trim() ? searchSearchableSongs(searchableSongs, finalSearchQuery) : null,
    [searchableSongs, finalSearchQuery],
  );

  const searchRanks = useMemo(() => {
    if (!searchResult?.hasFreeText) return undefined;
    return new Map<string, SongSearchRank>(
      searchResult.matches.map((match, index) => [match.song.id, { score: match.score, index }]),
    );
  }, [searchResult]);

  const searchMatchesBySongId = useMemo(
    () => new Map((searchResult?.matches ?? []).map((match) => [match.song.id, match] as const)),
    [searchResult],
  );

  const filteredSongs = useMemo(() => {
    let result = allSongs;

    if (searchResult) {
      const matchedIds = new Set(searchResult.matches.map((match) => match.song.id));
      result = result.filter((song) => matchedIds.has(song.id));
    }

    if (actualSelectedKey) {
      result = result.filter((song) => {
        const k = song.content?.match(/\{key:\s*([^}]+)\}/i)?.[1]?.trim();
        return k === actualSelectedKey;
      });
    }

    if (actualSelectedTag) {
      result = result.filter((song) => song.tags?.includes(actualSelectedTag));
    }

    return sortSongs(result, finalSortBy, finalSortOrder, searchRanks);
  }, [
    allSongs,
    searchResult,
    searchRanks,
    actualSelectedKey,
    actualSelectedTag,
    finalSortBy,
    finalSortOrder,
  ]);

  const totalSongs = filteredSongs.length;
  const effectivePerPage = itemsPerPage === 0 ? Math.max(1, totalSongs) : itemsPerPage;

  const [prevFilters, setPrevFilters] = useState({
    finalSearchQuery,
    finalSortBy,
    finalSortOrder,
    actualSelectedKey,
    actualSelectedTag,
    itemsPerPage,
  });
  if (
    finalSearchQuery !== prevFilters.finalSearchQuery ||
    finalSortBy !== prevFilters.finalSortBy ||
    finalSortOrder !== prevFilters.finalSortOrder ||
    actualSelectedKey !== prevFilters.actualSelectedKey ||
    actualSelectedTag !== prevFilters.actualSelectedTag ||
    itemsPerPage !== prevFilters.itemsPerPage
  ) {
    setPrevFilters({
      finalSearchQuery,
      finalSortBy,
      finalSortOrder,
      actualSelectedKey,
      actualSelectedTag,
      itemsPerPage,
    });
    setPage(1);
    setSelectedSongIds(new Set());
    setLastClickedId(null);
  }

  const songsData = useMemo(() => {
    if (itemsPerPage === 0) return filteredSongs;
    const start = (page - 1) * effectivePerPage;
    return filteredSongs.slice(start, start + effectivePerPage);
  }, [filteredSongs, page, effectivePerPage, itemsPerPage]);

  const { selectionBox, handleMouseDown: handleWorkspaceMouseDown } = useMarqueeSelection({
    containerRef,
    enabled: true,
    selectedIds: selectedSongIds,
    onSelectionChange: setSelectedSongIds,
    onClearSelection: () => {
      setSelectedSongIds(new Set());
      setLastClickedId(null);
    },
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (isTyping) return;

      if (e.key === "Escape") {
        setContextMenu(null);
        setSelectedSongIds(new Set());
        setLastClickedId(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedSongIds(new Set(songsData.map((s) => s.id)));
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedSongIds.size === 0) return;
        e.preventDefault();
        if (selectedSongIds.size === 1) {
          const songId = Array.from(selectedSongIds)[0];
          const song = allSongs.find((s) => s.id === songId);
          if (song) setDeleteSongTarget?.(song);
        } else {
          openModal?.("batch-delete");
        }
        return;
      }

      if (e.key === "Enter" && selectedSongIds.size === 1) {
        if (target.closest("button, a, [role='button'], [role='checkbox'], [role='menuitem']")) {
          return;
        }
        openSong(Array.from(selectedSongIds)[0], "keyboard");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    songsData,
    selectedSongIds,
    allSongs,
    setSelectedSongIds,
    setDeleteSongTarget,
    openModal,
    openSong,
  ]);

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  const orderedSongIds = useMemo(() => songsData.map((s) => s.id), [songsData]);

  const handleSongClick = useCallback(
    (e: React.MouseEvent, song: Song) => {
      e.stopPropagation();
      const outcome = resolveExplorerItemClick({
        id: song.id,
        orderedIds: orderedSongIds,
        selectedIds: selectedSongIds,
        lastClickedId,
        openBehavior,
        ctrlOrMeta: e.ctrlKey || e.metaKey,
        shiftKey: e.shiftKey,
      });

      if (outcome.type === "open") {
        openSong(song.id, "songs");
        return;
      }

      setSelectedSongIds(outcome.selectedIds);
      setLastClickedId(outcome.lastClickedId);
    },
    [orderedSongIds, selectedSongIds, lastClickedId, openBehavior, openSong, setSelectedSongIds],
  );

  const handleCheckboxToggle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, songId: string) => {
      const result = resolveExplorerCheckboxToggle({
        id: songId,
        orderedIds: orderedSongIds,
        selectedIds: selectedSongIds,
        lastClickedId,
        shiftKey: e.shiftKey,
      });
      setSelectedSongIds(result.selectedIds);
      setLastClickedId(result.lastClickedId);
    },
    [orderedSongIds, selectedSongIds, lastClickedId, setSelectedSongIds],
  );

  const openContextMenuAt = useCallback(
    (x: number, y: number, song: Song) => {
      setContextMenu({
        x: Math.min(x, window.innerWidth - 240),
        y: Math.min(y, window.innerHeight - 320),
        song,
        isMulti: selectedSongIds.size > 1 && selectedSongIds.has(song.id),
      });
    },
    [selectedSongIds],
  );

  const openContextMenu = useCallback(
    (e: React.MouseEvent, song: Song) => {
      e.preventDefault();
      e.stopPropagation();
      openContextMenuAt(e.clientX, e.clientY, song);
    },
    [openContextMenuAt],
  );

  return (
    <div
      role="presentation"
      ref={containerRef}
      data-tour="songs-list"
      onMouseDown={handleWorkspaceMouseDown}
      className="flex h-full w-full flex-1 flex-col select-none overflow-hidden p-2 sm:p-4 lg:p-6"
    >
      <Table
        isLoading={songsQuery.isLoading}
        loadingLabel={t("songsPage.loading")}
        error={
          songsQuery.isError
            ? t("songsPage.loadError", {
                error: (songsQuery.error as unknown as Error).message,
              })
            : undefined
        }
        empty={
          !songsQuery.isLoading && !songsQuery.isError && songsData.length === 0 ? (
            <EmptyState
              icon={<Music className="w-12 h-12 text-m3-primary opacity-40" />}
              title={t("songsPage.noResults")}
              description={
                finalSearchQuery ? t("songsPage.noResultsDesc") : t("songsPage.emptyDesc")
              }
              actionLabel={emptyStateAction}
              onAction={() => openModal?.("create-song")}
            />
          ) : undefined
        }
        header={
          <table className="w-full text-left border-collapse select-none">
            <thead>
              <tr className="bg-m3-sidebar/40 border-b border-m3-border text-label">
                <th className={isCompact ? "py-2 pl-3 pr-1 w-10" : "py-2.5 pl-4 pr-1 w-11"}>
                  <SelectionCheckbox
                    checked={
                      songsData.length > 0 && songsData.every((s) => selectedSongIds.has(s.id))
                    }
                    hasAnySelection={selectedSongIds.size > 0}
                    openBehavior={openBehavior}
                    compact={isCompact}
                    label={
                      songsData.length > 0 && songsData.every((s) => selectedSongIds.has(s.id))
                        ? t("songsPage.deselect")
                        : t("explorer.contextMenu.selectAll")
                    }
                    onToggle={() => {
                      const allSelected =
                        songsData.length > 0 && songsData.every((s) => selectedSongIds.has(s.id));
                      setSelectedSongIds(
                        allSelected ? new Set() : new Set(songsData.map((s) => s.id)),
                      );
                      setLastClickedId(null);
                    }}
                  />
                </th>
                <th
                  className={
                    isCompact ? "px-2 py-2 sm:px-4 sm:py-2.5" : "px-2 py-2 sm:px-5 sm:py-3"
                  }
                >
                  {t("songsPage.titlePath")}
                </th>
                <th
                  className={`hidden sm:table-cell ${isCompact ? "px-2 py-2 sm:px-4 sm:py-2.5" : "px-2 py-2 sm:px-5 sm:py-3"}`}
                >
                  {t("songsPage.artist")}
                </th>
                <th
                  className={`hidden lg:table-cell ${isCompact ? "px-2 py-2 sm:px-4 sm:py-2.5" : "px-2 py-2 sm:px-5 sm:py-3"}`}
                >
                  {t("songsPage.folder")}
                </th>
                <th
                  className={`hidden lg:table-cell ${isCompact ? "px-2 py-2 sm:px-4 sm:py-2.5" : "px-2 py-2 sm:px-5 sm:py-3"}`}
                >
                  {t("songsPage.tags")}
                </th>
                <th
                  className={`hidden lg:table-cell ${isCompact ? "px-2 py-2 sm:px-4 sm:py-2.5" : "px-2 py-2 sm:px-5 sm:py-3"}`}
                >
                  {t("songsPage.updatedAt")}
                </th>
                <th
                  className={`${isCompact ? "px-2 py-2 sm:px-4 sm:py-2.5" : "px-2 py-2 sm:px-5 sm:py-3"} text-right`}
                >
                  <span className="sr-only">{t("songsPage.actions")}</span>
                </th>
              </tr>
            </thead>
          </table>
        }
        pagination={{
          page,
          totalItems: totalSongs,
          itemsPerPage,
          onPageChange: setPage,
          onItemsPerPageChange: (size) => {
            setItemsPerPage(size);
            setPage(1);
          },
          itemLabel: t("songsPage.songsWord"),
          emptyLabel: t("songsPage.zeroSongs"),
        }}
      >
        <table className="w-full text-left border-collapse select-none">
          <tbody
            className={`divide-y divide-m3-border/40 ${
              isCompact ? "text-xs" : "text-[13px]"
            } font-medium`}
          >
            {songsData.map((song) => {
              const folderName = folderMap.get(song.folderId || "");
              const isSelected = selectedSongIds.has(song.id);

              return (
                <tr
                  key={song.id}
                  data-item-id={song.id}
                  data-item-type="song"
                  className={`transition-colors group cursor-pointer ${
                    isSelected
                      ? "bg-m3-primary/10 text-m3-primary"
                      : "hover:bg-m3-hover/50 text-m3-text"
                  }`}
                  onClick={(e) => handleSongClick(e, song)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (openBehavior === "double") openSong(song.id, "songs");
                  }}
                  onContextMenu={(e) => openContextMenu(e, song)}
                >
                  <td className={isCompact ? "py-2 pl-3 pr-1 w-10" : "py-2.5 pl-4 pr-1 w-11"}>
                    <SelectionCheckbox
                      checked={isSelected}
                      hasAnySelection={selectedSongIds.size > 0}
                      openBehavior={openBehavior}
                      compact={isCompact}
                      label={t("explorer.selectItem", { name: song.title })}
                      onToggle={(e) => handleCheckboxToggle(e, song.id)}
                    />
                  </td>
                  <td className={`${isCompact ? "py-2.5 px-4" : "py-3 px-5"} max-w-xs sm:max-w-md`}>
                    <button
                      type="button"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
                          e.preventDefault();
                          e.stopPropagation();
                          openSong(song.id, "keyboard");
                        }
                      }}
                      className="flex flex-col min-w-0 w-full text-left cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                    >
                      <span className="truncate font-semibold text-m3-text">{song.title}</span>
                      <span className="sm:hidden text-caption truncate mt-0.5">
                        {song.artist || "—"}
                      </span>
                      {song.path && (
                        <span className="hidden sm:block text-label opacity-60 mt-0.5 truncate">
                          {song.path.split("/")[0]}/
                        </span>
                      )}
                      {searchResult ? (
                        <SearchMatchHint
                          match={
                            searchMatchesBySongId.get(song.id) ??
                            contextSearchMatchesBySongId?.get(song.id)
                          }
                        />
                      ) : null}
                    </button>
                  </td>

                  <td
                    className={`hidden sm:table-cell ${isCompact ? "py-2.5 px-4" : "py-3 px-5"} text-m3-secondary max-w-40 truncate font-normal`}
                  >
                    {song.artist || "—"}
                  </td>

                  <td className={`hidden lg:table-cell ${isCompact ? "py-2.5 px-4" : "py-3 px-5"}`}>
                    {folderName ? (
                      <Badge variant="sky">{folderName}</Badge>
                    ) : (
                      <span className="text-label opacity-40 italic">{t("songsPage.root")}</span>
                    )}
                  </td>

                  <td
                    className={`hidden lg:table-cell ${isCompact ? "py-2.5 px-4" : "py-3 px-5"} max-w-56`}
                  >
                    <OverflowTagList tags={song.tags} />
                  </td>

                  <td
                    className={`hidden lg:table-cell tabular-nums ${isCompact ? "py-2.5 px-4" : "py-3 px-5"} text-caption whitespace-nowrap`}
                  >
                    {new Date(song.updatedAt).toLocaleDateString(locale)}
                  </td>

                  <td
                    className={`${isCompact ? "py-2.5 px-3" : "py-3 px-4"} text-right`}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-0.5">
                      {openBehavior === "double" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openSong(song.id, "action")}
                          title={t("songsPage.openEditor")}
                          aria-label={t("songsPage.openEditor")}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t("explorer.open")}</span>
                        </Button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openSong(song.id, "action")}
                          title={t("songsPage.openEditor")}
                          aria-label={t("songsPage.openEditor")}
                          className="min-h-10 min-w-10 inline-flex items-center justify-center text-m3-secondary hover:text-m3-primary hover:bg-m3-primary/10 rounded-md cursor-pointer transition-colors"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      )}
                      <Can permission="song.update">
                        <button
                          type="button"
                          onClick={() => setMoveSongTarget?.(song)}
                          title={t("songsPage.move")}
                          aria-label={t("songsPage.move")}
                          className="hidden md:inline-flex min-h-10 min-w-10 items-center justify-center text-m3-secondary hover:text-m3-primary hover:bg-m3-primary/10 rounded-md cursor-pointer transition-colors"
                        >
                          <FolderInput className="w-4 h-4" />
                        </button>
                      </Can>
                      <Can permission="song.delete">
                        <button
                          type="button"
                          onClick={() => setDeleteSongTarget?.(song)}
                          title={t("songsPage.delete")}
                          aria-label={t("songsPage.delete")}
                          className="hidden md:inline-flex min-h-10 min-w-10 items-center justify-center text-m3-secondary hover:text-m3-danger hover:bg-m3-danger/10 rounded-md cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </Can>
                      <button
                        type="button"
                        onClick={(event) => {
                          const rect = event.currentTarget.getBoundingClientRect();
                          openContextMenuAt(rect.right, rect.bottom + 4, song);
                        }}
                        title={t("explorer.moreOptions")}
                        aria-label={t("explorer.moreOptions")}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center text-m3-secondary hover:text-m3-text hover:bg-m3-hover rounded-md cursor-pointer transition-colors md:hidden"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Table>

      {contextMenu && (
        <div
          role="menu"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape") setContextMenu(null);
          }}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-56 bg-m3-card border border-m3-border rounded-xl shadow-lg p-1.5 flex flex-col gap-0.5 text-xs select-none hosanna-enter"
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.isMulti ? (
            <>
              <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border/60 mb-0.5 truncate flex items-center justify-between">
                <span>{t("songsPage.multiSelect")}</span>
                <Badge variant="sky">{selectedSongIds.size}</Badge>
              </div>

              <Can permission="song.update">
                <button
                  type="button"
                  onClick={() => {
                    openModal?.("batch-move");
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
                >
                  <FolderInput className="w-4 h-4 text-m3-secondary" />
                  <span>{t("songsPage.moveCount", { count: selectedSongIds.size })}</span>
                </button>
              </Can>

              <Can permission="song.delete">
                <button
                  type="button"
                  onClick={() => {
                    openModal?.("batch-delete");
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-m3-danger hover:bg-m3-danger/10 font-semibold transition-colors text-left cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-m3-danger" />
                  <span>
                    {t("songsPage.deleteCount", {
                      count: selectedSongIds.size,
                    })}
                  </span>
                </button>
              </Can>

              <div className="my-1 border-t border-m3-border/60" />

              <button
                type="button"
                onClick={() => {
                  setSelectedSongIds(new Set());
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-m3-secondary hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <X className="w-4 h-4 text-m3-secondary" />
                <span>{t("songsPage.deselect")}</span>
              </button>
            </>
          ) : contextMenu.song ? (
            <>
              <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border/60 mb-0.5 truncate">
                {contextMenu.song.title}
              </div>

              <button
                type="button"
                onClick={() => {
                  openSong(contextMenu.song!.id, "context_menu");
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <FileText className="w-4 h-4 text-m3-secondary" />
                <span>{t("songsPage.openInEditor")}</span>
              </button>

              <Can permission="song.update">
                <button
                  type="button"
                  onClick={() => {
                    setMoveSongTarget?.(contextMenu.song);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
                >
                  <FolderInput className="w-4 h-4 text-m3-secondary" />
                  <span>{t("songsPage.moveSong")}</span>
                </button>
              </Can>

              <Can permission="song.delete">
                <div className="my-1 border-t border-m3-border/60" />
                <button
                  type="button"
                  onClick={() => {
                    setDeleteSongTarget?.(contextMenu.song);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-m3-danger hover:bg-m3-danger/10 font-semibold transition-colors text-left cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-m3-danger" />
                  <span>{t("songsPage.deleteSong")}</span>
                </button>
              </Can>
            </>
          ) : null}
        </div>
      )}

      <MarqueeSelectionBox box={selectionBox} />
    </div>
  );
};
