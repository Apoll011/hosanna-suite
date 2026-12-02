/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { PrintModal } from "./PrintModal";
import type { PrintItem, PrintOptions, PrintPayload } from "./types";
import {
  AgendaEvent,
  Collection,
  Folder,
  ResponsibilityCategory,
  Service,
  Song,
} from "@hosanna/workspace-data/types";
import React, { createContext, useCallback, useContext, useState } from "react";
import { PrintRuntimeProvider, type PrintRuntime } from "./runtime";

export interface PrintContextValue {
  isPrintModalOpen: boolean;
  openPrintModal: (payload: PrintPayload) => void;
  closePrintModal: () => void;
  printSong: (song: Song, options?: Partial<PrintOptions>) => void;
  printSongs: (songs: Song[], title?: string, options?: Partial<PrintOptions>) => void;
  printFolder: (folder: Folder, songs?: Song[], options?: Partial<PrintOptions>) => void;
  printFolders: (
    foldersWithSongs: Array<{ folder: Folder; songs?: Song[] }>,
    title?: string,
    options?: Partial<PrintOptions>,
  ) => void;
  printCollection: (
    collection: Collection,
    songs?: Song[],
    options?: Partial<PrintOptions>,
  ) => void;
  printCollections: (
    collectionsWithSongs: Array<{ collection: Collection; songs?: Song[] }>,
    title?: string,
    options?: Partial<PrintOptions>,
  ) => void;
  printService: (service: Service, songs?: Song[], options?: Partial<PrintOptions>) => void;
  printServices: (
    servicesWithSongs: Array<{ service: Service; songs?: Song[] }>,
    title?: string,
    options?: Partial<PrintOptions>,
  ) => void;
  printEvent: (
    event: AgendaEvent,
    categories?: ResponsibilityCategory[],
    options?: Partial<PrintOptions>,
  ) => void;
  printEvents: (
    events: AgendaEvent[],
    categories?: ResponsibilityCategory[],
    title?: string,
    options?: Partial<PrintOptions>,
  ) => void;
  printBatch: (items: PrintItem[], title?: string, options?: Partial<PrintOptions>) => void;
}

const PrintContext = createContext<PrintContextValue | null>(null);

export const PrintProvider: React.FC<{
  children: React.ReactNode;
  runtime: PrintRuntime;
}> = ({ children, runtime }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [payload, setPayload] = useState<PrintPayload | null>(null);

  const openPrintModal = useCallback(
    (newPayload: PrintPayload) => {
      runtime.track("print_initiated", {
        kind: newPayload.items[0]?.type ?? "service",
        item_count: newPayload.items.length,
      });
      setPayload(newPayload);
      setIsOpen(true);
    },
    [runtime],
  );

  const closePrintModal = useCallback(() => {
    setIsOpen(false);
    setPayload(null);
  }, []);

  const printSong = useCallback(
    (song: Song, options?: Partial<PrintOptions>) => {
      openPrintModal({
        title: song.title,
        items: [{ type: "song", data: song }],
        options,
      });
    },
    [openPrintModal],
  );

  const printSongs = useCallback(
    (songs: Song[], title?: string, options?: Partial<PrintOptions>) => {
      openPrintModal({
        title: title || runtime.t("print.titles.songs", { count: songs.length }),
        items: songs.map((s) => ({ type: "song", data: s })),
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printFolder = useCallback(
    (folder: Folder, songs?: Song[], options?: Partial<PrintOptions>) => {
      openPrintModal({
        title: runtime.t("print.titles.folder", { name: folder.name }),
        items: [{ type: "folder", data: folder, songs }],
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printFolders = useCallback(
    (
      foldersWithSongs: Array<{ folder: Folder; songs?: Song[] }>,
      title?: string,
      options?: Partial<PrintOptions>,
    ) => {
      openPrintModal({
        title: title || runtime.t("print.titles.folders", { count: foldersWithSongs.length }),
        items: foldersWithSongs.map((f) => ({
          type: "folder",
          data: f.folder,
          songs: f.songs,
        })),
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printCollection = useCallback(
    (collection: Collection, songs?: Song[], options?: Partial<PrintOptions>) => {
      openPrintModal({
        title: runtime.t("print.titles.collection", { name: collection.name }),
        items: [{ type: "collection", data: collection, songs }],
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printCollections = useCallback(
    (
      collectionsWithSongs: Array<{ collection: Collection; songs?: Song[] }>,
      title?: string,
      options?: Partial<PrintOptions>,
    ) => {
      openPrintModal({
        title:
          title || runtime.t("print.titles.collections", { count: collectionsWithSongs.length }),
        items: collectionsWithSongs.map((c) => ({
          type: "collection",
          data: c.collection,
          songs: c.songs,
        })),
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printService = useCallback(
    (service: Service, songs?: Song[], options?: Partial<PrintOptions>) => {
      openPrintModal({
        title: runtime.t("print.titles.service", { name: service.name }),
        items: [{ type: "service", data: service, songs }],
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printServices = useCallback(
    (
      servicesWithSongs: Array<{ service: Service; songs?: Song[] }>,
      title?: string,
      options?: Partial<PrintOptions>,
    ) => {
      openPrintModal({
        title: title || runtime.t("print.titles.services", { count: servicesWithSongs.length }),
        items: servicesWithSongs.map((s) => ({
          type: "service",
          data: s.service,
          songs: s.songs,
        })),
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printEvent = useCallback(
    (
      event: AgendaEvent,
      categories?: ResponsibilityCategory[],
      options?: Partial<PrintOptions>,
    ) => {
      openPrintModal({
        title: runtime.t("print.titles.event", { name: event.title }),
        items: [{ type: "event", data: event, categories }],
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printEvents = useCallback(
    (
      events: AgendaEvent[],
      categories?: ResponsibilityCategory[],
      title?: string,
      options?: Partial<PrintOptions>,
    ) => {
      openPrintModal({
        title: title || runtime.t("print.titles.events", { count: events.length }),
        items: events.map((e) => ({
          type: "event",
          data: e,
          categories,
        })),
        options,
      });
    },
    [openPrintModal, runtime],
  );

  const printBatch = useCallback(
    (items: PrintItem[], title?: string, options?: Partial<PrintOptions>) => {
      openPrintModal({
        title: title || runtime.t("print.titles.batch", { count: items.length }),
        items,
        options,
      });
    },
    [openPrintModal, runtime],
  );

  return (
    <PrintRuntimeProvider value={runtime}>
      <PrintContext.Provider
        value={{
          isPrintModalOpen: isOpen,
          openPrintModal,
          closePrintModal,
          printSong,
          printSongs,
          printFolder,
          printFolders,
          printCollection,
          printCollections,
          printService,
          printServices,
          printEvent,
          printEvents,
          printBatch,
        }}
      >
        {children}
        <PrintModal isOpen={isOpen} onClose={closePrintModal} payload={payload} />
      </PrintContext.Provider>
    </PrintRuntimeProvider>
  );
};

export function usePrint(): PrintContextValue {
  const ctx = useContext(PrintContext);
  if (!ctx) {
    throw new Error("usePrint must be used within a PrintProvider");
  }
  return ctx;
}
