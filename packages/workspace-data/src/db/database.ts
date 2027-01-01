/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Shared Hosanna workspace database over `@hosanna/replication`.
 *
 * The database singleton and its collections survive transient IndexedDB
 * connection closures: the connection is reopened on demand and collections
 * persist through the latest handle. An explicit `resetDatabase()` discards
 * the singleton so callers can delete or reseed the database.
 */

import { parseChordPro } from "@hosanna/chordpro";
import {
  HosanaCollection,
  idbGetAll,
  isConnectionClosed,
  isConnectionClosedError,
  openIDB,
} from "@hosanna/replication";
import {
  recalculateAllDerivedCounts,
  recalculateCollectionCounts,
  recalculateFolderCounts,
} from "./counts";
import { getMainDbName } from "./dbNames";
import { META_STORE } from "./orgScope";
import type {
  AgendaEventDocType,
  AvailabilityBlockoutDocType,
  CollectionDocType,
  FolderDocType,
  ResponsibilityDefinitionDocType,
  ServiceDocType,
  SongDocType,
} from "./schemas";

// Bump this number whenever store structure changes (new indexes etc.).
// v2: collections store.
// v3: `meta` store: durable org-slug stamp for local data isolation.
// v4: responsibilityDefinitions store.
// v5: availabilityBlockouts store.
// Note: Checkpoints are stored in a SEPARATE dedicated IDB ("hosana_checkpoints")
// so they survive even if the main data IDB is wiped.
// Demo/onboarding uses `hosana_idb_demo` via getMainDbName().
const DB_VERSION = 5;

export class DatabaseResetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseResetError";
  }
}

export function isDatabaseResetError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: unknown; message?: unknown };
  if (record.name === "DatabaseResetError") return true;
  return typeof record.message === "string" && /\[hosana-db\].*reset/.test(record.message);
}

const STORE_SONGS = "songs";
const STORE_FOLDERS = "folders";
const STORE_COLLECTIONS = "collections";
const STORE_SERVICES = "services";
const STORE_AGENDA = "agendaEvents";
const STORE_RESPONSIBILITIES = "responsibilityDefinitions";
const STORE_AVAILABILITY = "availabilityBlockouts";

// HosanaCollection<T> requires T extends AnyDoc = {id:string} & Record<string,unknown>.
// Our doc types have explicit fields but no index signature.
// We cast them to "T & Record<string,unknown>" so TypeScript accepts them as
// AnyDoc while preserving all the named field types on the collection's generic.

type AsSongDoc = SongDocType & Record<string, unknown>;
type AsFolderDoc = FolderDocType & Record<string, unknown>;
type AsCollectionDoc = CollectionDocType & Record<string, unknown>;
type AsServiceDoc = ServiceDocType & Record<string, unknown>;
type AsAgendaDoc = AgendaEventDocType & Record<string, unknown>;
type AsResponsibilityDefinitionDoc = ResponsibilityDefinitionDocType & Record<string, unknown>;
type AsAvailabilityBlockoutDoc = AvailabilityBlockoutDocType & Record<string, unknown>;

export interface DatabaseConnection {
  resolve: () => Promise<IDBDatabase>;
}

export interface HosanaDatabaseCollections {
  songs: HosanaCollection<AsSongDoc>;
  folders: HosanaCollection<AsFolderDoc>;
  collections: HosanaCollection<AsCollectionDoc>;
  services: HosanaCollection<AsServiceDoc>;
  agendaEvents: HosanaCollection<AsAgendaDoc>;
  responsibilityDefinitions: HosanaCollection<AsResponsibilityDefinitionDoc>;
  availabilityBlockouts: HosanaCollection<AsAvailabilityBlockoutDoc>;
}

export type HosanaDatabase = HosanaDatabaseCollections & {
  /** @internal underlying IndexedDB handle (meta store, health checks). */
  readonly _idb: IDBDatabase;
  /** @internal */
  readonly _connection: DatabaseConnection;
};

let dbSingleton: HosanaDatabase | null = null;
let dbPromise: Promise<HosanaDatabase> | null = null;
let currentIdb: IDBDatabase | null = null;
let idbPromise: Promise<IDBDatabase> | null = null;
let openGeneration = 0;

export function getDatabaseGeneration(): number {
  return openGeneration;
}

export function getDatabaseLifecycleState(): {
  generation: number;
  hasSingleton: boolean;
  hasPendingOpen: boolean;
  hasConnection: boolean;
} {
  return {
    generation: openGeneration,
    hasSingleton: dbSingleton !== null,
    hasPendingOpen: dbPromise !== null,
    hasConnection: currentIdb !== null && !isConnectionClosed(currentIdb),
  };
}

