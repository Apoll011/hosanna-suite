/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { useCollectionsData, useFolders, useSongs } from "@hosanna/workspace-data/react";
import { getDatabase } from "@hosanna/workspace-data/db";
import { track } from "../lib/posthog";

export interface TrashItem {
  id: string;
  type: "folder" | "song" | "collection";
  name: string;
  updatedAt: string;
  purgeAt: string | null;
}

let cachedTrashMap = {
  folders: [] as TrashItem[],
  songs: [] as TrashItem[],
  collections: [] as TrashItem[],
};
let isTrashCached = false;

export function invalidateTrashCache(): void {
  cachedTrashMap = {
    folders: [],
    songs: [],
    collections: [],
  };
  isTrashCached = false;
}

function getCombinedTrashItems(): TrashItem[] {
  return [...cachedTrashMap.folders, ...cachedTrashMap.songs, ...cachedTrashMap.collections];
}

export function useTrash() {
  const [items, setItems] = useState<TrashItem[]>(() =>
    isTrashCached ? getCombinedTrashItems() : [],
  );
  const [isLoading, setIsLoading] = useState(() => !isTrashCached);

  const { restoreFolder, isRestoring: isRestoringFolder } = useFolders();
  const { restoreSong, isRestoring: isRestoringSong } = useSongs();
  const { restoreCollection, isRestoring: isRestoringCollection } = useCollectionsData();

  useEffect(() => {
    let isSubscribed = true;
    const subs: { unsubscribe: () => void }[] = [];

    async function subscribeTrash() {
      const db = await getDatabase();
      if (!isSubscribed) return;

      let receivedFolders = isTrashCached;
      let receivedSongs = isTrashCached;
      let receivedCollections = isTrashCached;

      const emit = () => {
        if (!receivedFolders || !receivedSongs || !receivedCollections) {
          return;
        }
        isTrashCached = true;
        setItems(getCombinedTrashItems());
        setIsLoading(false);
      };

      subs.push(
        db.folders.find({ selector: { isDeleted: true } }).$.subscribe((docs) => {
          if (!isSubscribed) return;
          cachedTrashMap.folders = docs.map((d) => ({
            id: d.id,
            type: "folder" as const,
            name: d.name,
            updatedAt: d.updatedAt,
            purgeAt: d.purgeAt ?? null,
          }));
          receivedFolders = true;
          emit();
        }),
      );

      subs.push(
        db.songs.find({ selector: { isDeleted: true } }).$.subscribe((docs) => {
          if (!isSubscribed) return;
          cachedTrashMap.songs = docs.map((d) => ({
            id: d.id,
            type: "song" as const,
            name: d.title,
            updatedAt: d.updatedAt,
            purgeAt: d.purgeAt ?? null,
          }));
          receivedSongs = true;
          emit();
        }),
      );

      subs.push(
        db.collections.find({ selector: { isDeleted: true } }).$.subscribe((docs) => {
          if (!isSubscribed) return;
          cachedTrashMap.collections = docs.map((d) => ({
            id: d.id,
            type: "collection" as const,
            name: d.name,
            updatedAt: d.updatedAt,
            purgeAt: d.purgeAt ?? null,
          }));
          receivedCollections = true;
          emit();
        }),
      );
    }

    void subscribeTrash();

    return () => {
      isSubscribed = false;
      subs.forEach((s) => s.unsubscribe());
    };
  }, []);

  const restoreItem = async (item: TrashItem) => {
    try {
      if (item.type === "folder") await restoreFolder(item.id);
      else if (item.type === "song") await restoreSong(item.id);
      else await restoreCollection(item.id);
      track("trash_item_restored", { item_type: item.type, outcome: "success" });
    } catch (error) {
      track("trash_item_restored", { item_type: item.type, outcome: "error" });
      throw error;
    }
  };

  return {
    items,
    isLoading,
    restoreItem,
    isRestoring: isRestoringFolder || isRestoringSong || isRestoringCollection,
  };
}
