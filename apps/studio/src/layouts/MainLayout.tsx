/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Folder, Song } from "@hosanna/workspace-data/types";
import { getPersonalSettings } from "@hosanna/auth";
import { WorkspaceFrame, WorkspaceMain, WorkspaceSurface } from "@hosanna/ui";
import { ConversionResult } from "@hosanna/chordpro";
import {
  AI_LIBRARY_CHANGED_EVENT,
  AI_NAVIGATE_EVENT,
  AI_OPEN_APP_EVENT,
  AI_PRINT_EVENT,
  AiChatDock,
  aiContextBridge,
  performOpenApp,
  resolveHosannaAppOrigin,
  warmHosannaAppOrigin,
  type AiNavigateDetail,
  type AiOpenAppDetail,
  type AiPrintDetail,
} from "@hosanna/logos-ai";
import { AlertCircle } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation, useSearchParams } from "react-router-dom";
import { useRegisterSW } from "virtual:pwa-register/react";
import { BatchActionFloatingBar, ToastContainer, useCan } from "@hosanna/ui";
import {
  buildFolderTree,
  getFolderAncestors,
  getFolderDescendantIds,
} from "../components/explorer";
import { canDropSelectionOnFolderTarget } from "../lib/explorerDrop";
import { computeDisabledMoveFolderIds, getCyclicFolderIds } from "../lib/folderTree";
import { HosannaCommandPalette } from "../components/HosannaCommandPalette";
import {
  ActiveModal,
  AppSidebar,
  ContextMenuState,
  ExplorerAddressBar,
  ExplorerContextMenu,
  ExplorerModals,
  ExplorerToolbar,
  type CollectionToolbarActions,
} from "../components/layout";
import { ProductTourController } from "../components/tour/ProductTourController";
import { useAuth } from "../contexts/AuthContext";
import { usePrint } from "@hosanna/print";
import { useSync } from "../contexts/SyncContext";
import { getDatabase, purgeExpiredTrash } from "@hosanna/workspace-data/db";
import { useAppNavigate } from "../hooks/useAppNavigate";
import { invalidateCollectionsCache, useCollections } from "../hooks/useCollections";
import { useStudioSettings } from "../hooks/usePersonalSettings";
import { useSongImportController } from "../hooks/useSongImportController";
import {
  invalidateSongsCache,
  useFolders,
  useSearchableSongs,
  useSongs,
} from "@hosanna/workspace-data/react";
import { useTrash } from "../hooks/useTrash";
import { writeThemeCookie } from "@hosanna/auth";
import { getAuthAppUrl, redirectToAuthApp } from "@hosanna/auth/client";
import { navigateToAuthAccount, prefetchAuthAccount } from "../lib/authAccountHandoff";
import { downloadHosannaExport, exportSelectionFromDatabase } from "../lib/export/hosannaExport";
import { resolveExplorerCheckboxToggle, resolveExplorerItemClick } from "../lib/explorerSelection";
import { track } from "../lib/posthog";
import { emitOnboardingEvent, getActiveOnboardingWaitFor } from "../lib/tour";
import { StudioLogosProvider } from "../logos/StudioLogosProvider";
import { countMatchingSongs, searchSearchableSongs } from "@hosanna/workspace-data/search";
import { sortSongs, type SongSearchRank, type SongSortBy } from "../lib/songSort";
import { buildSongPath, type SongModeOverride } from "../lib/songOpenMode";
import { deriveView } from "./view";

