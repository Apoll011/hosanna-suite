// SPDX-License-Identifier: AGPL-3.0-only
import type { Folder, Song } from "@hosanna/workspace-data/types";
import { computeDisabledMoveFolderIds } from "./folderTree";

export interface ExplorerDropSelection {
  folderIds: Iterable<string>;
  songIds: Iterable<string>;
}

export function canDropSelectionOnFolderTarget(
  selection: ExplorerDropSelection,
  targetFolderId: string | null,
  folders: readonly Folder[],
  songs: readonly Song[],
): boolean {
  const folderIds = Array.from(selection.folderIds);
  const songIds = Array.from(selection.songIds);
  if (folderIds.length === 0 && songIds.length === 0) return false;

  if (
    targetFolderId !== null &&
    computeDisabledMoveFolderIds(folderIds, folders).has(targetFolderId)
  ) {
    return false;
  }

  if (folderIds.length > 0) {
    const folderById = new Map(folders.map((folder) => [folder.id, folder]));
    const hasMovableFolder = folderIds.some((id) => {
      const folder = folderById.get(id);
      if (!folder) return false;
      return (folder.parentId ?? null) !== targetFolderId;
    });
    if (hasMovableFolder) return true;
  }

  if (songIds.length > 0) {
    const songById = new Map(songs.map((song) => [song.id, song]));
    return songIds.some((id) => {
      const song = songById.get(id);
      if (!song) return false;
      return (song.folderId ?? null) !== targetFolderId;
    });
  }

  return false;
}
