/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  BatchActionFloatingBar,
  Button,
  ConfirmDialog,
  Spinner,
  Badge,
  EmptyState,
  MarqueeSelectionBox,
  activateOnKey,
  useCan,
  useMarqueeSelection,
  Can,
} from "@hosanna/ui";
import { SelectionCheckbox } from "@/src/components/explorer";
import { CreateCollectionModal } from "@/src/components/modals/CreateCollectionModal";
import { useAuth } from "@/src/contexts/AuthContext";
import { useSync } from "@/src/contexts/SyncContext";
import { getDatabase } from "@hosanna/workspace-data/db";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useCollections } from "@/src/hooks/useCollections";
import { useStudioSettings } from "@/src/hooks/usePersonalSettings";
import { downloadHosannaExport, exportSelectionFromDatabase } from "@/src/lib/export/hosannaExport";
import {
  resolveExplorerCheckboxToggle,
  resolveExplorerItemClick,
} from "@/src/lib/explorerSelection";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import type { ExplorerOpenBehavior } from "@/src/lib/studioSettings";
import { shouldShowCardCheckbox } from "@/src/lib/studioSettings";

import { Collection } from "@hosanna/workspace-data/types";
import { getFolderColorStyle, getFolderIconComponent } from "@/src/utils/folderCustomization";
import {
  CheckSquare,
  Download,
  Edit2,
  FolderOpen,
  LibraryBig,
  MoreHorizontal,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";

type CollectionSortBy = "relevance" | "updatedAt" | "title" | "number";

function normalizeCollectionText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function collectionRelevance(
  collection: { name: string; description?: string | null },
  query: string,
): number {
  const normalizedQuery = normalizeCollectionText(query);
  if (!normalizedQuery) return 0;

  const name = normalizeCollectionText(collection.name);
  if (name === normalizedQuery) return 3;
  if (name.startsWith(normalizedQuery)) return 2;
  if (name.includes(normalizedQuery)) return 1;
  if (
    collection.description &&
    normalizeCollectionText(collection.description).includes(normalizedQuery)
  ) {
    return 0.5;
  }
  return 0;
}

const MENU_ITEM =
  "w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer";
const MENU_ITEM_DANGER =
  "w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-danger hover:bg-m3-danger/10 font-semibold transition-colors text-left cursor-pointer";
const MENU_ICON = "w-4 h-4 text-m3-secondary shrink-0";

export const CollectionsPage: React.FC = () => {
  const { navigate } = useAppNavigate();
  const { t } = useI18n();
  const { organization } = useAuth();
  const { showToast } = useSync();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const { granted: canCreateCollection } = useCan("collection.create");
  const { granted: canDeleteCollection } = useCan("collection.delete");
  const { granted: canPrint } = useCan("export.pdf");

  const { searchQuery, sortBy, sortOrder, viewMode, density } = useOutletContext<{
    searchQuery: string;
    sortBy: CollectionSortBy;
    sortOrder?: "asc" | "desc";
    viewMode?: "grid" | "list";
    density?: "comfortable" | "compact";
  }>();

  const order = sortOrder ?? "asc";
  const mode = viewMode ?? "grid";
  const isCompact = (density ?? "comfortable") === "compact";

  const {
    collections,
    isLoading,
    createCollection,
    updateCollection,
    deleteCollection,
    printCollection,
    printCollections,
  } = useCollections();
  const { settings: studioSettings } = useStudioSettings();
  const openBehavior = studioSettings.explorerOpenBehavior;
  const showSelectionCheckbox = shouldShowCardCheckbox(studioSettings);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);

  const exportCollections = useCallback(
    async (ids: string[]) => {
      const db = await getDatabase();
      const doc = exportSelectionFromDatabase(db, {
        selectedCollectionIds: ids,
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
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    id: string | null;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { selectionBox, handleMouseDown } = useMarqueeSelection({
    containerRef,
    selectedIds,
    onSelectionChange: setSelectedIds,
    onClearSelection: () => setSelectedIds(new Set()),
  });

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, []);

  const filteredCollections = useMemo(() => {
    let result = [...collections];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.description && c.description.toLowerCase().includes(q)),
      );
    }

    result.sort((a, b) => {
      if (sortBy === "relevance") {
        if (!searchQuery.trim()) {
          const cmp =
            (b.songCount ?? b.songIds?.length ?? 0) - (a.songCount ?? a.songIds?.length ?? 0);
          return cmp || a.name.localeCompare(b.name);
        }
        const cmp = collectionRelevance(b, searchQuery) - collectionRelevance(a, searchQuery);
        return cmp || a.name.localeCompare(b.name);
      }
      if (sortBy === "title") {
        const cmp = a.name.localeCompare(b.name);
        return order === "asc" ? cmp : -cmp;
      }
      if (sortBy === "number") {
        const countA = a.songCount ?? a.songIds?.length ?? 0;
        const countB = b.songCount ?? b.songIds?.length ?? 0;
        // Toolbar labels "Mais Músicas" as number-asc.
        const cmp = countB - countA;
        return order === "asc" ? cmp : -cmp;
      }
      const dateA = a.updatedAt || a.createdAt || "";
      const dateB = b.updatedAt || b.createdAt || "";
      const cmp = dateA.localeCompare(dateB);
      return order === "asc" ? cmp : -cmp;
    });

    return result;
  }, [collections, searchQuery, sortBy, order]);

  const openCollection = useCallback(
    (
      id: string,
      source: "collections" | "context_menu" | "keyboard" | "action" = "collections",
    ) => {
      track("collection_opened", { source, open_mode: openBehavior });
      navigate(`${slugPrefix}/collections/${id}`);
    },
    [navigate, openBehavior, slugPrefix],
  );

  const orderedCollectionIds = useMemo(
    () => filteredCollections.map((c) => c.id),
    [filteredCollections],
  );

  const handleItemClick = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      const outcome = resolveExplorerItemClick({
        id,
        orderedIds: orderedCollectionIds,
        selectedIds,
        lastClickedId,
        openBehavior,
        ctrlOrMeta: e.ctrlKey || e.metaKey,
        shiftKey: e.shiftKey,
      });

      if (outcome.type === "open") {
        openCollection(id, "collections");
        return;
      }

      setSelectedIds(outcome.selectedIds);
      setLastClickedId(outcome.lastClickedId);
    },
    [orderedCollectionIds, selectedIds, lastClickedId, openBehavior, openCollection],
  );

  const handleCheckboxToggle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
      const result = resolveExplorerCheckboxToggle({
        id,
        orderedIds: orderedCollectionIds,
        selectedIds,
        lastClickedId,
        shiftKey: e.shiftKey,
      });
      setSelectedIds(result.selectedIds);
      setLastClickedId(result.lastClickedId);
    },
    [orderedCollectionIds, selectedIds, lastClickedId],
  );

  const openContextMenu = (e: React.MouseEvent, collection?: Collection) => {
    e.preventDefault();
    e.stopPropagation();
    if (collection) {
      setSelectedIds((prev) =>
        prev.has(collection.id) && prev.size > 1 ? prev : new Set([collection.id]),
      );
      setLastClickedId(collection.id);
    }
    const x = Math.min(e.clientX, window.innerWidth - 240);
    const y = Math.min(e.clientY, window.innerHeight - 240);
    setContextMenu({ x, y, id: collection?.id ?? null });
  };

  const requestDelete = useCallback(
    (ids: string[]) => {
      if (!canDeleteCollection || ids.length === 0) return;
      setPendingDeleteIds(ids);
      setContextMenu(null);
    },
    [canDeleteCollection],
  );

  const handleDeleteConfirm = async () => {
    const ids = [...pendingDeleteIds];
    setPendingDeleteIds([]);
    for (const id of ids) {
      await deleteCollection(id);
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  };

  const printSelected = () => {
    const chosen = filteredCollections.filter((c) => selectedIds.has(c.id));
    if (chosen.length === 1) void printCollection(chosen[0]);
    else if (chosen.length > 1) void printCollections(chosen);
    setContextMenu(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setSelectedIds(new Set());
        return;
      }
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedIds(new Set(filteredCollections.map((c) => c.id)));
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedIds.size === 0) return;
        e.preventDefault();
        requestDelete(Array.from(selectedIds));
        return;
      }
      if (e.key === "Enter" && selectedIds.size === 1) {
        if (target.closest("button, a, [role='button'], [role='checkbox'], [role='menuitem']")) {
          return;
        }
        openCollection(Array.from(selectedIds)[0], "keyboard");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filteredCollections, selectedIds, openCollection, canDeleteCollection, requestDelete]);

  const menuCollection = contextMenu?.id
    ? filteredCollections.find((c) => c.id === contextMenu.id)
    : undefined;
  const menuIsMulti = selectedIds.size > 1 && Boolean(contextMenu?.id);
  const deletingCollection = filteredCollections.find((c) => pendingDeleteIds.includes(c.id));

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-m3-bg">
        <Spinner size="lg" label={t("common.loading")} />
      </div>
    );
  }

  return (
    <div
      role="presentation"
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest("[data-item-id]")) return;
        openContextMenu(e);
      }}
      className="flex-1 flex flex-col h-full overflow-y-auto bg-m3-bg select-none"
    >
      {filteredCollections.length === 0 ? (
        <div className="flex h-full w-full flex-1 flex-col p-3 sm:p-6">
          <EmptyState
            icon={<LibraryBig className="w-12 h-12 text-m3-primary opacity-40" />}
            title={
              searchQuery ? t("foldersPage.noResults") : t("collectionsPage.noCollectionsAvailable")
            }
            description={
              searchQuery
                ? t("foldersPage.noResultsDesc", {
                    folder: t("common.collections"),
                    query: searchQuery,
                  })
                : t("collectionsPage.createCollectionFirst")
            }
            actionLabel={
              !searchQuery && canCreateCollection ? t("addressBar.newCollection") : undefined
            }
            onAction={
              !searchQuery && canCreateCollection ? () => setIsCreateModalOpen(true) : undefined
            }
          />
        </div>
      ) : mode === "list" ? (
        <div className={isCompact ? "p-3" : "p-6"}>
          <div className="bg-m3-card border border-m3-border rounded-lg overflow-hidden divide-y divide-m3-border/60">
            {filteredCollections.map((collection) => (
              <CollectionRow
                key={collection.id}
                collection={collection}
                isSelected={selectedIds.has(collection.id)}
                hasAnySelection={selectedIds.size > 0}
                openBehavior={openBehavior}
                isCompact={isCompact}
                onClick={(e) => handleItemClick(e, collection.id)}
                onOpen={(source) => openCollection(collection.id, source)}
                onToggleSelect={(e) => handleCheckboxToggle(e, collection.id)}
                onContextMenu={(e) => openContextMenu(e, collection)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={isCompact ? "p-3" : "p-6"}>
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
              isCompact ? "gap-2" : "gap-4"
            }`}
          >
            {filteredCollections.map((collection) => (
              <CollectionCard
                key={collection.id}
                collection={collection}
                isSelected={selectedIds.has(collection.id)}
                hasAnySelection={selectedIds.size > 0}
                openBehavior={openBehavior}
                showSelectionCheckbox={showSelectionCheckbox}
                isCompact={isCompact}
                onClick={(e) => handleItemClick(e, collection.id)}
                onOpen={(source) => openCollection(collection.id, source)}
                onToggleSelect={(e) => handleCheckboxToggle(e, collection.id)}
                onContextMenu={(e) => openContextMenu(e, collection)}
              />
            ))}
          </div>
        </div>
      )}

      {contextMenu && (
        <div
          role="menu"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape") setContextMenu(null);
          }}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-80 w-56 bg-m3-card border border-m3-border rounded-xl shadow-lg p-1.5 flex flex-col gap-0.5 text-xs select-none hosanna-enter"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {contextMenu.id === null ? (
            <>
              <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border mb-0.5 truncate">
                {t("common.collections")}
              </div>
              <Can permission="collection.create">
                <button
                  type="button"
                  className={MENU_ITEM}
                  onClick={() => {
                    setContextMenu(null);
                    setIsCreateModalOpen(true);
                  }}
                >
                  <Plus className={MENU_ICON} />
                  <span>{t("addressBar.newCollection")}</span>
                </button>
              </Can>
              <button
                type="button"
                className={MENU_ITEM}
                onClick={() => {
                  setSelectedIds(new Set(filteredCollections.map((c) => c.id)));
                  setContextMenu(null);
                }}
              >
                <CheckSquare className={MENU_ICON} />
                <span>{t("explorer.contextMenu.selectAll")}</span>
              </button>
            </>
          ) : menuIsMulti ? (
            <>
              <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border mb-0.5 truncate flex items-center justify-between">
                <span>{t("explorer.contextMenu.multiSelect")}</span>
                <Badge variant="accent">{selectedIds.size}</Badge>
              </div>
              <Can permission="export.pdf">
                <button type="button" className={MENU_ITEM} onClick={printSelected}>
                  <Printer className={MENU_ICON} />
                  <span>{t("common.print")}</span>
                </button>
              </Can>
              <button
                type="button"
                className={MENU_ITEM}
                onClick={() => {
                  setContextMenu(null);
                  void exportCollections(Array.from(selectedIds));
                }}
              >
                <Download className={MENU_ICON} />
                <span>{t("explorer.contextMenu.exportSelection")}</span>
              </button>
              <Can permission="collection.delete">
                <div className="my-1 border-t border-m3-border" />
                <button
                  type="button"
                  className={MENU_ITEM_DANGER}
                  onClick={() => requestDelete(Array.from(selectedIds))}
                >
                  <Trash2 className="w-4 h-4 text-m3-danger shrink-0" />
                  <span>{t("collectionsPage.delete")}</span>
                </button>
              </Can>
              <button
                type="button"
                className={MENU_ITEM}
                onClick={() => {
                  setSelectedIds(new Set());
                  setContextMenu(null);
                }}
              >
                <X className={MENU_ICON} />
                <span>{t("explorer.contextMenu.deselect")}</span>
              </button>
            </>
          ) : menuCollection ? (
            <>
              <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border mb-0.5 truncate">
                {menuCollection.name}
              </div>
              <button
                type="button"
                className={MENU_ITEM}
                onClick={() => {
                  setContextMenu(null);
                  openCollection(menuCollection.id, "context_menu");
                }}
              >
                <FolderOpen className={MENU_ICON} />
                <span>{t("explorer.open")}</span>
              </button>
              <Can permission="collection.update">
                <button
                  type="button"
                  className={MENU_ITEM}
                  onClick={() => {
                    setContextMenu(null);
                    setEditingCollection(menuCollection);
                  }}
                >
                  <Edit2 className={MENU_ICON} />
                  <span>{t("collectionsPage.edit")}</span>
                </button>
              </Can>
              <Can permission="export.pdf">
                <button
                  type="button"
                  className={MENU_ITEM}
                  onClick={() => {
                    setContextMenu(null);
                    void printCollection(menuCollection);
                  }}
                >
                  <Printer className={MENU_ICON} />
                  <span>{t("print.buttons.printCollection")}</span>
                </button>
              </Can>
              <button
                type="button"
                className={MENU_ITEM}
                onClick={() => {
                  setContextMenu(null);
                  void exportCollections([menuCollection.id]);
                }}
              >
                <Download className={MENU_ICON} />
                <span>{t("explorer.contextMenu.exportItem")}</span>
              </button>
              <Can permission="collection.delete">
                <div className="my-1 border-t border-m3-border" />
                <button
                  type="button"
                  className={MENU_ITEM_DANGER}
                  onClick={() => requestDelete([menuCollection.id])}
                >
                  <Trash2 className="w-4 h-4 text-m3-danger shrink-0" />
                  <span>{t("collectionsPage.delete")}</span>
                </button>
              </Can>
            </>
          ) : null}
        </div>
      )}

      <BatchActionFloatingBar
        selectedCount={selectedIds.size}
        itemLabel={t("common.collections")}
        onPrint={canPrint ? printSelected : undefined}
        onExport={() => void exportCollections(Array.from(selectedIds))}
        onDelete={() => requestDelete(Array.from(selectedIds))}
        onCancel={() => setSelectedIds(new Set())}
      />
      <MarqueeSelectionBox box={selectionBox} />

      <CreateCollectionModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSave={async (data) => {
          await createCollection(data);
        }}
      />

      {editingCollection && (
        <CreateCollectionModal
          isOpen={Boolean(editingCollection)}
          collection={editingCollection}
          onClose={() => setEditingCollection(null)}
          onSave={async (data) => {
            await updateCollection({ id: editingCollection.id, ...data });
            setEditingCollection(null);
          }}
        />
      )}

      <ConfirmDialog
        isOpen={pendingDeleteIds.length > 0}
        onClose={() => setPendingDeleteIds([])}
        onConfirm={handleDeleteConfirm}
        title={
          pendingDeleteIds.length > 1
            ? t("collectionsPage.deleteManyTitle")
            : t("collectionsPage.deleteTitle")
        }
        message={
          pendingDeleteIds.length > 1
            ? t("collectionsPage.deleteManyMessage", {
                count: pendingDeleteIds.length,
              })
            : t("collectionsPage.deleteMessage", {
                name: deletingCollection?.name ?? "",
              })
        }
        confirmText={t("collectionsPage.delete")}
        cancelText={t("common.cancel")}
        variant="danger"
      />
    </div>
  );
};

interface CollectionItemProps {
  collection: Collection;
  isSelected: boolean;
  hasAnySelection: boolean;
  openBehavior: ExplorerOpenBehavior;
  showSelectionCheckbox?: boolean;
  isCompact: boolean;
  onClick: (e: React.MouseEvent) => void;
  onOpen: (source?: "collections" | "keyboard" | "action") => void;
  onToggleSelect: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

const CollectionCard: React.FC<CollectionItemProps> = ({
  collection,
  isSelected,
  hasAnySelection,
  openBehavior,
  showSelectionCheckbox = true,
  isCompact,
  onClick,
  onOpen,
  onToggleSelect,
  onContextMenu,
}) => {
  const { t } = useI18n();
  const IconComp = getFolderIconComponent(collection.icon);
  const colorStyle = getFolderColorStyle(collection.color);
  const songCount = collection.songCount ?? collection.songIds?.length ?? 0;

  return (
    <div
      data-item-id={collection.id}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={activateOnKey}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (openBehavior === "double") onOpen("collections");
      }}
      onContextMenu={onContextMenu}
      className={`group relative rounded-lg border bg-m3-card overflow-hidden transition-colors duration-200 cursor-pointer flex flex-col ${
        isSelected
          ? "border-m3-primary/40 bg-m3-primary/5 ring-2 ring-m3-primary/30"
          : "border-m3-border/80 hover:border-m3-primary/40"
      }`}
    >
      {collection.image && (
        <div
          className={`relative w-full overflow-hidden bg-m3-sidebar ${isCompact ? "h-24" : "h-36"}`}
        >
          <img
            src={collection.image}
            alt=""
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.parentElement?.classList.add("hidden");
            }}
          />
          {showSelectionCheckbox && (
            <SelectionCheckbox
              checked={isSelected}
              hasAnySelection={hasAnySelection}
              openBehavior={openBehavior}
              compact={isCompact}
              label={t("explorer.selectItem", { name: collection.name })}
              onToggle={onToggleSelect}
              className="absolute top-2 left-2 z-10"
            />
          )}
        </div>
      )}

      <div className={`relative flex-1 flex flex-col ${isCompact ? "px-3 py-2.5" : "px-4 py-3.5"}`}>
        <div className="flex items-start gap-2.5">
          {!collection.image && showSelectionCheckbox && (
            <SelectionCheckbox
              checked={isSelected}
              hasAnySelection={hasAnySelection}
              openBehavior={openBehavior}
              compact={isCompact}
              label={t("explorer.selectItem", { name: collection.name })}
              onToggle={onToggleSelect}
              className="mt-0.5"
            />
          )}
          <button
            type="button"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                onOpen("keyboard");
              }
            }}
            className="flex-1 min-w-0 text-left cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
          >
            <div className="flex items-start gap-3">
              <div
                className={`${isCompact ? "w-8 h-8" : "w-10 h-10"} rounded-md flex items-center justify-center shrink-0 border`}
                style={{
                  backgroundColor: `${colorStyle.colorHex}18`,
                  color: colorStyle.colorHex,
                  borderColor: `${colorStyle.colorHex}33`,
                }}
              >
                {React.createElement(IconComp, { className: isCompact ? "w-4 h-4" : "w-5 h-5" })}
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <h4
                  className={`${isCompact ? "text-xs" : "text-sm"} font-semibold text-m3-text line-clamp-1 group-hover:text-m3-primary transition-colors`}
                >
                  {collection.name}
                </h4>
                <span className="text-caption mt-0.5 block">
                  {t(`collectionsPage.songCount.${songCount === 1 ? "one" : "other"}`, {
                    count: songCount,
                  })}
                </span>
              </div>
            </div>
            {collection.description && !isCompact && (
              <p className="text-caption line-clamp-2 mt-2.5 leading-relaxed">
                {collection.description}
              </p>
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onContextMenu(e);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`min-h-10 min-w-10 shrink-0 inline-flex items-center justify-center rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover transition-colors cursor-pointer ${
              isSelected ? "" : "hover-reveal"
            }`}
            aria-label={t("explorer.moreOptions")}
            title={t("explorer.moreOptions")}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const CollectionRow: React.FC<CollectionItemProps> = ({
  collection,
  isSelected,
  hasAnySelection,
  openBehavior,
  isCompact,
  onClick,
  onOpen,
  onToggleSelect,
  onContextMenu,
}) => {
  const { t } = useI18n();
  const IconComp = getFolderIconComponent(collection.icon);
  const colorStyle = getFolderColorStyle(collection.color);
  const songCount = collection.songCount ?? collection.songIds?.length ?? 0;

  return (
    <div
      data-item-id={collection.id}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={activateOnKey}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (openBehavior === "double") onOpen("collections");
      }}
      onContextMenu={onContextMenu}
      className={`group flex items-center gap-3 cursor-pointer transition-colors ${
        isCompact ? "px-3 py-2" : "px-4 py-3.5"
      } ${isSelected ? "bg-m3-primary/5 text-m3-primary" : "hover:bg-m3-hover/50 text-m3-text"}`}
    >
      <SelectionCheckbox
        checked={isSelected}
        hasAnySelection={hasAnySelection}
        openBehavior={openBehavior}
        compact={isCompact}
        label={t("explorer.selectItem", { name: collection.name })}
        onToggle={onToggleSelect}
      />
      <button
        type="button"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            onOpen("keyboard");
          }
        }}
        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
      >
        {collection.image ? (
          <img
            src={collection.image}
            alt=""
            className={`${isCompact ? "w-8 h-8" : "w-10 h-10"} rounded-md object-cover shrink-0 bg-m3-sidebar`}
          />
        ) : (
          <div
            className={`${isCompact ? "w-8 h-8" : "w-10 h-10"} rounded-md flex items-center justify-center shrink-0 border`}
            style={{
              backgroundColor: `${colorStyle.colorHex}18`,
              color: colorStyle.colorHex,
              borderColor: `${colorStyle.colorHex}33`,
            }}
          >
            {React.createElement(IconComp, { className: isCompact ? "w-4 h-4" : "w-5 h-5" })}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className={`${isCompact ? "text-xs" : "text-sm"} font-medium truncate`}>
            {collection.name}
          </div>
          {!isCompact && collection.description && (
            <div className="text-caption truncate">{collection.description}</div>
          )}
        </div>
        <span className="text-caption shrink-0">
          {t(`collectionsPage.songCount.${songCount === 1 ? "one" : "other"}`, {
            count: songCount,
          })}
        </span>
      </button>
      {openBehavior === "double" && (
        <Button
          size={isCompact ? "sm" : "md"}
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            onOpen("action");
          }}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          {t("explorer.open")}
        </Button>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onContextMenu(e);
        }}
        onDoubleClick={(e) => e.stopPropagation()}
        className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer shrink-0"
        aria-label={t("explorer.moreOptions")}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
    </div>
  );
};