function upgradeMainDatabase(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    const songsStore = db.createObjectStore(STORE_SONGS, { keyPath: "id" });
    songsStore.createIndex("updatedAt", "updatedAt");
    songsStore.createIndex("folderId", "folderId");
    songsStore.createIndex("isDeleted", "isDeleted");
    songsStore.createIndex("path", "path");

    const foldersStore = db.createObjectStore(STORE_FOLDERS, {
      keyPath: "id",
    });
    foldersStore.createIndex("updatedAt", "updatedAt");
    foldersStore.createIndex("isDeleted", "isDeleted");
    foldersStore.createIndex("parentId", "parentId");

    const servicesStore = db.createObjectStore(STORE_SERVICES, {
      keyPath: "id",
    });
    servicesStore.createIndex("updatedAt", "updatedAt");
    servicesStore.createIndex("isDeleted", "isDeleted");
    servicesStore.createIndex("archived", "archived");

    const agendaStore = db.createObjectStore(STORE_AGENDA, { keyPath: "id" });
    agendaStore.createIndex("updatedAt", "updatedAt");
    agendaStore.createIndex("date", "date");
    agendaStore.createIndex("isDeleted", "isDeleted");
  }

  if (oldVersion < 2) {
    if (!db.objectStoreNames.contains(STORE_COLLECTIONS)) {
      const collectionsStore = db.createObjectStore(STORE_COLLECTIONS, {
        keyPath: "id",
      });
      collectionsStore.createIndex("updatedAt", "updatedAt");
      collectionsStore.createIndex("isDeleted", "isDeleted");
    }
  }

  if (oldVersion < 3) {
    if (!db.objectStoreNames.contains(META_STORE)) {
      db.createObjectStore(META_STORE, { keyPath: "key" });
    }
  }

  if (oldVersion < 4) {
    if (!db.objectStoreNames.contains(STORE_RESPONSIBILITIES)) {
      const responsibilitiesStore = db.createObjectStore(STORE_RESPONSIBILITIES, {
        keyPath: "id",
      });
      responsibilitiesStore.createIndex("updatedAt", "updatedAt");
      responsibilitiesStore.createIndex("sortOrder", "sortOrder");
    }
  }

  if (oldVersion < 5) {
    if (!db.objectStoreNames.contains(STORE_AVAILABILITY)) {
      const availabilityStore = db.createObjectStore(STORE_AVAILABILITY, {
        keyPath: "id",
      });
      availabilityStore.createIndex("updatedAt", "updatedAt");
      availabilityStore.createIndex("memberId", "memberId");
      availabilityStore.createIndex("startDate", "startDate");
    }
  }
}

export function getDatabaseConnection(): Promise<IDBDatabase> {
  if (currentIdb && !isConnectionClosed(currentIdb)) {
    return Promise.resolve(currentIdb);
  }
  if (idbPromise) return idbPromise;

  const gen = openGeneration;
  let handle: IDBDatabase | null = null;
  let promiseRef: Promise<IDBDatabase> | null = null;
  const promise = (async () => {
    const opened = await openIDB(getMainDbName(), DB_VERSION, upgradeMainDatabase, {
      onClose: () => {
        if (currentIdb === handle) currentIdb = null;
        if (idbPromise === promiseRef) idbPromise = null;
      },
    });
    handle = opened;
    if (gen !== openGeneration) {
      try {
        opened.close();
      } catch {}
      throw new DatabaseResetError("[hosana-db] connection superseded by database reset");
    }
    if (currentIdb && currentIdb !== opened && !isConnectionClosed(currentIdb)) {
      try {
        opened.close();
      } catch {}
      return currentIdb;
    }
    currentIdb = opened;
    return opened;
  })();
  promiseRef = promise;
  idbPromise = promise;
  return promise.finally(() => {
    if (idbPromise === promiseRef) idbPromise = null;
  });
}

interface RawSnapshot {
  songs: AsSongDoc[];
  folders: AsFolderDoc[];
  collections: AsCollectionDoc[];
  services: AsServiceDoc[];
  agenda: AsAgendaDoc[];
  responsibilities: AsResponsibilityDefinitionDoc[];
  availability: AsAvailabilityBlockoutDoc[];
}

async function readSnapshot(idb: IDBDatabase): Promise<RawSnapshot> {
  const [songs, folders, collections, services, agenda, responsibilities, availability] =
    await Promise.all([
      idbGetAll<AsSongDoc>(idb, STORE_SONGS),
      idbGetAll<AsFolderDoc>(idb, STORE_FOLDERS),
      idbGetAll<AsCollectionDoc>(idb, STORE_COLLECTIONS),
      idbGetAll<AsServiceDoc>(idb, STORE_SERVICES),
      idbGetAll<AsAgendaDoc>(idb, STORE_AGENDA),
      idbGetAll<AsResponsibilityDefinitionDoc>(idb, STORE_RESPONSIBILITIES),
      idbGetAll<AsAvailabilityBlockoutDoc>(idb, STORE_AVAILABILITY),
    ]);
  return { songs, folders, collections, services, agenda, responsibilities, availability };
}

