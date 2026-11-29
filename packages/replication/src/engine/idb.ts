/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Low-level IndexedDB helpers.
 * No external dependencies. No abstractions beyond what the engine needs.
 */

// Lazy import to avoid a circular dependency with host database modules.
// We only call resetDatabase() inside event handlers, never at module-load time.
let _resetDatabase: (() => void) | null = null;
export function _registerResetDatabase(fn: () => void): void {
  _resetDatabase = fn;
}

export function isConnectionClosedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: unknown }).name;
  const message = (err as { message?: unknown }).message;
  const msg = typeof message === "string" ? message : "";
  if (name === "AbortError") {
    return msg === "" || /connection|closing/i.test(msg);
  }
  if (name === "InvalidStateError") {
    return /closing|closed/i.test(msg);
  }
  return false;
}

function handleConnectionClosed(op: string): void {
  console.warn(`[hosana-idb] ${op} aborted (connection closed)`);
  _resetDatabase?.();
}

function runReadRequest<T>(
  db: IDBDatabase,
  store: string,
  op: string,
  fallback: T,
  start: (os: IDBObjectStore) => IDBRequest,
  mapResult: (result: unknown) => T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const settleFallback = () => {
      if (settled) return;
      settled = true;
      handleConnectionClosed(op);
      resolve(fallback);
    };
    const settleError = (err: unknown) => {
      if (settled) return;
      if (isConnectionClosedError(err)) {
        settleFallback();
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
          settleFallback();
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
  return new Promise((resolve, reject) => {
    let settled = false;
    const settleSkip = () => {
      if (settled) return;
      settled = true;
      handleConnectionClosed(op);
      resolve();
    };
    const settleError = (err: unknown) => {
      if (settled) return;
      if (isConnectionClosedError(err)) {
        settleSkip();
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
          settleSkip();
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
 * Key improvements over a naive open:
 * - `onblocked` logs when another connection holds an older version.
 * - `onversionchange` / `onclose` clear the host singleton so the next open
 *   gets a fresh connection instead of a closed one.
 */
export function openIDB(
  name: string,
  version: number,
  upgrade: (db: IDBDatabase, oldVersion: number) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);

    req.onupgradeneeded = (e) => {
      upgrade((e.target as IDBOpenDBRequest).result, e.oldVersion);
    };

    req.onsuccess = () => {
      const db = req.result;

      const onConnectionClosed = (reason: string) => {
        console.warn(`[hosana-idb] connection closed (${reason}) — resetting singleton`);
        _resetDatabase?.();
      };

      db.onversionchange = () => {
        console.warn("[hosana-idb] versionchange received — closing connection to allow upgrade");
        db.close();
        onConnectionClosed("versionchange");
      };

      db.onclose = () => {
        onConnectionClosed("close");
      };

      resolve(db);
    };

    req.onerror = () => reject(req.error);

    req.onblocked = () => {
      console.warn(
        "[hosana-idb] open blocked – another tab or connection holds the DB at an older version. " +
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
    undefined,
    (os) => os.get(key),
    (result) => result as T | undefined,
  );
}

export function idbGetAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return runReadRequest<T[]>(
    db,
    store,
    "idbGetAll",
    [],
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
    [],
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
    0,
    (os) => os.count(),
    (result) => (typeof result === "number" ? result : 0),
  );
}
