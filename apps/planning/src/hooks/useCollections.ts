import {
  invalidateCollectionsCache,
  loadCollectionSongs,
  useCollectionData,
  useCollectionsData,
} from "@hosanna/workspace-data/react";
import type { Collection, Song } from "@hosanna/workspace-data/types";
import { useCallback } from "react";
import type { PrintOptions } from "@hosanna/print/types";
import { usePrint } from "@hosanna/print";

export { invalidateCollectionsCache };

export function useCollections() {
  const data = useCollectionsData();
  const { getCollectionSongs } = data;
  const { printCollection: openPrintCollection, printCollections: openPrintCollections } =
    usePrint();

  const printCollection = useCallback(
    async (collection: Collection, songs?: Song[], options?: Partial<PrintOptions>) => {
      const resolvedSongs = songs ?? (await getCollectionSongs(collection.id));
      openPrintCollection(collection, resolvedSongs, options);
    },
    [getCollectionSongs, openPrintCollection],
  );

  const printCollections = useCallback(
    async (collections: Collection[], options?: Partial<PrintOptions>) => {
      const collectionsWithSongs = await Promise.all(
        collections.map(async (collection) => ({
          collection,
          songs: await getCollectionSongs(collection.id),
        })),
      );
      openPrintCollections(collectionsWithSongs, undefined, options);
    },
    [getCollectionSongs, openPrintCollections],
  );

  return { ...data, printCollection, printCollections };
}

export function useCollection(id: string | null) {
  const data = useCollectionData(id);
  const { printCollection: openPrintCollection } = usePrint();

  const printCollection = useCallback(
    async (songs?: Song[], options?: Partial<PrintOptions>) => {
      if (!data.data) return;
      const resolvedSongs = songs ?? (await loadCollectionSongs(data.data.id));
      openPrintCollection(data.data, resolvedSongs, options);
    },
    [data.data, openPrintCollection],
  );

  return { ...data, printCollection };
}