async function readSnapshotWithReconnect(): Promise<{ idb: IDBDatabase; raw: RawSnapshot }> {
  let idb = await getDatabaseConnection();
  try {
    return { idb, raw: await readSnapshot(idb) };
  } catch (err) {
    if (!isConnectionClosedError(err)) throw err;
    if (currentIdb === idb) currentIdb = null;
    idb = await getDatabaseConnection();
    try {
      return { idb, raw: await readSnapshot(idb) };
    } catch (retryErr) {
      if (isConnectionClosedError(retryErr) && currentIdb === idb) currentIdb = null;
      throw retryErr;
    }
  }
}

export function getDatabase(): Promise<HosanaDatabase> {
  if (dbSingleton) {
    const current = dbSingleton;
    return getDatabaseConnection().then(() => {
      if (dbSingleton !== current) {
        throw new DatabaseResetError("[hosana-db] database was reset");
      }
      return current;
    });
  }
  if (!dbPromise) {
    const pending = openDatabase().catch((err) => {
      if (dbPromise === pending) dbPromise = null;
      throw err;
    });
    dbPromise = pending;
  }
  return dbPromise;
}

async function openDatabase(): Promise<HosanaDatabase> {
  const gen = openGeneration;
  const { idb, raw } = await readSnapshotWithReconnect();
  if (gen !== openGeneration) {
    throw new DatabaseResetError("[hosana-db] database reset during open");
  }

  const initialFolders = recalculateFolderCounts(raw.folders, raw.songs);
  const initialCollections = recalculateCollectionCounts(raw.collections, raw.songs);

  let databaseRef: HosanaDatabase;
  let committed = false;
  const assertGenerationCurrent = () => {
    if (gen !== openGeneration) {
      throw new DatabaseResetError(
        committed
          ? "[hosana-db] database was reset"
          : "[hosana-db] database reset during open",
      );
    }
    if (committed && dbSingleton !== databaseRef) {
      throw new DatabaseResetError("[hosana-db] database was reset");
    }
  };
  const connection: DatabaseConnection = {
    resolve: async () => {
      assertGenerationCurrent();
      return getDatabaseConnection();
    },
  };

  const database: HosanaDatabase = {
    get _idb() {
      return currentIdb ?? idb;
    },
    _connection: connection,
    songs: new HosanaCollection<AsSongDoc>(idb, STORE_SONGS, raw.songs, {
      localFields: ["score"],
      computedFields: {
        score: (song) => parseChordPro(song.content).score(),
      },
      resolveDb: connection.resolve,
    }),
    folders: new HosanaCollection<AsFolderDoc>(idb, STORE_FOLDERS, initialFolders, {
      localFields: ["songCount", "folderCount"],
      resolveDb: connection.resolve,
    }),
    collections: new HosanaCollection<AsCollectionDoc>(idb, STORE_COLLECTIONS, initialCollections, {
      localFields: ["songCount"],
      resolveDb: connection.resolve,
    }),
    services: new HosanaCollection<AsServiceDoc>(idb, STORE_SERVICES, raw.services, {
      resolveDb: connection.resolve,
    }),
    agendaEvents: new HosanaCollection<AsAgendaDoc>(idb, STORE_AGENDA, raw.agenda, {
      resolveDb: connection.resolve,
    }),
    responsibilityDefinitions: new HosanaCollection<AsResponsibilityDefinitionDoc>(
      idb,
      STORE_RESPONSIBILITIES,
      raw.responsibilities,
      { resolveDb: connection.resolve },
    ),
    availabilityBlockouts: new HosanaCollection<AsAvailabilityBlockoutDoc>(
      idb,
      STORE_AVAILABILITY,
      raw.availability,
      { resolveDb: connection.resolve },
    ),
  };
  databaseRef = database;

  try {
    await recalculateAllDerivedCounts(database);
  } catch (err) {
    if (isDatabaseResetError(err)) {
      throw new DatabaseResetError("[hosana-db] database reset during open");
    }
    throw err;
  }
  if (gen !== openGeneration) {
    throw new DatabaseResetError("[hosana-db] database reset during open");
  }

  committed = true;
  dbSingleton = database;
  return database;
}

/**
 * Bust the DB singleton so the next `getDatabase()` call reopens IDB fresh.
 * Call this after deleting the IndexedDB (e.g. demo logout / wipe).
 */
export function resetDatabase(): void {
  openGeneration += 1;
  dbPromise = null;
  dbSingleton = null;
  idbPromise = null;
  const handle = currentIdb;
  currentIdb = null;
  if (handle) {
    try {
      handle.close();
    } catch {}
  }
}

/**
 * Close the open IndexedDB connection and bust the singleton.
 * Required before deleting a database in the same tab, otherwise the delete
 * request stays blocked and the old data survives the wipe.
 */
export async function closeDatabase(): Promise<void> {
  const pendingConnection = idbPromise;
  const pendingDatabase = dbPromise;
  resetDatabase();
  if (pendingConnection) {
    try {
      (await pendingConnection).close();
    } catch {}
  } else if (pendingDatabase) {
    try {
      await pendingDatabase;
    } catch {}
  }
}
