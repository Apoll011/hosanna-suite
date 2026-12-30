// SPDX-License-Identifier: AGPL-3.0-only
import type { Folder } from "@hosanna/workspace-data/types";

export interface FolderTreeNode {
  folder: Folder;
  level: number;
  children: FolderTreeNode[];
}

function dedupeFolders(folders?: readonly Folder[] | null): Folder[] {
  if (!Array.isArray(folders)) return [];
  const seen = new Set<string>();
  const unique: Folder[] = [];
  for (const folder of folders) {
    if (!folder?.id || seen.has(folder.id)) continue;
    seen.add(folder.id);
    unique.push(folder);
  }
  return unique;
}

export function buildFolderTree(folders?: readonly Folder[] | null): FolderTreeNode[] {
  const safeFolders = dedupeFolders(folders);
  const childrenMap = new Map<string | null, Folder[]>();

  for (const folder of safeFolders) {
    const parentId = folder.parentId || null;
    const list = childrenMap.get(parentId);
    if (list) list.push(folder);
    else childrenMap.set(parentId, [folder]);
  }

  const visited = new Set<string>();

  function getNodes(parentId: string | null, level: number): FolderTreeNode[] {
    const list = childrenMap.get(parentId) || [];
    const nodes: FolderTreeNode[] = [];
    for (const folder of list) {
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      nodes.push({
        folder,
        level,
        children: getNodes(folder.id, level + 1),
      });
    }
    return nodes;
  }

  return getNodes(null, 0);
}

export function getFolderAncestors(
  folderId: string | null | undefined,
  folders?: readonly Folder[] | null,
): Folder[] {
  if (!folderId || !Array.isArray(folders)) return [];
  const byId = new Map<string, Folder>();
  for (const folder of dedupeFolders(folders)) {
    byId.set(folder.id, folder);
  }

  const trail: Folder[] = [];
  const visited = new Set<string>();
  let current = byId.get(folderId);

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    trail.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return trail;
}

export function getFolderDescendantIds(
  folderId: string,
  folders?: readonly Folder[] | null,
): Set<string> {
  return computeDisabledMoveFolderIds([folderId], folders);
}

export function computeDisabledMoveFolderIds(
  selectedIds: Iterable<string>,
  folders?: readonly Folder[] | null,
): Set<string> {
  const disabled = new Set<string>(selectedIds);
  const safeFolders = dedupeFolders(folders);
  if (safeFolders.length === 0 || disabled.size === 0) return disabled;

  const childrenMap = new Map<string, Folder[]>();
  for (const folder of safeFolders) {
    if (!folder.parentId) continue;
    const list = childrenMap.get(folder.parentId);
    if (list) list.push(folder);
    else childrenMap.set(folder.parentId, [folder]);
  }

  const queue = Array.from(disabled);
  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const children = childrenMap.get(currentId) || [];
    for (const child of children) {
      if (!disabled.has(child.id)) {
        disabled.add(child.id);
        queue.push(child.id);
      }
    }
  }

  return disabled;
}

export function getCyclicFolderIds(folders?: readonly Folder[] | null): Set<string> {
  const safeFolders = dedupeFolders(folders);
  const byId = new Map<string, Folder>(safeFolders.map((f) => [f.id, f]));
  const status = new Map<string, "visiting" | "safe" | "cyclic">();
  const cyclicIds = new Set<string>();

  for (const folder of safeFolders) {
    if (status.has(folder.id)) continue;

    const path: string[] = [];
    let current: Folder | undefined = folder;
    let outcome: "safe" | "cyclic" = "safe";

    while (current) {
      const existing = status.get(current.id);
      if (existing === "visiting" || existing === "cyclic") {
        outcome = "cyclic";
        break;
      }
      if (existing === "safe") {
        outcome = "safe";
        break;
      }

      status.set(current.id, "visiting");
      path.push(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }

    for (const id of path) {
      status.set(id, outcome);
      if (outcome === "cyclic") {
        cyclicIds.add(id);
      }
    }
  }

  return cyclicIds;
}
