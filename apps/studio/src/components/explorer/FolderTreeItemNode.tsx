// SPDX-License-Identifier: AGPL-3.0-only
import { activateOnKey } from "@hosanna/ui";
import { useI18n } from "@/src/lib/i18n";
import { Folder } from "@hosanna/workspace-data/types";
import {
  ChevronDown,
  ChevronRight,
  Folder as FolderIcon,
  FolderOpen,
  MoreVertical,
} from "lucide-react";
import React from "react";
import { getFolderColorStyle, getFolderIconComponent } from "../../utils/folderCustomization";
import type { FolderTreeNode } from "../../lib/folderTree";

export {
  buildFolderTree,
  getFolderAncestors,
  getFolderDescendantIds,
  type FolderTreeNode,
} from "../../lib/folderTree";

export const FolderTreeItemNode: React.FC<{
  node: FolderTreeNode;
  currentFolderId: string | null;
  onSelectFolder: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, type: "folder", item: Folder) => void;
  expandedFolderIds: Set<string>;
  toggleExpand: (id: string) => void;
  isInternalDragActive?: boolean;
  canDropOnNavigation?: boolean;
  dropTargetFolderId?: string | null;
  dragDisabledFolderIds?: ReadonlySet<string>;
  onFolderDragOver?: (e: React.DragEvent, folderId: string) => void;
  onFolderDragLeave?: (e: React.DragEvent, folderId: string) => void;
  onFolderDrop?: (e: React.DragEvent, folderId: string) => void;
}> = React.memo(
  ({
    node,
    currentFolderId,
    onSelectFolder,
    onContextMenu,
    expandedFolderIds,
    toggleExpand,
    isInternalDragActive = false,
    canDropOnNavigation = false,
    dropTargetFolderId = null,
    dragDisabledFolderIds,
    onFolderDragOver,
    onFolderDragLeave,
    onFolderDrop,
  }) => {
    const { t } = useI18n();
    const isActive = currentFolderId === node.folder.id;
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedFolderIds.has(node.folder.id);
    const isDropDisabled =
      !canDropOnNavigation || Boolean(dragDisabledFolderIds?.has(node.folder.id));
    const isDropTarget = dropTargetFolderId === node.folder.id && !isDropDisabled;
    const showDisabledDuringDrag = isInternalDragActive && isDropDisabled;

    return (
      <div className="flex flex-col w-full">
        <div
          role="treeitem"
          aria-selected={isActive}
          aria-expanded={hasChildren ? isExpanded : undefined}
          tabIndex={0}
          onKeyDown={activateOnKey}
          onDragOver={onFolderDragOver ? (e) => onFolderDragOver(e, node.folder.id) : undefined}
          onDragLeave={onFolderDragLeave ? (e) => onFolderDragLeave(e, node.folder.id) : undefined}
          onDrop={onFolderDrop ? (e) => onFolderDrop(e, node.folder.id) : undefined}
          className={`w-full flex items-center justify-between py-2 pr-3 rounded-xl text-[13px] font-bold transition-colors cursor-pointer group ${
            isDropTarget
              ? "bg-m3-primary/15 text-m3-primary ring-2 ring-inset ring-m3-primary/50 shadow-sm"
              : isActive
                ? "bg-m3-primary/10 text-m3-primary border border-m3-primary/20 shadow-sm"
                : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
          } ${showDisabledDuringDrag ? "opacity-40 cursor-not-allowed" : ""}`}
          style={{ paddingLeft: `${8 + node.level * 16}px` }}
          onClick={() => onSelectFolder(node.folder.id)}
          onContextMenu={(e) => onContextMenu(e, "folder", node.folder)}
        >
          <div className="flex items-center gap-2 truncate pr-1 min-w-0 flex-1">
            {hasChildren ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(node.folder.id);
                }}
                className="p-1 hover:bg-m3-primary/20 rounded-lg text-m3-secondary hover:text-m3-primary transition-colors shrink-0"
              >
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            ) : (
              <span className="w-6 h-6 shrink-0" />
            )}

            {(() => {
              const IconComp = isActive
                ? node.folder.icon && node.folder.icon !== "default"
                  ? getFolderIconComponent(node.folder.icon)
                  : FolderOpen
                : getFolderIconComponent(node.folder.icon);
              const colorStyle = getFolderColorStyle(node.folder.color);

              return (
                <IconComp
                  className={`w-4.5 h-4.5 shrink-0 transition-colors ${
                    isActive
                      ? `${colorStyle.textClass}`
                      : `${colorStyle.textClass} opacity-75 group-hover:opacity-100`
                  }`}
                />
              );
            })()}
            <span className="truncate tracking-tight">{node.folder.name}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[10px] text-m3-secondary font-semibold opacity-60 group-hover:hidden transition-opacity">
              {node.folder.songCount || 0}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onContextMenu(e, "folder", node.folder);
              }}
              className="hover-reveal flex p-1 rounded-lg hover:bg-m3-primary/20 text-m3-secondary hover:text-m3-primary transition-colors cursor-pointer"
              title={t("explorer.moreOptions")}
              aria-label={t("explorer.moreOptions")}
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="flex flex-col w-full gap-1 mt-1">
            {node.children.map((child) => (
              <FolderTreeItemNode
                key={child.folder.id}
                node={child}
                currentFolderId={currentFolderId}
                onSelectFolder={onSelectFolder}
                onContextMenu={onContextMenu}
                expandedFolderIds={expandedFolderIds}
                toggleExpand={toggleExpand}
                isInternalDragActive={isInternalDragActive}
                canDropOnNavigation={canDropOnNavigation}
                dropTargetFolderId={dropTargetFolderId}
                dragDisabledFolderIds={dragDisabledFolderIds}
                onFolderDragOver={onFolderDragOver}
                onFolderDragLeave={onFolderDragLeave}
                onFolderDrop={onFolderDrop}
              />
            ))}
          </div>
        )}
      </div>
    );
  },
);
FolderTreeItemNode.displayName = "FolderTreeItemNode";

