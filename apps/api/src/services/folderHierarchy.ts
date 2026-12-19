// SPDX-License-Identifier: AGPL-3.0-only
import type { OrgScopedTx } from "../database/prisma.js";
import { t } from "../lib/i18n.js";
import { AppError } from "../utils/errors.js";

export type FolderHierarchyNode = {
  id: string;
  name?: string;
  parentId: string | null;
  deleted?: boolean;
};

export type DetectedFolderCycle = {
  folderIds: string[];
  breakFolderId: string;
  currentParentId: string | null;
};

type FolderLookupTx = Pick<OrgScopedTx, "folder">;

export async function validateFolderParentAssignment(
  tx: FolderLookupTx,
  folderId: string | null,
  targetParentId: string,
  locale: string,
): Promise<void> {
  if (folderId && targetParentId === folderId) {
    throw AppError.invalidFolderHierarchy("A folder cannot be its own parent.", {
      folderId,
      parentId: targetParentId,
      reason: "self_parent",
    });
  }

  const visited = new Set<string>();
  const chain: string[] = [];
  let cursor: string | null = targetParentId;

  while (cursor) {
    if (folderId && cursor === folderId) {
      throw AppError.invalidFolderHierarchy(
        "Cannot move folder into one of its own descendants.",
        {
          folderId,
          parentId: targetParentId,
          reason: "cycle",
          cyclePath: [...chain, cursor],
        },
      );
    }

    if (visited.has(cursor)) {
      break;
    }
    visited.add(cursor);
    chain.push(cursor);

    const node: { id: string; parentId: string | null; deleted: boolean } | null =
      await tx.folder.findUnique({
        where: { id: cursor },
        select: { id: true, parentId: true, deleted: true },
      });

    if (cursor === targetParentId && (!node || node.deleted)) {
      throw AppError.notFound("FOLDER_NOT_FOUND", t(locale, "folder.not_found"));
    }

    if (!node || node.deleted) {
      break;
    }

    cursor = node.parentId ?? null;
  }
}

export function detectFolderCycles(folders: readonly FolderHierarchyNode[]): {
  cycles: DetectedFolderCycle[];
  totalChecked: number;
} {
  const active = folders.filter((f) => f.deleted !== true);
  const byId = new Map(active.map((f) => [f.id, f]));
  const state = new Map<string, "visiting" | "visited">();
  const cycles: DetectedFolderCycle[] = [];
  const seenCycleKeys = new Set<string>();

  for (const folder of active) {
    if (state.get(folder.id) === "visited") continue;

    const path: string[] = [];
    const indexById = new Map<string, number>();
    let current: FolderHierarchyNode | undefined = folder;

    while (current && state.get(current.id) !== "visited") {
      if (state.get(current.id) === "visiting") {
        const startIdx = indexById.get(current.id) ?? 0;
        const cycleIds = path.slice(startIdx);
        const canonicalKey = [...cycleIds].sort().join(",");
        if (!seenCycleKeys.has(canonicalKey)) {
          seenCycleKeys.add(canonicalKey);
          const breakFolderId = cycleIds[cycleIds.length - 1] ?? current.id;
          cycles.push({
            folderIds: cycleIds,
            breakFolderId,
            currentParentId: byId.get(breakFolderId)?.parentId ?? null,
          });
        }
        break;
      }

      state.set(current.id, "visiting");
      indexById.set(current.id, path.length);
      path.push(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }

    for (const id of path) {
      state.set(id, "visited");
    }
  }

  return { cycles, totalChecked: active.length };
}

export async function repairFolderCycles(
  tx: FolderLookupTx,
  cycles: readonly DetectedFolderCycle[],
): Promise<string[]> {
  const repairedIds: string[] = [];
  for (const cycle of cycles) {
    await tx.folder.update({
      where: { id: cycle.breakFolderId },
      data: { parentId: null },
    });
    repairedIds.push(cycle.breakFolderId);
  }
  return repairedIds;
}
