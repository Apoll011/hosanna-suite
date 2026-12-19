/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Low-level IndexedDB helpers.
 * No external dependencies. No abstractions beyond what the engine needs.
 */

// Lazy import to avoid a circular dependency with host database modules.
// Legacy hook for callers that did not register per-connection close handlers.
let _resetDatabase: (() => void) | null = null;
export function _registerResetDatabase(fn: () => void): void {
  _resetDatabase = fn;
}

export type ConnectionCloseReason = "operation" | "close" | "versionchange";

export interface OpenIDBOptions {
  /** Called once when this connection closes or receives a versionchange. */
  onClose?: (reason: ConnectionCloseReason) => void;
}

const closedConnections = new WeakSet<IDBDatabase>();
const closeHandlers = new WeakMap<IDBDatabase, (reason: ConnectionCloseReason) => void>();

export function isConnectionClosedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: unknown }).name;
  const message = (err as { message?: unknown }).message;
  const msg = typeof message === "string" ? message : "";
  if (name === "ConnectionClosedError") return true;
  if (name === "AbortError") {
    return msg === "" || /connection|closing/i.test(msg);
  }
  if (name === "InvalidStateError") {
    return /closing|closed/i.test(msg);
  }
  return false;
}

export function createConnectionClosedError(op: string): Error {
  const err = new Error(`[hosana-idb] ${op} aborted (connection closed)`);
  err.name = "ConnectionClosedError";
  return err;
}

function markConnectionClosed(
  db: IDBDatabase,
  reason: ConnectionCloseReason,
  op?: string,
): void {
  if (closedConnections.has(db)) return;
  closedConnections.add(db);

  if (reason === "operation") {
    console.warn(`[hosana-idb] ${op ?? "operation"} aborted (connection closed)`);
  } else if (reason === "close") {
    console.warn("[hosana-idb] connection closed (close)");
  }

  const handler = closeHandlers.get(db);
  closeHandlers.delete(db);
  if (handler) {
    try {
      handler(reason);
    } catch (err) {
      console.error("[hosana-idb] close handler failed:", err);
    }
  } else {
    try {
      _resetDatabase?.();
    } catch {}
  }
}

export function isConnectionClosed(db: IDBDatabase): boolean {
  if (closedConnections.has(db)) return true;
  try {
    void db.objectStoreNames.length;
    return false;
  } catch (err) {
    if (isConnectionClosedError(err)) {
      markConnectionClosed(db, "operation", "connection-check");
      return true;
    }
    return false;
  }
}

function runReadRequest<T>(
  db: IDBDatabase,
  store: string,
  op: string,
  start: (os: IDBObjectStore) => IDBRequest,
  mapResult: (result: unknown) => T,
): Promise<T> {
  if (isConnectionClosed(db)) {
    return Promise.reject(createConnectionClosedError(op));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const failClosed = () => {
      if (settled) return;
      settled = true;
      markConnectionClosed(db, "operation", op);
      reject(createConnectionClosedError(op));
    };
    const settleError = (err: unknown) => {
      if (settled) return;
      if (err == null || isConnectionClosedError(err)) {
        failClosed();
        return;
      }
      settled = true;
      reject(err);
    };

    try {
      const tx = db.transaction(store, "readonly");
      const req = start(tx.objectStore(store));
      req.onsuccess = () => {
        if (settled) return;
        settled = true;
        resolve(mapResult(req.result));
      };
      req.onerror = () => settleError(req.error);
      tx.onerror = () => settleError(tx.error);
      tx.onabort = () => {
        if (tx.error == null) {
          failClosed();
          return;
        }
        settleError(tx.error);
      };
    } catch (err) {
      settleError(err);
    }
  });
}

function runWriteTx(
  db: IDBDatabase,
  store: string,
  op: string,
  write: (os: IDBObjectStore) => void,
): Promise<void> {
  if (isConnectionClosed(db)) {
    return Promise.reject(createConnectionClosedError(op));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const failClosed = () => {
      if (settled) return;
      settled = true;
      markConnectionClosed(db, "operation", op);
      reject(createConnectionClosedError(op));
    };
    const settleError = (err: unknown) => {
      if (settled) return;
      if (err == null || isConnectionClosedError(err)) {
        failClosed();
        return;
      }
      settled = true;
      reject(err);
    };

    try {
      const tx = db.transaction(store, "readwrite");
      write(tx.objectStore(store));
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onerror = () => settleError(tx.error);
      tx.onabort = () => {
        if (tx.error == null) {
          failClosed();
          return;
        }
        settleError(tx.error);
      };
    } catch (err) {
      settleError(err);
    }
  });
}