export const MoveFolderTreeItem: React.FC<{
  node: FolderTreeNode;
  selectedFolderId: string | null;
  onSelect: (id: string) => void;
  disabledFolderIds?: Set<string>;
  /** Optional suffix shown next to disabled folder names (e.g. "invalid"). */
  disabledLabel?: string;
  expandedFolderIds: Set<string>;
  toggleExpand: (id: string) => void;
}> = React.memo(
  ({
    node,
    selectedFolderId,
    onSelect,
    disabledFolderIds,
    disabledLabel,
    expandedFolderIds,
    toggleExpand,
  }) => {
    const isDisabled = disabledFolderIds?.has(node.folder.id);
    const isSelected = selectedFolderId === node.folder.id;
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedFolderIds.has(node.folder.id);

    return (
      <div className="flex flex-col w-full">
        <label
          style={{ paddingLeft: `${12 + node.level * 16}px` }}
          className={`flex items-center gap-2.5 p-2.5 border rounded-xl transition-colors ${
            isDisabled
              ? "opacity-40 bg-m3-sidebar border-m3-border cursor-not-allowed"
              : isSelected
                ? "bg-m3-primary/10 border-m3-primary/40 cursor-pointer"
                : "border-m3-border hover:bg-m3-hover cursor-pointer"
          }`}
        >
          <input
            type="radio"
            name="moveTargetRadio"
            disabled={isDisabled}
            checked={isSelected}
            onChange={() => !isDisabled && onSelect(node.folder.id)}
            className="text-m3-primary focus:ring-m3-primary"
          />

          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleExpand(node.folder.id);
              }}
              className="p-0.5 hover:bg-m3-hover rounded text-m3-secondary transition-colors shrink-0"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-3.5 h-3.5 shrink-0" />
          )}

          <FolderIcon className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="text-xs font-bold text-m3-text truncate">
            {node.folder.name}
            {isDisabled && disabledLabel ? (
              <span className="text-[10px] font-normal text-m3-secondary ml-1.5">
                {disabledLabel}
              </span>
            ) : null}
          </span>
        </label>

        {hasChildren && isExpanded && (
          <div className="flex flex-col gap-1.5 mt-1.5">
            {node.children.map((child) => (
              <MoveFolderTreeItem
                key={child.folder.id}
                node={child}
                selectedFolderId={selectedFolderId}
                onSelect={onSelect}
                disabledFolderIds={disabledFolderIds}
                disabledLabel={disabledLabel}
                expandedFolderIds={expandedFolderIds}
                toggleExpand={toggleExpand}
              />
            ))}
          </div>
        )}
      </div>
    );
  },
);
MoveFolderTreeItem.displayName = "MoveFolderTreeItem";
