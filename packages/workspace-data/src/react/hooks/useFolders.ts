/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Folder } from "../../types";
import { useCallback, useEffect, useState } from "react";
import { useWorkspaceDataBindings } from "../context";
import {
  computeFolderSongPaths,
  computeSongPath,
  getDatabase,
  getPurgeAt,
  updateFolderCounts,
  validateFolderRename,
  validateFolderRules,
} from "../../db";

let cachedFolders: Folder[] | null = null;
let cachedRootSongsCount: number = 0;

export function useFolders() {
  const { showToast, track, t } = useWorkspaceDataBindings();
  const [folders, setFolders] = useState<Folder[]>(() => cachedFolders ?? []);
  const [rootSongsCount, setRootSongsCount] = useState<number>(() => cachedRootSongsCount);
  const [isLoading, setIsLoading] = useState(() => cachedFolders === null);
  const [isCreating, setIsCreating] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    let isSubscribed = true;
    let rxSubFolders: { unsubscribe: () => void } | null = null;
    let rxSubSongs: { unsubscribe: () => void } | null = null;

    async function subscribeData() {
      try {
        const db = await getDatabase();
        if (!isSubscribed) return;

        rxSubFolders = db.folders
          .find({
            selector: {
              isDeleted: {
                $ne: true,
              },
            },
          })
          .$.subscribe((docs) => {
            if (!isSubscribed) return;
            const data = docs.map((d) => d.toJSON() as Folder);
            cachedFolders = data;
            setFolders(data);
            setIsLoading(false);
          });

        rxSubSongs = db.songs
          .find({
            selector: {
              isDeleted: { $ne: true },
              folderId: null,
            },
          })
          .$.subscribe((docs) => {
            if (!isSubscribed) return;
            cachedRootSongsCount = docs.length;
            setRootSongsCount(docs.length);
          });
      } catch (err) {
        console.error("Failed to query folders from RxDB", err);
        setIsLoading(false);
      }
    }

    void subscribeData();

    return () => {
      isSubscribed = false;
      if (rxSubFolders) rxSubFolders.unsubscribe();
      if (rxSubSongs) rxSubSongs.unsubscribe();
    };
  }, []);

  const createFolder = useCallback(
    async ({ name, parentId }: { name: string; parentId?: string | null }) => {
      setIsCreating(true);
      try {
        const db = await getDatabase();
        const trimmedName = name.trim();
        const parent = parentId ?? null;

        // Enforce Prisma schema rules locally
        await validateFolderRules(db, { name: trimmedName, parentId: parent });

        const now = new Date().toISOString();
        const newFolder = {
          id: crypto.randomUUID(),
          name: trimmedName,
          parentId: parent,
          songCount: 0,
          folderCount: 0,
          createdAt: now,
          updatedAt: now,
          _deleted: false,
        };

        const doc = await db.folders.insert(newFolder);
        if (parent) {
          await updateFolderCounts(db, parent);
        }
        const result = doc.toJSON() as Folder;
        track("folder_created", { parent_id: parent });
        showToast(t("workspaceData.hooks.folders.created", { name: result.name }), "success");
        return result;
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            (err as Error).message || t("workspaceData.hooks.folders.createError"),
            "error",
          );
        throw err;
      } finally {
        setIsCreating(false);
      }
    },
    [showToast, t, track],
  );

  const renameFolder = useCallback(
    async ({ id, name }: { id: string; name: string; updatedAt?: string }) => {
      setIsRenaming(true);
      try {
        const db = await getDatabase();
        const { folderDoc, songsToUpdate } = await validateFolderRename(db, id, name);

        const now = new Date().toISOString();
        await folderDoc.patch({
          name: name.trim(),
          updatedAt: now,
        });

        for (const { doc, newPath } of songsToUpdate) {
          await doc.patch({
            path: newPath,
            updatedAt: now,
          });
        }

        showToast(t("workspaceData.hooks.folders.renamed"), "success");
        track("folder_renamed");
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            (err as Error).message || t("workspaceData.hooks.folders.renameError"),
            "error",
          );
        throw err;
      } finally {
        setIsRenaming(false);
      }
    },
    [showToast, t, track],
  );

  const customizeFolder = useCallback(
    async ({
      id,
      color,
      icon,
    }: {
      id: string;
      color?: string;
      icon?: string;
      updatedAt?: string;
    }) => {
      try {
        const db = await getDatabase();
        const doc = await db.folders.findOne(id).exec();
        if (doc) {
          await doc.patch({
            ...(color !== undefined ? { color } : {}),
            ...(icon !== undefined ? { icon } : {}),
            updatedAt: new Date().toISOString(),
          });
        }
        showToast(t("workspaceData.hooks.folders.customized"), "success");
        track("folder_customized", {
          has_color: color !== undefined,
          has_icon: icon !== undefined,
        });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            (err as Error).message || t("workspaceData.hooks.folders.customizeError"),
            "error",
          );
        throw err;
      }
    },
    [showToast, t, track],
  );

  const moveFolder = useCallback(
    async (
      { id, parentId }: { id: string; parentId: string | null; updatedAt?: string },
      options: { silent?: boolean } = {},
    ) => {
      setIsMoving(true);
      try {
        const db = await getDatabase();
        await validateFolderRules(
          db,
          { id, parentId: parentId ?? null },
          { existingId: id, partial: true },
        );

        const doc = await db.folders.findOne(id).exec();
        if (doc) {
          const oldParentId = doc.parentId ?? null;
          const targetParentId = parentId ?? null;
          const now = new Date().toISOString();
          await doc.patch({
            parentId: targetParentId,
            updatedAt: now,
          });

          // Recalculate song paths for songs inside the moved folder
          // (mirrors server behavior; no-op while paths only embed the
          // folder name, but repairs any stale paths in this folder)
          const songsToUpdate = await computeFolderSongPaths(db, id);
          for (const { doc: songDoc, newPath } of songsToUpdate) {
            await songDoc.patch({
              path: newPath,
              updatedAt: now,
            });
          }

          if (oldParentId && oldParentId !== targetParentId) {
            await updateFolderCounts(db, oldParentId);
          }
          if (targetParentId && targetParentId !== oldParentId) {
            await updateFolderCounts(db, targetParentId);
          }
        }
        if (!options.silent) showToast(t("workspaceData.hooks.folders.moved"), "success");
        track("folder_moved", { parent_id: parentId ?? null });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast((err as Error).message || t("workspaceData.hooks.folders.moveError"), "error");
        throw err;
      } finally {
        setIsMoving(false);
      }
    },
    [showToast, t, track],
  );

  const deleteFolder = useCallback(
    async ({ id, action }: { id: string; action: "delete_songs" | "move_to_root" }) => {
      setIsDeleting(true);
      try {
        const db = await getDatabase();
        const now = new Date().toISOString();

        const purgeAt = getPurgeAt();

        const folderDoc = await db.folders.findOne(id).exec();
        const parentId = folderDoc?.parentId ?? null;
        if (folderDoc) {
          await folderDoc.patch({
            isDeleted: true,
            purgeAt,
            updatedAt: now,
          });
        }

        const songsInFolder = await db.songs
          .find({
            selector: {
              folderId: id,
              isDeleted: { $ne: true },
            },
          })
          .exec();

        for (const songDoc of songsInFolder) {
          if (action === "delete_songs") {
            await songDoc.patch({
              isDeleted: true,
              purgeAt,
              updatedAt: now,
            });
          } else {
            // no longer references the deleted folder ("Title.pro")
            const newPath = await computeSongPath(db, songDoc.title, null);
            await songDoc.patch({
              folderId: null,
              path: newPath,
              updatedAt: now,
            });
          }
        }

        const subfolders = await db.folders
          .find({
            selector: {
              parentId: id,
              isDeleted: { $ne: true },
            },
          })
          .exec();

        for (const sub of subfolders) {
          await sub.patch({
            parentId: null,
            updatedAt: now,
          });
        }

        if (parentId) {
          await updateFolderCounts(db, parentId);
        }

        showToast(t("workspaceData.hooks.folders.deleted"), "info");
        track("folder_deleted", { action });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            (typeof err.message === "string" && err.message) ||
              t("workspaceData.hooks.folders.deleteError"),
            "error",
          );
        throw err;
      } finally {
        setIsDeleting(false);
      }
    },
    [showToast, t, track],
  );

  const restoreFolder = useCallback(
    async (id: string) => {
      setIsRestoring(true);
      try {
        const db = await getDatabase();
        const doc = await db.folders.findOne(id).exec();
        if (doc) {
          let targetParentId = doc.parentId ?? null;
          if (targetParentId) {
            const parent = await db.folders.findOne(targetParentId).exec();
            if (!parent || parent.isDeleted || parent._deleted) {
              targetParentId = null;
            }
          }

          await doc.patch({
            isDeleted: false,
            _deleted: false,
            purgeAt: null,
            parentId: targetParentId,
            updatedAt: new Date().toISOString(),
          });

          await updateFolderCounts(db, id);
          if (targetParentId) {
            await updateFolderCounts(db, targetParentId);
          }
        }
        showToast(t("workspaceData.hooks.folders.restored"), "success");
        track("folder_restored");
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            (typeof err.message === "string" && err.message) ||
              t("workspaceData.hooks.folders.restoreError"),
            "error",
          );
        throw err;
      } finally {
        setIsRestoring(false);
      }
    },
    [showToast, t, track],
  );

  return {
    foldersQuery: {
      data: {
        folders,
        rootSongsCount,
      },
      isLoading,
      isPending: isLoading,
      isError: false,
      error: null,
      refetch: async () => {},
    },
    createFolder,
    renameFolder,
    customizeFolder,
    moveFolder,
    deleteFolder,
    restoreFolder,
    isCreating,
    isRenaming,
    isMoving,
    isDeleting,
    isRestoring,
  };
}