/**
 * Open an IndexedDB database.
 *
 * - `onblocked` logs when another connection holds an older version.
 * - `onversionchange` / `onclose` notify only this connection's handler.
 */
export function openIDB(
  name: string,
  version: number,
  upgrade: (db: IDBDatabase, oldVersion: number) => void,
  options: OpenIDBOptions = {},
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);

    req.onupgradeneeded = (e) => {
      upgrade((e.target as IDBOpenDBRequest).result, e.oldVersion);
    };

    req.onsuccess = () => {
      const db = req.result;

      if (options.onClose) {
        closeHandlers.set(db, options.onClose);
      }

      db.onversionchange = () => {
        console.warn(
          "[hosana-idb] versionchange received: closing connection to allow upgrade",
        );
        try {
          db.close();
        } catch {}
        markConnectionClosed(db, "versionchange");
      };

      db.onclose = () => {
        markConnectionClosed(db, "close");
      };

      resolve(db);
    };

    req.onerror = () => reject(req.error);

    req.onblocked = () => {
      console.warn(
        "[hosana-idb] open blocked: another tab or connection holds the DB at an older version. " +
          "Close other tabs or reload them to unblock.",
      );
    };
  });
}

export function idbGet<T>(db: IDBDatabase, store: string, key: string): Promise<T | undefined> {
  return runReadRequest<T | undefined>(
    db,
    store,
    "idbGet",
    (os) => os.get(key),
    (result) => result as T | undefined,
  );
}

export function idbGetAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return runReadRequest<T[]>(
    db,
    store,
    "idbGetAll",
    (os) => os.getAll(),
    (result) => (result as T[]) ?? [],
  );
}

export function idbGetAllByIndex<T>(
  db: IDBDatabase,
  store: string,
  indexName: string,
  query: IDBKeyRange | IDBValidKey,
): Promise<T[]> {
  return runReadRequest<T[]>(
    db,
    store,
    "idbGetAllByIndex",
    (os) => os.index(indexName).getAll(query),
    (result) => (result as T[]) ?? [],
  );
}

/** Atomically put multiple records in a single readwrite transaction. */
export function idbBulkPut<T>(db: IDBDatabase, store: string, docs: T[]): Promise<void> {
  if (docs.length === 0) return Promise.resolve();
  return runWriteTx(db, store, "idbBulkPut", (os) => {
    for (const doc of docs) os.put(doc);
  });
}

/** Put a single record. */
export function idbPut<T>(db: IDBDatabase, store: string, doc: T): Promise<void> {
  return runWriteTx(db, store, "idbPut", (os) => {
    os.put(doc);
  });
}

/** Delete a single record by key. */
export function idbDelete(db: IDBDatabase, store: string, key: string): Promise<void> {
  return runWriteTx(db, store, "idbDelete", (os) => {
    os.delete(key);
  });
}

/** Atomically delete multiple records in a single readwrite transaction. */
export function idbBulkDelete(db: IDBDatabase, store: string, keys: string[]): Promise<void> {
  if (keys.length === 0) return Promise.resolve();
  return runWriteTx(db, store, "idbBulkDelete", (os) => {
    for (const key of keys) os.delete(key);
  });
}

/** Clear all records from a store. */
export function idbClear(db: IDBDatabase, store: string): Promise<void> {
  return runWriteTx(db, store, "idbClear", (os) => {
    os.clear();
  });
}

/**
 * Count records in a store (cheap IDB cursor-free count).
 * Useful for health-checks (e.g. detect accidental wipe).
 */
export function idbCount(db: IDBDatabase, store: string): Promise<number> {
  return runReadRequest<number>(
    db,
    store,
    "idbCount",
    (os) => os.count(),
    (result) => (typeof result === "number" ? result : 0),
  );
}