export const MainLayout: React.FC = () => {
  const { navigate } = useAppNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const { user, logout, organization, organizations, switchOrganization } = useAuth();

  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const view = useMemo(
    () => deriveView(location.pathname, slugPrefix),
    [location.pathname, slugPrefix],
  );

  const { settings, updateSetting } = useStudioSettings();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const isSidebarCollapsed = settings.sidebarCollapsed;
  const setIsSidebarCollapsed = useCallback(
    (v: boolean) => updateSetting("sidebarCollapsed", v),
    [updateSetting],
  );

  const { printSong, printSongs, printFolder, printFolders, printBatch, printCollection } =
    usePrint();

  const { showToast, toasts, removeToast, syncStatus, triggerSyncCheck } = useSync();
  const { granted: canUpdateSong } = useCan("song.update");
  const { granted: canUpdateFolder } = useCan("folder.update");
  const { granted: canDeleteSong } = useCan("song.delete");
  const { granted: canDeleteFolder } = useCan("folder.delete");

  const handleSwitchOrganization = useCallback(
    async (org: Parameters<typeof switchOrganization>[0]) => {
      try {
        await switchOrganization(org);
      } catch (err) {
        showToast({
          type: "error",
          title: t("settings.workspace.switchOrgError", {
            error: (err as { message?: string })?.message || "",
          }),
        });
      }
    },
    [switchOrganization, showToast, t],
  );
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedRefresh() {},
  });

  useEffect(() => {
    if (needRefresh) {
      showToast({
        id: "pwa-update",
        type: "info",
        title: t("layout.newVersionTitle"),
        description: t("layout.newVersionDesc"),
        duration: 0,
        action: {
          label: t("layout.reload"),
          onClick: () => {
            void updateServiceWorker(true);
          },
        },
      });
    }
  }, [needRefresh, showToast, updateServiceWorker, t]);

  useEffect(() => {
    const runTrashVerifier = () => {
      void getDatabase()
        .then(purgeExpiredTrash)
        .catch((err: unknown) => {
          // Swallow errors from a closed/reset IDB connection (e.g. right after
          // logout before the page reloads) so they don't surface as unhandled
          // promise rejections in the console or error-tracking tools.
          console.warn("[MainLayout] purgeExpiredTrash failed:", err);
        });
    };
    runTrashVerifier();
    const interval = setInterval(() => {
      void triggerSyncCheck();
      runTrashVerifier();
    }, 60000);
    return () => clearInterval(interval);
  }, [triggerSyncCheck]);

  const { foldersQuery, createFolder, renameFolder, customizeFolder, moveFolder, deleteFolder } =
    useFolders();

  const { songsQuery, moveSong, deleteSong, updateBatchTags, createSong } = useSongs();

  const { items: trashItems } = useTrash();

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const onLibraryChanged = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void triggerSyncCheck().finally(() => {
          invalidateSongsCache();
          void foldersQuery.refetch();
          void songsQuery.refetch();
        });
      }, 150);
    };
    window.addEventListener(AI_LIBRARY_CHANGED_EVENT, onLibraryChanged);
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener(AI_LIBRARY_CHANGED_EVENT, onLibraryChanged);
    };
  }, [foldersQuery, songsQuery, triggerSyncCheck]);

  const [searchParams, setSearchParams] = useSearchParams();
  const currentFolderId = view === "explorer" ? searchParams.get("id") || null : null;

  const setCurrentFolderId = useCallback(
    (folderId: string | null) => {
      if (view !== "explorer") {
        navigate(
          folderId
            ? `${slugPrefix}/folders?id=${encodeURIComponent(folderId)}`
            : `${slugPrefix}/folders`,
        );
        return;
      }
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (folderId) next.set("id", folderId);
          else next.delete("id");
          return next;
        },
        { replace: false },
      );
    },
    [view, navigate, slugPrefix, setSearchParams],
  );

  const handleSelectFolder = useCallback(
    (folderId: string | null) => {
      setCurrentFolderId(folderId);
      if (folderId) emitOnboardingEvent("folder-opened");
    },
    [setCurrentFolderId],
  );

  const viewMode = settings.viewMode;
  const handleViewModeChange = useCallback(
    (mode: "grid" | "list") => {
      updateSetting("viewMode", mode);
      track("explorer_view_changed", { mode });
      if (view === "settings" || view === "analytics") {
        navigate(`${slugPrefix}/folders`);
      }
    },
    [view, navigate, slugPrefix, updateSetting],
  );

  const density = settings.explorerDensity;
  const openBehavior = settings.explorerOpenBehavior;
  const openSong = useCallback(
    (
      songId: string,
      source: "folders" | "context_menu" | "keyboard" = "folders",
      options?: { mode?: SongModeOverride },
    ) => {
      const mode = options?.mode;
      track("song_opened", {
        source,
        open_mode: openBehavior,
        song_open_mode: mode ?? settings.defaultSongOpenMode,
      });
      navigate(buildSongPath(slugPrefix, songId, mode));
    },
    [navigate, openBehavior, settings.defaultSongOpenMode, slugPrefix],
  );
  const handleDensityChange = useCallback(
    (d: "comfortable" | "compact") => {
      updateSetting("explorerDensity", d);
      track("explorer_density_changed", { density: d });
    },
    [updateSetting],
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [selectedTag, setSelectedTag] = useState<string>("");

  const [sortBy, setSortBy] = useState<SongSortBy>(() => settings.defaultSortBy);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(() => settings.defaultSortOrder);
  const sortTouchedRef = useRef(false);

  useEffect(() => {
    if (sortTouchedRef.current) return;
    setSortBy(settings.defaultSortBy);
    setSortOrder(settings.defaultSortOrder);
  }, [settings.defaultSortBy, settings.defaultSortOrder]);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const openModal = useCallback((modal: ActiveModal) => setActiveModal(modal), []);
  const closeModal = useCallback(() => setActiveModal(null), []);

  const handleSearchChange = useCallback(
    (val: string) => {
      setSearchQuery(val);
      if (view === "settings" || view === "analytics") {
        navigate(`${slugPrefix}/folders`);
      }
    },
    [view, navigate, slugPrefix],
  );

  const handleSortChange = useCallback(
    (sb: SongSortBy, so: "asc" | "desc") => {
      sortTouchedRef.current = true;
      setSortBy(sb);
      setSortOrder(so);
      track("explorer_sort_changed", { sort_by: sb, order: so });
      if (view === "settings" || view === "analytics") {
        navigate(`${slugPrefix}/folders`);
      }
    },
    [view, navigate, slugPrefix],
  );

  const prevPathnameRef = useRef(location.pathname);
  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    const currPath = location.pathname;

    if (prevPath !== currPath) {
      const getDomain = (path: string) => {
        if (path === "/songs" || path.startsWith("/songs/")) return "songs";
        if (path === "/folders" || path.startsWith("/folders/")) return "explorer";
        if (path.startsWith("/settings")) return "settings";
        if (path.startsWith("/analytics")) return "analytics";
        return "other";
      };

      const prevDomain = getDomain(prevPath);
      const currDomain = getDomain(currPath);

      const isSongDomain =
        (prevDomain === "songs" || prevDomain === "explorer") &&
        (currDomain === "songs" || currDomain === "explorer");

      const keepSearch = isSongDomain;

      if (!keepSearch) {
        setSearchQuery("");
        setSelectedKey("");
        setSelectedTag("");
        setActiveModal((curr) => (curr === "filter" ? null : curr));
      }
    }

    prevPathnameRef.current = currPath;
  }, [location.pathname]);

  const allFolders = useMemo(() => foldersQuery.data?.folders || [], [foldersQuery.data?.folders]);
  const allSongs = useMemo(() => songsQuery.data?.songs || [], [songsQuery.data?.songs]);
  const { searchableSongs } = useSearchableSongs(allFolders);

  const searchResult = useMemo(
    () => (searchQuery.trim() ? searchSearchableSongs(searchableSongs, searchQuery) : null),
    [searchableSongs, searchQuery],
  );

  const searchRanks = useMemo(() => {
    if (!searchResult?.hasFreeText) return undefined;
    return new Map<string, SongSearchRank>(
      searchResult.matches.map((match, index) => [match.song.id, { score: match.score, index }]),
    );
  }, [searchResult]);

  const searchMatchesBySongId = useMemo(
    () => new Map(searchResult?.matches.map((match) => [match.song.id, match]) ?? []),
    [searchResult],
  );

  const getFilterMatchCount = useCallback(
    (query: string) => countMatchingSongs(searchableSongs, query),
    [searchableSongs],
  );

  const totalSongs = songsQuery.data?.total || 0;
  const rootSongsCount = foldersQuery.data?.rootSongsCount || 0;
  const rootFoldersCount = foldersQuery.data?.folders?.length || 0;

  const folderTree = useMemo(() => buildFolderTree(allFolders), [allFolders]);
  const cyclicFolderIds = useMemo(() => getCyclicFolderIds(allFolders), [allFolders]);
  const isCurrentFolderCyclic = Boolean(currentFolderId && cyclicFolderIds.has(currentFolderId));
  const currentFolder = useMemo(
    () => allFolders.find((f) => f.id === currentFolderId),
    [allFolders, currentFolderId],
  );

  const descendantFolderIds = useMemo(() => {
    if (currentFolderId === null) {
      return new Set(allFolders.map((f) => f.id));
    }
    return getFolderDescendantIds(currentFolderId, allFolders);
  }, [currentFolderId, allFolders]);

  const getFolderPathString = useCallback(
    (folderId: string | null | undefined): string => {
      const trail = getFolderAncestors(folderId, allFolders);
      return trail.length > 0 ? trail.map((f) => f.name).join(" / ") : t("common.root");
    },
    [allFolders, t],
  );

  const availableTags = useMemo(() => {
    const tagsSet = new Set<string>();
    allSongs.forEach((s) => {
      if (s.tags) s.tags.forEach((t) => tagsSet.add(t));
    });
    return Array.from(tagsSet).sort();
  }, [allSongs]);

  const folderBreadcrumbs = useMemo(
    () => getFolderAncestors(currentFolderId, allFolders),
    [currentFolderId, allFolders],
  );

  const currentSongId = view === "song-editor" ? location.pathname.split("/").pop() : null;
  const currentSong = useMemo(
    () => allSongs.find((s) => s.id === currentSongId),
    [allSongs, currentSongId],
  );

  const songBreadcrumbs = useMemo(
    () => getFolderAncestors(currentSong?.folderId, allFolders),
    [currentSong, allFolders],
  );

  const currentSongFileName = useMemo(() => {
    if (!currentSong) return "";
    const title = currentSong.title || "";
    if (
      title.endsWith(".chordpro") ||
      title.endsWith(".pro") ||
      title.endsWith(".txt") ||
      title.endsWith(".chopro")
    ) {
      return title;
    }
    let ext = ".chordpro";
    if (currentSong.path) {
      const match = currentSong.path.match(/\.[a-z0-9]+$/i);
      if (match) ext = match[0];
    }
    return `${title}${ext}`;
  }, [currentSong]);

  const isSearchingOrFiltering = Boolean(searchQuery.trim());
  const activeFiltersCount = (selectedKey ? 1 : 0) + (selectedTag ? 1 : 0);

  const filteredSubfolders = useMemo(() => {
    let list: Folder[];

    if (!isSearchingOrFiltering) {
      list =
        currentFolderId === null
          ? allFolders.filter((f) => !f.parentId)
          : allFolders.filter((f) => f.parentId === currentFolderId);
    } else {
      const q = searchQuery.toLowerCase().trim();
      list = allFolders.filter((f) => {
        if (f.id === currentFolderId) return false;
        if (cyclicFolderIds.has(f.id)) return false;
        if (currentFolderId !== null && !descendantFolderIds.has(f.id)) {
          return false;
        }
        if (q) {
          return f.name.toLowerCase().includes(q);
        }
        return true;
      });
    }

    return [...list].sort((a, b) => {
      let valA = (a.name || "").toLowerCase();
      let valB = (b.name || "").toLowerCase();

      if (sortBy === "updatedAt") {
        valA = a.createdAt || "";
        valB = b.createdAt || "";
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [
    allFolders,
    currentFolderId,
    cyclicFolderIds,
    descendantFolderIds,
    isSearchingOrFiltering,
    searchQuery,
    sortBy,
    sortOrder,
  ]);

  const filteredFiles = useMemo(() => {
    let list: Song[];

    if (!isSearchingOrFiltering) {
      list = allSongs.filter((s) => {
        if (currentFolderId === null) {
          return !s.folderId;
        }
        return s.folderId === currentFolderId;
      });
    } else {
      const matchedSongIds = new Set(searchResult?.matches.map((match) => match.song.id) ?? []);

      list = allSongs.filter((s) => {
        if (currentFolderId !== null) {
          if (!s.folderId || !descendantFolderIds.has(s.folderId)) {
            return false;
          }
        }

        if (selectedTag && (!s.tags || !s.tags.includes(selectedTag))) return false;

        if (searchQuery.trim() && !matchedSongIds.has(s.id)) {
          return false;
        }

        return true;
      });
    }

    return sortSongs(list, sortBy, sortOrder, searchRanks);
  }, [
    allSongs,
    currentFolderId,
    descendantFolderIds,
    isSearchingOrFiltering,
    searchQuery,
    searchResult,
    searchRanks,
    selectedTag,
    sortBy,
    sortOrder,
  ]);

  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(new Set());
  const [selectedSongIds, setSelectedSongIds] = useState<Set<string>>(new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const canBatchMove =
    (selectedSongIds.size > 0 || selectedFolderIds.size > 0) &&
    (selectedSongIds.size === 0 || canUpdateSong) &&
    (selectedFolderIds.size === 0 || canUpdateFolder);
  const canBatchDelete =
    (selectedSongIds.size > 0 || selectedFolderIds.size > 0) &&
    (selectedSongIds.size === 0 || canDeleteSong) &&
    (selectedFolderIds.size === 0 || canDeleteFolder);

  const viewItems = useMemo(() => {
    const folders = filteredSubfolders.map((f) => ({
      id: f.id,
      type: "folder" as const,
      item: f,
    }));
    const songs = filteredFiles.map((s) => ({
      id: s.id,
      type: "song" as const,
      item: s,
    }));
    return [...folders, ...songs];
  }, [filteredSubfolders, filteredFiles]);

  const toggleFolderSelect = useCallback((id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSongSelect = useCallback((id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedSongIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedFolderIds(new Set());
    setSelectedSongIds(new Set());
    setLastClickedId(null);
  }, []);

  const selectAllInCurrentView = useCallback(() => {
    setSelectedFolderIds(new Set(filteredSubfolders.map((f) => f.id)));
    setSelectedSongIds(new Set(filteredFiles.map((s) => s.id)));
    emitOnboardingEvent("select-all");
  }, [filteredSubfolders, filteredFiles]);

  const [prevFolderIdForSelection, setPrevFolderIdForSelection] = useState(currentFolderId);
  if (currentFolderId !== prevFolderIdForSelection) {
    setPrevFolderIdForSelection(currentFolderId);
    setSelectedFolderIds(new Set());
    setSelectedSongIds(new Set());
    setLastClickedId(null);
  }

  const orderedViewIds = useMemo(() => viewItems.map((v) => v.id), [viewItems]);
  const itemTypeById = useMemo(() => new Map(viewItems.map((v) => [v.id, v.type])), [viewItems]);
  const combinedSelectedIds = useMemo(() => {
    const next = new Set<string>(selectedFolderIds);
    selectedSongIds.forEach((id) => next.add(id));
    return next;
  }, [selectedFolderIds, selectedSongIds]);

  const applyCombinedSelection = useCallback(
    (nextIds: Set<string>, nextLastClickedId: string) => {
      const nextFolders = new Set<string>();
      const nextSongs = new Set<string>();

      nextIds.forEach((itemId) => {
        const type = itemTypeById.get(itemId);
        if (type === "folder") nextFolders.add(itemId);
        else if (type === "song") nextSongs.add(itemId);
        else if (selectedFolderIds.has(itemId)) nextFolders.add(itemId);
        else if (selectedSongIds.has(itemId)) nextSongs.add(itemId);
      });

      setSelectedFolderIds(nextFolders);
      setSelectedSongIds(nextSongs);
      setLastClickedId(nextLastClickedId);
      emitOnboardingEvent("items-selected");
    },
    [itemTypeById, selectedFolderIds, selectedSongIds],
  );

  const handleItemClick = useCallback(
    (e: React.MouseEvent, id: string, type: "folder" | "song") => {
      e.stopPropagation();

      const outcome = resolveExplorerItemClick({
        id,
        orderedIds: orderedViewIds,
        selectedIds: combinedSelectedIds,
        lastClickedId,
        openBehavior,
        ctrlOrMeta: e.ctrlKey || e.metaKey,
        shiftKey: e.shiftKey,
      });

      if (outcome.type === "open") {
        if (type === "folder") handleSelectFolder(id);
        else openSong(id, "folders");
        return;
      }

      applyCombinedSelection(outcome.selectedIds, outcome.lastClickedId);
    },
    [
      orderedViewIds,
      combinedSelectedIds,
      lastClickedId,
      openBehavior,
      handleSelectFolder,
      openSong,
      applyCombinedSelection,
    ],
  );

  const handleItemCheckboxToggle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
      const { selectedIds: nextIds, lastClickedId: nextLast } = resolveExplorerCheckboxToggle({
        id,
        orderedIds: orderedViewIds,
        selectedIds: combinedSelectedIds,
        lastClickedId,
        shiftKey: e.shiftKey,
      });
      applyCombinedSelection(nextIds, nextLast);
    },
    [orderedViewIds, combinedSelectedIds, lastClickedId, applyCombinedSelection],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const [selectionBox, setSelectionBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const isMouseDownRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const marqueeActiveRef = useRef(false);
  const initialSelectionRef = useRef<{
    folders: Set<string>;
    songs: Set<string>;
  }>({
    folders: new Set(),
    songs: new Set(),
  });

  const handleWorkspaceMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;

      const target = e.target as HTMLElement;
      if (target.closest('button, input, a, [role="dialog"], [data-item-id]')) {
        return;
      }

      const isAdditive = e.ctrlKey || e.metaKey;

      isMouseDownRef.current = true;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      marqueeActiveRef.current = false;

      if (!isAdditive) {
        clearSelection();
        initialSelectionRef.current = { folders: new Set(), songs: new Set() };
      } else {
        initialSelectionRef.current = {
          folders: new Set(selectedFolderIds),
          songs: new Set(selectedSongIds),
        };
      }
    },
    [selectedFolderIds, selectedSongIds, clearSelection],
  );

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isMouseDownRef.current || !startPosRef.current || !containerRef.current) return;

      const startX = startPosRef.current.x;
      const startY = startPosRef.current.y;
      const currentX = e.clientX;
      const currentY = e.clientY;

      const left = Math.min(startX, currentX);
      const top = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      if (width > 4 || height > 4) {
        marqueeActiveRef.current = true;
        setSelectionBox({ x: left, y: top, width, height });

        const itemEls = containerRef.current.querySelectorAll<HTMLElement>("[data-item-id]");
        const nextFolders = new Set(initialSelectionRef.current.folders);
        const nextSongs = new Set(initialSelectionRef.current.songs);

        itemEls.forEach((el) => {
          const id = el.getAttribute("data-item-id");
          const type = el.getAttribute("data-item-type") as "folder" | "song";
          if (!id || !type) return;

          const rect = el.getBoundingClientRect();
          const intersects = !(
            rect.right < left ||
            rect.left > left + width ||
            rect.bottom < top ||
            rect.top > top + height
          );

          if (intersects) {
            if (type === "folder") nextFolders.add(id);
            else nextSongs.add(id);
          }
        });

        setSelectedFolderIds(nextFolders);
        setSelectedSongIds(nextSongs);
      }
    };

    const handleMouseUp = () => {
      if (isMouseDownRef.current) {
        const usedMarquee = marqueeActiveRef.current;
        isMouseDownRef.current = false;
        startPosRef.current = null;
        marqueeActiveRef.current = false;
        setSelectionBox(null);
        if (usedMarquee) emitOnboardingEvent("items-selected");
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const totalSelectedCount = selectedFolderIds.size + selectedSongIds.size;
  const selectedFolderObjects = useMemo(
    () => allFolders.filter((f) => selectedFolderIds.has(f.id)),
    [allFolders, selectedFolderIds],
  );

  const disabledFolderIdsForBatchMove = useMemo(
    () => computeDisabledMoveFolderIds(selectedFolderIds, allFolders),
    [selectedFolderIds, allFolders],
  );

  const canDropOnFolderTarget = useCallback(
    (targetFolderId: string | null) =>
      canBatchMove &&
      canDropSelectionOnFolderTarget(
        { folderIds: selectedFolderIds, songIds: selectedSongIds },
        targetFolderId,
        allFolders,
        allSongs,
      ),
    [canBatchMove, selectedFolderIds, selectedSongIds, allFolders, allSongs],
  );

  const [renameTarget, setRenameTarget] = useState<Folder | null>(null);
  const [customizeTarget, setCustomizeTarget] = useState<Folder | null>(null);
  const [moveFolderTarget, setMoveFolderTarget] = useState<Folder | null>(null);
  const [targetParentFolderId, setTargetParentFolderId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Folder | null>(null);
  const [deleteAcao, setDeleteAcao] = useState<"move_to_root" | "delete_songs">("move_to_root");
  const [confirmFolderName, setConfirmFolderName] = useState("");

  const [moveSongTarget, setMoveSongTarget] = useState<Song | null>(null);
  const [targetSongFolderId, setTargetSongFolderId] = useState<string | null>(null);
  const [deleteSongTarget, setDeleteSongTarget] = useState<Song | null>(null);

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportSelection = useCallback(
    async (selection: {
      folderIds?: Iterable<string>;
      songIds?: Iterable<string>;
      collectionIds?: Iterable<string>;
    }) => {
      const db = await getDatabase();
      const doc = exportSelectionFromDatabase(db, {
        selectedFolderIds: selection.folderIds,
        selectedSongIds: selection.songIds,
        selectedCollectionIds: selection.collectionIds,
        orgId: organization?.id,
      });
      downloadHosannaExport(doc);
      showToast(
        t("modals.hosannaExportImport.exportSuccessToast", {
          songs: doc.songs.length,
        }),
        "success",
      );
    },
    [organization?.id, showToast, t],
  );

  const { handleFiles: processAndUploadFiles, modal: songImportModal } = useSongImportController({
    folderId: currentFolderId,
    resolveFolderName: () => (currentFolder ? currentFolder.name : t("layout.rootDirectory")),
    onImported: async () => {
      invalidateSongsCache();
      invalidateCollectionsCache();
      await Promise.all([songsQuery.refetch(), foldersQuery.refetch()]);
    },
  });

  const handleIncomingFiles = useCallback(
    async (files: File[]) => {
      await processAndUploadFiles(files);
    },
    [processAndUploadFiles],
  );
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isInternalDragActive, setIsInternalDragActive] = useState(false);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(null);
  const [navigationDropTarget, setNavigationDropTarget] = useState<
    { kind: "folder"; folderId: string } | { kind: "root" } | null
  >(null);
  const { collections, createCollection, addSongsToCollection, getCollectionSongs } =
    useCollections();

  useEffect(() => {
    const onNavigate = (ev: Event) => {
      const detail = (ev as CustomEvent<AiNavigateDetail>).detail;
      if (!detail?.kind) return;
      const id = detail.id ?? undefined;
      switch (detail.kind) {
        case "song":
          if (id) navigate(`${slugPrefix}/songs/${id}`);
          break;
        case "collection":
          if (id) navigate(`${slugPrefix}/collections/${id}`);
          break;
        case "folder":
          navigate(
            id ? `${slugPrefix}/folders?id=${encodeURIComponent(id)}` : `${slugPrefix}/folders`,
          );
          break;
        case "songs":
          navigate(`${slugPrefix}/songs`);
          break;
        case "folders":
          navigate(`${slugPrefix}/folders`);
          break;
        case "collections":
          navigate(`${slugPrefix}/collections`);
          break;
        case "trash":
          navigate(`${slugPrefix}/trash`);
          break;
        case "settings":
          navigate(`${slugPrefix}/settings`);
          break;
        case "route":
          if (detail.route) {
            const path = detail.route.startsWith("/") ? detail.route : `/${detail.route}`;
            navigate(path.startsWith(slugPrefix) || !slugPrefix ? path : `${slugPrefix}${path}`);
          }
          break;
        default:
          break;
      }
    };

    const onPrint = (ev: Event) => {
      const detail = (ev as CustomEvent<AiPrintDetail>).detail;
      if (!detail?.kind || !detail.ids?.length) return;
      const options = detail.options as Parameters<typeof printSong>[1];
      const songs = songsQuery.data?.songs ?? [];
      const folders = foldersQuery.data?.folders ?? [];

      void (async () => {
        try {
          if (detail.kind === "song") {
            const matched = detail.ids
              .map((sid) => songs.find((s) => s.id === sid))
              .filter(Boolean) as Song[];
            if (!matched.length) return;
            if (matched.length === 1) printSong(matched[0], options);
            else printSongs(matched, detail.title, options);
            return;
          }
          if (detail.kind === "folder") {
            const folder = folders.find((f) => f.id === detail.ids[0]);
            if (!folder) return;
            const folderSongs = songs.filter((s) => s.folderId === folder.id);
            printFolder(folder, folderSongs, options);
            return;
          }
          if (detail.kind === "collection") {
            const collection = collections.find((c) => c.id === detail.ids[0]);
            if (!collection) return;
            const collectionSongs = await getCollectionSongs(collection.id);
            printCollection(collection, collectionSongs, options);
            return;
          }
        } catch (err) {
          console.warn("[MainLayout] AI print failed:", err);
          showToast({
            type: "error",
            title: t("ai.chat.confirmError"),
          });
        }
      })();
    };

    const onOpenApp = (ev: Event) => {
      const detail = (ev as CustomEvent<AiOpenAppDetail>).detail;
      if (!detail?.app) return;

      const app = detail.app.trim().toLowerCase();
      // Same smoothness as the sidebar Account handoff (theme + warm + returnUrl).
      if ((detail.openIn ?? "same") !== "new" && app === "auth") {
        navigateToAuthAccount({ path: detail.path || "/account" });
        return;
      }

      performOpenApp(detail, {
        resolveOrigin: (id) =>
          resolveHosannaAppOrigin(id, {
            overrides: {
              auth: getAuthAppUrl(),
              studio: typeof window !== "undefined" ? window.location.origin : undefined,
              saas: "https://hosanna.live",
            },
          }),
        navigateSameOrigin: (path) => navigate(path),
        prepareCrossOriginNavigate: ({ url }) => {
          writeThemeCookie(getPersonalSettings().theme);
          return url;
        },
      });
    };

    // Keep auth warm while Logos is available so open_app feels like the Account link.
    prefetchAuthAccount();
    warmHosannaAppOrigin(getAuthAppUrl());

    window.addEventListener(AI_NAVIGATE_EVENT, onNavigate);
    window.addEventListener(AI_PRINT_EVENT, onPrint);
    window.addEventListener(AI_OPEN_APP_EVENT, onOpenApp);
    return () => {
      window.removeEventListener(AI_NAVIGATE_EVENT, onNavigate);
      window.removeEventListener(AI_PRINT_EVENT, onPrint);
      window.removeEventListener(AI_OPEN_APP_EVENT, onOpenApp);
    };
  }, [
    collections,
    foldersQuery.data?.folders,
    getCollectionSongs,
    navigate,
    printCollection,
    printFolder,
    printSong,
    printSongs,
    showToast,
    slugPrefix,
    songsQuery.data?.songs,
    t,
  ]);

  const currentCollectionId =
    view === "collection-detail" ? location.pathname.split("/").pop() : null;
  const currentCollection = useMemo(
    () => collections.find((c) => c.id === currentCollectionId),
    [collections, currentCollectionId],
  );
  const [collectionToolbarActions, setCollectionToolbarActions] =
    useState<CollectionToolbarActions | null>(null);

  const [prevViewForToolbar, setPrevViewForToolbar] = useState(view);
  const [prevCollectionIdForToolbar, setPrevCollectionIdForToolbar] = useState(currentCollectionId);
  if (view !== prevViewForToolbar || currentCollectionId !== prevCollectionIdForToolbar) {
    setPrevViewForToolbar(view);
    setPrevCollectionIdForToolbar(currentCollectionId);
    if (view !== "collection-detail") {
      setCollectionToolbarActions(null);
    }
  }

  useEffect(() => {
    aiContextBridge.setExplorer({
      folderId: currentFolderId,
      collectionId: currentCollectionId ?? null,
      selectedSongIds: Array.from(selectedSongIds).slice(0, 50),
      selectedFolderIds: Array.from(selectedFolderIds).slice(0, 50),
    });
    return () => {
      aiContextBridge.setExplorer(null);
    };
  }, [currentFolderId, currentCollectionId, selectedSongIds, selectedFolderIds]);
  const [addToCollectionTarget, setAddToCollectionTarget] = useState<Song | null>(null);

  const handleCreateCollectionSubmit = useCallback(
    async (data: {
      name: string;
      description?: string | null;
      color?: string;
      icon?: string;
      image?: string | null;
    }) => {
      await createCollection(data);
      closeModal();
      emitOnboardingEvent("collection-created");
    },
    [createCollection, closeModal],
  );

  const handleAddToCollectionConfirm = useCallback(
    async (collectionId: string) => {
      const songIdsToAdd = addToCollectionTarget
        ? [addToCollectionTarget.id]
        : Array.from(selectedSongIds);
      if (songIdsToAdd.length === 0) return;
      await addSongsToCollection(collectionId, songIdsToAdd);
      setAddToCollectionTarget(null);
      closeModal();
      emitOnboardingEvent("songs-added-to-collection");
    },
    [addToCollectionTarget, selectedSongIds, addSongsToCollection, closeModal],
  );

  const [prevExpandedFolderId, setPrevExpandedFolderId] = useState(currentFolderId);
  const [prevExpandedAllFolders, setPrevExpandedAllFolders] = useState(allFolders);
  if (currentFolderId !== prevExpandedFolderId || allFolders !== prevExpandedAllFolders) {
    setPrevExpandedFolderId(currentFolderId);
    setPrevExpandedAllFolders(allFolders);
    if (currentFolderId && allFolders.length > 0) {
      setExpandedFolderIds((prev) => {
        const next = new Set(prev);
        const visited = new Set<string>();
        let curr = allFolders.find((f) => f.id === currentFolderId);
        while (curr && !visited.has(curr.id)) {
          visited.add(curr.id);
          next.add(curr.id);
          if (!curr.parentId) break;
          curr = allFolders.find((f) => f.id === curr?.parentId);
        }
        return next;
      });
    }
  }

  const toggleExpand = useCallback((id: string) => {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, type: "folder" | "song", item: Folder | Song) => {
      e.preventDefault();
      e.stopPropagation();

      const isAlreadySelected =
        type === "folder" ? selectedFolderIds.has(item.id) : selectedSongIds.has(item.id);

      if (!isAlreadySelected) {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          if (type === "folder") {
            setSelectedFolderIds(new Set([item.id]));
            setSelectedSongIds(new Set());
          } else {
            setSelectedFolderIds(new Set());
            setSelectedSongIds(new Set([item.id]));
          }
          setLastClickedId(item.id);
        } else {
          if (type === "folder") toggleFolderSelect(item.id);
          else toggleSongSelect(item.id);
          setLastClickedId(item.id);
        }
      }

      const x = Math.min(e.clientX, window.innerWidth - 240);
      const y = Math.min(e.clientY, window.innerHeight - 280);

      setContextMenu({ x, y, type, item });
      requestAnimationFrame(() => {
        emitOnboardingEvent("context-menu-opened");
      });
    },
    [selectedFolderIds, selectedSongIds, toggleFolderSelect, toggleSongSelect],
  );

  const handleCanvasContextMenu = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-item-id]")) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const x = Math.min(e.clientX, window.innerWidth - 240);
    const y = Math.min(e.clientY, window.innerHeight - 300);

    setContextMenu({ x, y, type: "canvas", item: null });
  }, []);

  useEffect(() => {
    const handleCloseMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      // Keep the menu open when interacting with it or the tour popover —
      // otherwise tour re-paints / skip clicks dismiss the menu and clear the
      // path to "Add to collection".
      if (
        target?.closest?.(
          "[data-tour='explorer-context-menu'], .hosana-interactive-tour, .driver-popover",
        )
      ) {
        return;
      }
      setContextMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        clearSelection();
        return;
      }

      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        if (view !== "explorer") return;
        e.preventDefault();
        selectAllInCurrentView();
        return;
      }

      if (view === "collections") return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (totalSelectedCount === 0) return;
        e.preventDefault();

        if (totalSelectedCount === 1) {
          if (selectedFolderIds.size === 1) {
            const folder = allFolders.find((f) => f.id === Array.from(selectedFolderIds)[0]);
            if (folder) setDeleteTarget(folder);
          } else {
            const song = allSongs.find((s) => s.id === Array.from(selectedSongIds)[0]);
            if (song) setDeleteSongTarget(song);
          }
        } else {
          openModal("batch-delete");
        }
        return;
      }

      if (e.key === "Enter") {
        if (target.closest("button, a, [role='button'], [role='checkbox'], [role='menuitem']")) {
          return;
        }
        if (totalSelectedCount !== 1) return;
        if (selectedFolderIds.size === 1) {
          handleSelectFolder(Array.from(selectedFolderIds)[0]);
        } else if (selectedSongIds.size === 1) {
          openSong(Array.from(selectedSongIds)[0], "keyboard");
        }
      }
    };

    window.addEventListener("click", handleCloseMenu);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("click", handleCloseMenu);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    totalSelectedCount,
    selectedFolderIds,
    selectedSongIds,
    allFolders,
    allSongs,
    view,
    clearSelection,
    selectAllInCurrentView,
    handleSelectFolder,
    openSong,
    openModal,
  ]);

  const handleCreateFolderSubmit = async (name: string) => {
    await createFolder({ name, parentId: currentFolderId });
    closeModal();
    emitOnboardingEvent("folder-created");
  };

  const handleRenameFolderSubmit = async (name: string) => {
    if (!renameTarget) return;
    await renameFolder({
      id: renameTarget.id,
      name,
      updatedAt: renameTarget.updatedAt!,
    });
    setRenameTarget(null);
  };

  const handleCustomizeFolderSubmit = async (color: string, icon: string) => {
    if (!customizeTarget) return;
    await customizeFolder({
      id: customizeTarget.id,
      color,
      icon,
      updatedAt: customizeTarget.updatedAt!,
    });
    setCustomizeTarget(null);
  };

  const handleMoveFolderSubmit = async () => {
    if (!moveFolderTarget) return;
    await moveFolder({
      id: moveFolderTarget.id,
      parentId: targetParentFolderId,
      updatedAt: moveFolderTarget.updatedAt!,
    });
    setMoveFolderTarget(null);
    emitOnboardingEvent("folder-moved");
  };

  const handleDeleteFolderSubmit = async () => {
    if (!deleteTarget) return;
    if (deleteAcao === "delete_songs" && confirmFolderName.trim() !== deleteTarget.name.trim()) {
      showToast(t("layout.folderNameMismatch"), "error");
      return;
    }
    await deleteFolder({ id: deleteTarget.id, action: deleteAcao });
    if (currentFolderId === deleteTarget.id) {
      setCurrentFolderId(null);
    }
    setDeleteTarget(null);
    setConfirmFolderName("");
    setDeleteAcao("move_to_root");
  };

  const handleCreateSongSubmit = async (data: {
    title: string;
    artist: string;
    folderId: string | null;
    tags: string[];
  }) => {
    const song = await createSong({
      title: data.title,
      artist: data.artist,
      folderId: data.folderId,
      content: `{title: ${data.title}}\n{artist: ${data.artist}}\n\n[G] Exemplo de tom e cifra...`,
      tags: data.tags,
    });
    closeModal();
    emitOnboardingEvent("song-created");
    if (getActiveOnboardingWaitFor() !== "song-created") {
      navigate(buildSongPath(slugPrefix, song.id, "edit"));
    }
  };

  const handleCifraClubSubmit = async (
    chordpro: ConversionResult,
    artist: string,
    title: string,
  ) => {
    const song = await createSong({
      title,
      artist,
      folderId: currentFolderId,
      content: `{title: ${title}}\n{artist: ${artist}}\n\n${chordpro.chordpro}`,
      tags: ["Imported"],
    });
    await Promise.all([songsQuery.refetch(), foldersQuery.refetch()]);
    closeModal();
    emitOnboardingEvent("song-created");
    if (getActiveOnboardingWaitFor() !== "song-created") {
      navigate(buildSongPath(slugPrefix, song.id, "edit"));
    }
  };

  const handleDeleteSongSubmit = async () => {
    if (!deleteSongTarget) return;
    await deleteSong(deleteSongTarget.id);
    setDeleteSongTarget(null);
  };

  const handleBatchMoveConfirm = useCallback(
    async (targetFolderId: string | null) => {
      const folderList = Array.from(selectedFolderIds);
      const songList = Array.from(selectedSongIds);
      if (folderList.length === 0 && songList.length === 0) return;
      if (targetFolderId && disabledFolderIdsForBatchMove.has(targetFolderId)) return;

      try {
        let movedFolders = 0;
        let movedSongs = 0;
        for (const fId of folderList) {
          const f = allFolders.find((x) => x.id === fId);
          if (!f || (f.parentId ?? null) === targetFolderId) continue;
          await moveFolder(
            {
              id: fId,
              parentId: targetFolderId,
              updatedAt: f.updatedAt!,
            },
            { silent: true },
          );
          movedFolders++;
        }
        for (const sId of songList) {
          const s = allSongs.find((x) => x.id === sId);
          if (!s || (s.folderId ?? null) === targetFolderId) continue;
          await moveSong(
            {
              id: sId,
              folderId: targetFolderId,
              updatedAt: s.updatedAt,
            },
            { silent: true },
          );
          movedSongs++;
        }

        if (movedFolders + movedSongs === 0) return;

        if (movedSongs > 0 && movedFolders === 0) {
          showToast(
            movedSongs === 1
              ? t("workspaceData.hooks.songs.moved")
              : t("workspaceData.hooks.songs.movedMany", { count: movedSongs }),
            "success",
          );
        } else if (movedSongs === 0 && movedFolders === 1) {
          showToast(t("workspaceData.hooks.folders.moved"), "success");
        } else if (movedFolders + movedSongs > 0) {
          showToast(
            t("layout.movedItems", {
              count: movedFolders + movedSongs,
            }),
            "success",
          );
        }
        clearSelection();
      } catch (error) {
        showToast(t("layout.moveError"), "error");
        throw error;
      }
    },
    [
      selectedFolderIds,
      selectedSongIds,
      allFolders,
      allSongs,
      disabledFolderIdsForBatchMove,
      moveFolder,
      moveSong,
      showToast,
      clearSelection,
      t,
    ],
  );

  const handleBatchDeleteConfirm = async (folderAction: "move_to_root" | "delete_songs") => {
    const folderList = Array.from(selectedFolderIds);
    const songList = Array.from(selectedSongIds);

    for (const fId of folderList) {
      await deleteFolder({ id: fId, action: folderAction });
    }
    for (const sId of songList) {
      await deleteSong(sId);
    }

    showToast(t("layout.deletedItems", { count: folderList.length + songList.length }), "success");
    clearSelection();
  };

  const handleBatchTagConfirm = async (tags: string[], mode: "append" | "replace" | "remove") => {
    const songList = Array.from(selectedSongIds);
    if (songList.length === 0) return;
    await updateBatchTags({ songIds: songList, tags, mode });
    clearSelection();
  };

  const handleChordProFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await handleIncomingFiles(Array.from(files));
    }
    if (e.target) e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInternalDragActive) {
      setNavigationDropTarget(null);
      return;
    }
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);

    if (isInternalDragActive) {
      setIsInternalDragActive(false);
      return;
    }

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await handleIncomingFiles(Array.from(files));
    }
  };

  const handleItemDragStart = useCallback(
    (e: React.DragEvent, id: string, type: "folder" | "song") => {
      const isSelected = type === "folder" ? selectedFolderIds.has(id) : selectedSongIds.has(id);

      if (!isSelected) {
        if (type === "folder") {
          setSelectedFolderIds(new Set([id]));
          setSelectedSongIds(new Set());
        } else {
          setSelectedFolderIds(new Set());
          setSelectedSongIds(new Set([id]));
        }
        setLastClickedId(id);
      }

      const willFolders =
        !isSelected && type === "folder"
          ? new Set([id])
          : isSelected
            ? selectedFolderIds
            : type === "folder"
              ? new Set([...selectedFolderIds, id])
              : selectedFolderIds;
      const willSongs =
        !isSelected && type === "song"
          ? new Set([id])
          : isSelected
            ? selectedSongIds
            : type === "song"
              ? new Set([...selectedSongIds, id])
              : selectedSongIds;
      const totalDragging = willFolders.size + willSongs.size;

      if (totalDragging > 1) {
        const ghost = document.createElement("div");
        ghost.style.cssText = [
          "position:fixed",
          "top:-2000px",
          "left:-2000px",
          "width:150px",
          "height:60px",
          "pointer-events:none",
          "z-index:9999",
        ].join(";");

        const stackCount = Math.min(totalDragging, 3);
        for (let i = stackCount - 1; i >= 0; i--) {
          const card = document.createElement("div");
          const rotation = (i - Math.floor(stackCount / 2)) * 4;
          const yOffset = i * -3;
          card.style.cssText = [
            "position:absolute",
            "width:140px",
            "height:44px",
            "background:white",
            "border:2px solid rgba(2,132,199,0.6)",
            "border-radius:14px",
            "box-shadow:0 4px 16px rgba(0,0,0,0.18)",
            "display:flex",
            "align-items:center",
            "justify-content:center",
            `transform:rotate(${rotation}deg) translateY(${yOffset}px)`,
            "font-size:12px",
            "font-weight:800",
            "color:#0284c7",
            "letter-spacing:0.05em",
            "font-family:system-ui,sans-serif",
            `top:${(stackCount - 1 - i) * 3}px`,
            "left:0",
          ].join(";");
          if (i === 0) {
            card.textContent = t("layout.dragItems", { count: totalDragging });
          }
          ghost.appendChild(card);
        }

        document.body.appendChild(ghost);
        e.dataTransfer.setDragImage(ghost, 70, 22);
        requestAnimationFrame(() => {
          if (document.body.contains(ghost)) document.body.removeChild(ghost);
        });
      }

      setIsInternalDragActive(true);
      setNavigationDropTarget(null);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("application/x-app-internal-drag", "true");
    },
    [selectedFolderIds, selectedSongIds, t],
  );

  const handleItemDragEnd = useCallback(() => {
    setIsInternalDragActive(false);
    setDropTargetFolderId(null);
    setNavigationDropTarget(null);
  }, []);

  const handleFolderDragOver = useCallback(
    (e: React.DragEvent, folderId: string) => {
      if (!isInternalDragActive) return;
      e.preventDefault();
      e.stopPropagation();

      if (!canDropOnFolderTarget(folderId)) {
        e.dataTransfer.dropEffect = "none";
        setDropTargetFolderId((prev) => (prev === folderId ? null : prev));
        return;
      }
      e.dataTransfer.dropEffect = "move";
      setDropTargetFolderId(folderId);
    },
    [isInternalDragActive, canDropOnFolderTarget],
  );

  const handleFolderDragLeave = useCallback((e: React.DragEvent, folderId: string) => {
    e.stopPropagation();
    setDropTargetFolderId((prev) => (prev === folderId ? null : prev));
  }, []);

  const handleFolderDrop = useCallback(
    async (e: React.DragEvent, folderId: string) => {
      e.preventDefault();
      e.stopPropagation();
      const wasInternalDrag = isInternalDragActive;
      setDropTargetFolderId(null);
      setNavigationDropTarget(null);
      setIsInternalDragActive(false);

      if (!wasInternalDrag || !canDropOnFolderTarget(folderId)) return;

      await handleBatchMoveConfirm(folderId);
    },
    [isInternalDragActive, canDropOnFolderTarget, handleBatchMoveConfirm],
  );

  const handleNavigationDragOver = useCallback(
    (e: React.DragEvent, targetFolderId: string | null) => {
      if (!isInternalDragActive) return;
      e.preventDefault();
      e.stopPropagation();

      if (!canDropOnFolderTarget(targetFolderId)) {
        e.dataTransfer.dropEffect = "none";
        setNavigationDropTarget(null);
        return;
      }
      e.dataTransfer.dropEffect = "move";
      setNavigationDropTarget(
        targetFolderId === null ? { kind: "root" } : { kind: "folder", folderId: targetFolderId },
      );
    },
    [isInternalDragActive, canDropOnFolderTarget],
  );

  const handleNavigationDragLeave = useCallback(
    (e: React.DragEvent, targetFolderId: string | null) => {
      e.stopPropagation();
      const relatedTarget = e.relatedTarget as Node | null;
      if (relatedTarget && e.currentTarget.contains(relatedTarget)) return;
      setNavigationDropTarget((prev) => {
        if (!prev) return prev;
        if (targetFolderId === null) return prev.kind === "root" ? null : prev;
        return prev.kind === "folder" && prev.folderId === targetFolderId ? null : prev;
      });
    },
    [],
  );

  const handleNavigationDrop = useCallback(
    async (e: React.DragEvent, targetFolderId: string | null) => {
      e.preventDefault();
      e.stopPropagation();
      const wasInternalDrag = isInternalDragActive;
      setNavigationDropTarget(null);
      setDropTargetFolderId(null);
      setIsInternalDragActive(false);

      if (!wasInternalDrag || !canDropOnFolderTarget(targetFolderId)) return;

      await handleBatchMoveConfirm(targetFolderId);
    },
    [isInternalDragActive, canDropOnFolderTarget, handleBatchMoveConfirm],
  );

  const totalItemsCount = filteredSubfolders.length + filteredFiles.length;

  const layoutContent = (
    <>
      <WorkspaceFrame>
        <AppSidebar
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
          isSidebarCollapsed={isSidebarCollapsed}
          setIsSidebarCollapsed={setIsSidebarCollapsed}
          organization={organization}
          organizations={organizations}
          onSwitchOrganization={handleSwitchOrganization}
          slugPrefix={slugPrefix}
          view={view}
          currentFolderId={currentFolderId}
          rootSongsCount={rootSongsCount}
          rootFoldersCount={rootFoldersCount}
          totalSongs={totalSongs}
          totalCollections={collections.length}
          trashCount={trashItems.length}
          allFolders={allFolders}
          folderTree={folderTree}
          expandedFolderIds={expandedFolderIds}
          showFolderTree={settings.showFolderTree}
          user={user}
          onSelectFolder={handleSelectFolder}
          onOpenSong={(songId, mode) => openSong(songId, "context_menu", { mode })}
          onContextMenu={handleContextMenu}
          toggleExpand={toggleExpand}
          navigate={navigate}
          logout={logout}
          isInternalDragActive={isInternalDragActive}
          canDropOnNavigation={isInternalDragActive && canBatchMove}
          navigationDropTargetFolderId={
            navigationDropTarget?.kind === "folder" ? navigationDropTarget.folderId : null
          }
          dragDisabledFolderIds={disabledFolderIdsForBatchMove}
          onNavigationDragOver={handleNavigationDragOver}
          onNavigationDragLeave={handleNavigationDragLeave}
          onNavigationDrop={handleNavigationDrop}
        />

        <WorkspaceMain>
          <input
            type="file"
            ref={fileInputRef}
            multiple
            accept=".pro,.chordpro,.txt,.chopro,.sbpbackup,.json,.pdf,.png,.jpg,.jpeg,.webp"
            onChange={handleChordProFileUpload}
            className="hidden"
          />

          <WorkspaceSurface role="main">
            <ExplorerAddressBar
              view={view}
              isSidebarOpen={isSidebarOpen}
              setIsSidebarOpen={setIsSidebarOpen}
              currentFolder={currentFolder}
              currentFolderId={currentFolderId}
              slugPrefix={slugPrefix}
              folderBreadcrumbs={folderBreadcrumbs}
              songBreadcrumbs={songBreadcrumbs}
              currentSong={currentSong}
              currentSongFileName={currentSongFileName}
              currentCollection={currentCollection}
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onSelectFolder={handleSelectFolder}
              onNavigateBack={() => {
                if (view === "explorer") {
                  handleSelectFolder(currentFolder?.parentId || null);
                } else {
                  navigate(-1);
                }
              }}
              navigate={navigate}
              onOpenModal={openModal}
              isInternalDragActive={isInternalDragActive}
              canDropOnNavigation={isInternalDragActive && canBatchMove}
              navigationDropTargetFolderId={
                navigationDropTarget?.kind === "folder" ? navigationDropTarget.folderId : null
              }
              navigationDropTargetIsRoot={navigationDropTarget?.kind === "root"}
              dragDisabledFolderIds={disabledFolderIdsForBatchMove}
              onNavigationDragOver={handleNavigationDragOver}
              onNavigationDragLeave={handleNavigationDragLeave}
              onNavigationDrop={handleNavigationDrop}
            />

            <ExplorerToolbar
              view={view}
              activeFiltersCount={activeFiltersCount}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
              viewMode={viewMode}
              onViewModeChange={handleViewModeChange}
              density={density}
              onDensityChange={handleDensityChange}
              onOpenFilterPanel={() => openModal("filter")}
              collectionActions={collectionToolbarActions}
            />

            {syncStatus === "org_required" && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-amber-500/25 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>{t("misc.syncStatus.orgRequiredBanner")}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {organizations.map((org) => (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => void handleSwitchOrganization(org)}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/20 hover:bg-amber-500/30 text-amber-950 dark:text-amber-100 transition-colors cursor-pointer"
                    >
                      {org.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      redirectToAuthApp("/home", {
                        returnUrl: typeof window !== "undefined" ? window.location.href : undefined,
                      })
                    }
                    className="px-3 py-1 rounded-md text-xs font-medium bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer"
                  >
                    {t("misc.syncStatus.selectOrganizationBtn")}
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 flex flex-col relative bg-m3-bg overflow-hidden">
              <Outlet
                context={{
                  filteredSubfolders,
                  filteredFiles,
                  viewMode,
                  density,
                  openBehavior,
                  setDensity: handleDensityChange,
                  isSearchingOrFiltering,
                  currentFolder,
                  isCurrentFolderCyclic,
                  searchQuery,
                  handleItemClick,
                  handleItemCheckboxToggle,
                  handleSelectFolder,
                  openSong,
                  selectAllInCurrentView,
                  handleContextMenu,
                  getFolderPathString,
                  selectedFolderIds,
                  setSelectedFolderIds,
                  selectedSongIds,
                  setSelectedSongIds,
                  foldersQuery,
                  songsQuery,
                  openModal,
                  closeModal,
                  activeModal,
                  setMoveSongTarget,
                  setDeleteSongTarget,
                  clearSelection,
                  setIsCreateSongModalOpen: (open: boolean) =>
                    open ? openModal("create-song") : closeModal(),
                  fileInputRef,
                  sortBy,
                  sortOrder,
                  hideHeader: true,
                  selectedKey,
                  selectedTag,
                  searchMatchesBySongId,
                  setCollectionToolbarActions,
                  containerRef,
                  handleWorkspaceMouseDown,
                  handleCanvasContextMenu,
                  handleDragOver,
                  handleDragLeave,
                  handleDrop,
                  handleIncomingFiles,
                  isDraggingOver,
                  totalItemsCount,
                  currentFolderId,
                  selectionBox,
                  isInternalDragActive,
                  dropTargetFolderId,
                  dragDisabledFolderIds: disabledFolderIdsForBatchMove,
                  handleItemDragStart,
                  handleItemDragEnd,
                  handleFolderDragOver,
                  handleFolderDragLeave,
                  handleFolderDrop,
                }}
              />
            </div>

            {view === "explorer" && (
              <div className="h-10 bg-m3-sidebar/40 border-t border-m3-border px-6 flex items-center justify-between text-caption select-none">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-m3-primary shadow-sm" />
                    {currentFolder ? `/${currentFolder.name}` : t("layout.rootLocation")}
                  </span>
                </div>
                <div className="flex items-center gap-6">
                  <span>
                    {t("layout.statusFolders", {
                      count: filteredSubfolders.length,
                    })}
                  </span>
                  <span>{t("layout.statusFiles", { count: filteredFiles.length })}</span>
                  <span className="text-m3-primary font-medium">
                    {t("layout.statusTotal", { count: totalItemsCount })}
                  </span>
                </div>
              </div>
            )}
          </WorkspaceSurface>
        </WorkspaceMain>

        <AiChatDock />
      </WorkspaceFrame>

      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <ProductTourController />

      <BatchActionFloatingBar
        selectedCount={totalSelectedCount}
        itemLabel={t("layout.items")}
        onMove={canBatchMove ? () => openModal("batch-move") : undefined}
        onPrint={() => {
          const sList = allSongs.filter((s) => selectedSongIds.has(s.id));
          const fList = allFolders
            .filter((f) => selectedFolderIds.has(f.id))
            .map((f) => ({
              folder: f,
              songs: allSongs
                .filter((s) => s.folderId === f.id)
                .sort((a, b) => {
                  if ((a.song_number || Infinity) < (b.song_number || Infinity)) return -1;
                  else if ((a.song_number || Infinity) > (b.song_number || Infinity)) return 1;
                  return -1;
                }),
            }));

          if (sList.length > 0 && fList.length === 0) {
            printSongs(sList);
          } else if (fList.length > 0 && sList.length === 0) {
            printFolders(fList);
          } else {
            printBatch([
              ...fList.map((f) => ({
                type: "folder" as const,
                data: f.folder,
                songs: f.songs,
              })),
              ...sList.map((s) => ({
                type: "song" as const,
                data: s,
              })),
            ]);
          }
        }}
        onDelete={canBatchDelete ? () => openModal("batch-delete") : undefined}
        onExport={() =>
          void exportSelection({
            folderIds: selectedFolderIds,
            songIds: selectedSongIds,
          })
        }
        onCancel={clearSelection}
      />

      <ExplorerContextMenu
        contextMenu={contextMenu}
        currentFolder={currentFolder}
        totalSelectedCount={totalSelectedCount}
        selectedSongIds={selectedSongIds}
        selectedFolderIds={selectedFolderIds}
        slugPrefix={slugPrefix}
        navigate={navigate}
        fileInputRef={fileInputRef}
        onClose={() => setContextMenu(null)}
        onOpenModal={openModal}
        onSelectAll={selectAllInCurrentView}
        onRefreshView={() => {
          foldersQuery.refetch();
          songsQuery.refetch();
        }}
        onClearSelection={clearSelection}
        onSelectFolder={handleSelectFolder}
        onOpenSong={(songId, mode) => openSong(songId, "context_menu", { mode })}
        onCustomizeFolder={setCustomizeTarget}
        onRenameFolder={setRenameTarget}
        onMoveFolder={(f) => {
          setMoveFolderTarget(f);
          setTargetParentFolderId(f.parentId || null);
        }}
        onDeleteFolder={setDeleteTarget}
        onMoveSong={(s) => {
          setMoveSongTarget(s);
          setTargetSongFolderId(s.folderId || null);
        }}
        onAddToCollection={(s) => setAddToCollectionTarget(s)}
        onDeleteSong={setDeleteSongTarget}
        onPrintSong={(songId) => {
          const s = allSongs.find((x) => x.id === songId);
          if (s) printSong(s);
        }}
        onPrintFolder={(folderId) => {
          const f = allFolders.find((x) => x.id === folderId);
          if (f) {
            const fSongs = allSongs
              .filter((s) => s.folderId === folderId)
              .sort((a, b) => {
                if ((a.song_number || Infinity) < (b.song_number || Infinity)) return -1;
                else if ((a.song_number || Infinity) > (b.song_number || Infinity)) return 1;
                return -1;
              });
            printFolder(f, fSongs);
          }
        }}
        onPrintSongs={() => {
          const sList = allSongs.filter((s) => selectedSongIds.has(s.id));
          if (sList.length) printSongs(sList);
        }}
        onExportSelection={() =>
          void exportSelection({
            folderIds: selectedFolderIds,
            songIds: selectedSongIds,
          })
        }
        onExportFolder={(folderId) => void exportSelection({ folderIds: [folderId] })}
        onExportSong={(songId) => void exportSelection({ songIds: [songId] })}
        onPrintFolders={() => {
          const fList = allFolders
            .filter((f) => selectedFolderIds.has(f.id))
            .map((f) => ({
              folder: f,
              songs: allSongs.filter((s) => s.folderId === f.id),
            }));
          if (fList.length) printFolders(fList);
        }}
      />

      {songImportModal}

      <ExplorerModals
        activeModal={activeModal}
        onCloseModal={closeModal}
        onOpenModal={openModal}
        onCifraClubSubmit={handleCifraClubSubmit}
        currentFolder={currentFolder}
        currentFolderId={currentFolderId}
        allFolders={allFolders}
        onCreateSongSubmit={handleCreateSongSubmit}
        onCreateFolderSubmit={handleCreateFolderSubmit}
        renameTarget={renameTarget}
        setRenameTarget={setRenameTarget}
        onRenameFolderSubmit={handleRenameFolderSubmit}
        customizeTarget={customizeTarget}
        setCustomizeTarget={setCustomizeTarget}
        onCustomizeFolderSubmit={handleCustomizeFolderSubmit}
        moveFolderTarget={moveFolderTarget}
        setMoveFolderTarget={setMoveFolderTarget}
        targetParentFolderId={targetParentFolderId}
        setTargetParentFolderId={setTargetParentFolderId}
        folderTree={folderTree}
        expandedFolderIds={expandedFolderIds}
        toggleExpand={toggleExpand}
        onMoveFolderSubmit={handleMoveFolderSubmit}
        deleteTarget={deleteTarget}
        setDeleteTarget={setDeleteTarget}
        deleteAcao={deleteAcao}
        setDeleteAcao={setDeleteAcao}
        confirmFolderName={confirmFolderName}
        setConfirmFolderName={setConfirmFolderName}
        onDeleteFolderSubmit={handleDeleteFolderSubmit}
        moveSongTarget={moveSongTarget}
        setMoveSongTarget={setMoveSongTarget}
        targetSongFolderId={targetSongFolderId}
        onMoveSongConfirm={async (targetFolderId) => {
          if (!moveSongTarget) return;
          await moveSong({
            id: moveSongTarget.id,
            folderId: targetFolderId,
            updatedAt: moveSongTarget.updatedAt,
          });
          setMoveSongTarget(null);
        }}
        deleteSongTarget={deleteSongTarget}
        setDeleteSongTarget={setDeleteSongTarget}
        onDeleteSongSubmit={handleDeleteSongSubmit}
        selectedFolderIds={selectedFolderIds}
        selectedSongIds={selectedSongIds}
        disabledFolderIdsForBatchMove={disabledFolderIdsForBatchMove}
        onBatchMoveConfirm={handleBatchMoveConfirm}
        selectedFolderObjects={selectedFolderObjects}
        onBatchDeleteConfirm={handleBatchDeleteConfirm}
        currentQuery={searchQuery}
        onApplyQuery={handleSearchChange}
        availableTags={availableTags}
        getFilterMatchCount={view === "collection-detail" ? undefined : getFilterMatchCount}
        onCreateCollectionSubmit={handleCreateCollectionSubmit}
        addToCollectionTarget={addToCollectionTarget}
        setAddToCollectionTarget={setAddToCollectionTarget}
        allCollections={collections}
        onAddToCollectionConfirm={handleAddToCollectionConfirm}
      />

      {selectionBox && (
        <div
          style={{
            position: "fixed",
            left: selectionBox.x,
            top: selectionBox.y,
            width: selectionBox.width,
            height: selectionBox.height,
            pointerEvents: "none",
            zIndex: 100,
          }}
          className="border-2 border-m3-primary bg-m3-primary/25 rounded-md shadow-md backdrop-blur-[1px]"
        />
      )}
    </>
  );

  return (
    <StudioLogosProvider>
      <HosannaCommandPalette
        slugPrefix={organization?.slug || ""}
        isDataLoading={songsQuery.isLoading || foldersQuery.isLoading}
        searchSongsDb={async (query) => {
          if (songsQuery.isLoading || !songsQuery.data?.songs) return [];
          const songsById = new Map(allSongs.map((song) => [song.id, song]));
          return searchSearchableSongs(searchableSongs, query)
            .matches.slice(0, 8)
            .map((match) => songsById.get(match.song.id))
            .filter((song): song is Song => Boolean(song));
        }}
        searchFoldersDb={async (query) => {
          if (foldersQuery.isLoading || !foldersQuery.data?.folders) return [];
          const lowerQuery = query.toLowerCase().trim();
          const allFoldersList = foldersQuery.data.folders;
          const matches: Folder[] = [];
          for (const folder of allFoldersList) {
            if (folder.name?.toLowerCase().includes(lowerQuery)) {
              matches.push(folder);
              if (matches.length >= 5) break;
            }
          }
          return matches;
        }}
        getFolderPathString={getFolderPathString}
        cyclicFolderIds={cyclicFolderIds}
        navigate={navigate}
        logout={logout}
        currentFolderId={currentFolderId}
        currentSong={currentSong}
        view={view}
        isSidebarCollapsed={isSidebarCollapsed}
        setIsSidebarCollapsed={setIsSidebarCollapsed}
        setCurrentFolderId={setCurrentFolderId}
        openModal={openModal}
        handleViewModeChange={handleViewModeChange}
        handlePrintSong={() => {
          if (currentSong) printSong(currentSong);
        }}
        setMoveSongTarget={setMoveSongTarget}
        setTargetSongFolderId={setTargetSongFolderId}
        setDeleteSongTarget={setDeleteSongTarget}
        fileInputRef={fileInputRef}
      >
        {layoutContent}
      </HosannaCommandPalette>
    </StudioLogosProvider>
  );
};
