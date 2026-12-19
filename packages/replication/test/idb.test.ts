// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  _registerResetDatabase,
  idbBulkDelete,
  idbBulkPut,
  idbClear,
  idbCount,
  idbDelete,
  idbGet,
  idbGetAll,
  idbGetAllByIndex,
  idbPut,
  isConnectionClosedError,
  openIDB,
} from "../src/engine/idb.js";

function makeDomError(name: string, message: string): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

function makeMockDb(
  mode: "req-error" | "tx-abort" | "tx-abort-null" | "sync-throw",
  error?: Error,
): { db: IDBDatabase; transactions: number } {
  const state = { transactions: 0 };
  const txFn = () => {
    state.transactions += 1;
    if (mode === "sync-throw") {
      throw error ?? makeDomError("InvalidStateError", "The database connection is closing.");
    }

    const req: Record<string, unknown> = {
      error: null,
      result: undefined,
      onsuccess: null,
      onerror: null,
    };

    const tx: Record<string, unknown> = {
      error: null,
      oncomplete: null,
      onerror: null,
      onabort: null,
      objectStore: () => {
        const os = {
          get: () => req,
          getAll: () => req,
          count: () => req,
          put: () => req,
          delete: () => req,
          clear: () => req,
          index: () => ({ getAll: () => req }),
        };
        return os;
      },
    };

    queueMicrotask(() => {
      if (mode === "req-error") {
        req.error = error ?? null;
        const onerror = req.onerror as (() => void) | null;
        onerror?.();
      } else if (mode === "tx-abort") {
        tx.error = error ?? null;
        const onabort = tx.onabort as (() => void) | null;
        onabort?.();
      } else if (mode === "tx-abort-null") {
        tx.error = null;
        const onabort = tx.onabort as (() => void) | null;
        onabort?.();
      }
    });

    return tx;
  };

  return {
    db: { transaction: txFn } as unknown as IDBDatabase,
    transactions: state.transactions,
  };
}

describe("isConnectionClosedError", () => {
  it("matches Chrome connection-closed AbortError and InvalidStateError", () => {
    assert.equal(
      isConnectionClosedError(makeDomError("AbortError", "The connection was closed.")),
      true,
    );
    assert.equal(
      isConnectionClosedError(
        makeDomError("InvalidStateError", "The database connection is closing."),
      ),
      true,
    );
    assert.equal(isConnectionClosedError(makeDomError("ConstraintError", "Key exists")), false);
    assert.equal(isConnectionClosedError(null), false);
  });
});

describe("idb helpers on closed connection", () => {
  afterEach(() => {
    _registerResetDatabase(() => {});
  });

  it("rejects closed-connection operations and notifies the legacy reset once per handle", async () => {
    let resetCalls = 0;
    _registerResetDatabase(() => {
      resetCalls += 1;
    });

    const closedErr = makeDomError("AbortError", "The connection was closed.");
    const read = makeMockDb("req-error", closedErr);
    const write = makeMockDb("tx-abort", closedErr);

    await assert.rejects(() => idbGet(read.db, "songs", "1"), { name: "ConnectionClosedError" });
    await assert.rejects(() => idbGetAll(read.db, "songs"), { name: "ConnectionClosedError" });
    await assert.rejects(() => idbGetAllByIndex(read.db, "songs", "updatedAt", "2026"), {
      name: "ConnectionClosedError",
    });
    await assert.rejects(() => idbCount(read.db, "songs"), { name: "ConnectionClosedError" });

    await assert.rejects(() => idbPut(write.db, "songs", { id: "1" }), {
      name: "ConnectionClosedError",
    });
    await assert.rejects(() => idbBulkPut(write.db, "songs", [{ id: "1" }]), {
      name: "ConnectionClosedError",
    });
    await assert.rejects(() => idbDelete(write.db, "songs", "1"), {
      name: "ConnectionClosedError",
    });
    await assert.rejects(() => idbBulkDelete(write.db, "songs", ["1"]), {
      name: "ConnectionClosedError",
    });
    await assert.rejects(() => idbClear(write.db, "songs"), { name: "ConnectionClosedError" });

    assert.equal(resetCalls, 2);
  });

  it("rejects synchronous InvalidStateError and null tx.onabort without fallback results", async () => {
    let resetCalls = 0;
    _registerResetDatabase(() => {
      resetCalls += 1;
    });

    const sync = makeMockDb("sync-throw");
    const nullAbort = makeMockDb("tx-abort-null");

    await assert.rejects(() => idbGet(sync.db, "songs", "1"), { name: "ConnectionClosedError" });
    await assert.rejects(() => idbPut(nullAbort.db, "songs", { id: "1" }), {
      name: "ConnectionClosedError",
    });

    assert.equal(resetCalls, 2);
  });

  it("still rejects non-connection-closed errors without resetting", async () => {
    let resetCalls = 0;
    _registerResetDatabase(() => {
      resetCalls += 1;
    });

    const constraintErr = makeDomError("ConstraintError", "Key already exists");
    const read = makeMockDb("req-error", constraintErr);
    const write = makeMockDb("tx-abort", constraintErr);

    await assert.rejects(() => idbGet(read.db, "songs", "1"), { name: "ConstraintError" });
    await assert.rejects(() => idbPut(write.db, "songs", { id: "1" }), { name: "ConstraintError" });
    assert.equal(resetCalls, 0);
  });
});

interface FakeOpenState {
  onupgradeneeded: ((event: { target: unknown; oldVersion: number }) => void) | null;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
  onblocked: (() => void) | null;
  result: Record<string, unknown>;
}

function installFakeIndexedDB() {
  const previous = (globalThis as Record<string, unknown>).indexedDB;
  const handles: Array<Record<string, unknown>> = [];
  const openedNames: string[] = [];

  const fakeIndexedDB = {
    open(name: string, _version?: number) {
      openedNames.push(name);
      const req: FakeOpenState = {
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
        result: {},
      };
      const db: Record<string, unknown> = {
        name,
        closed: false,
        onversionchange: null,
        onclose: null,
        objectStoreNames: { contains: () => true, length: 1 },
        createObjectStore: () => ({}),
        close: () => {
          db.closed = true;
        },
      };
      req.result = db;
      handles.push(db);
      queueMicrotask(() => {
        req.onsuccess?.();
      });
      return req;
    },
  };

  (globalThis as Record<string, unknown>).indexedDB = fakeIndexedDB;
  return {
    handles,
    openedNames,
    restore: () => {
      (globalThis as Record<string, unknown>).indexedDB = previous;
    },
  };
}

describe("openIDB connection lifecycle", () => {
  it("routes close and versionchange events to the connection that owns them", async () => {
    const fake = installFakeIndexedDB();
    try {
      const seenA: string[] = [];
      const seenB: string[] = [];
      const dbA = await openIDB("db-a", 1, () => undefined, {
        onClose: (reason) => seenA.push(reason),
      });
      const dbB = await openIDB("db-b", 1, () => undefined, {
        onClose: (reason) => seenB.push(reason),
      });

      const handleA = fake.handles.find((h) => h.name === "db-a")!;
      const handleB = fake.handles.find((h) => h.name === "db-b")!;

      (handleA.onclose as (() => void) | null)?.();
      assert.deepEqual(seenA, ["close"]);
      assert.deepEqual(seenB, []);

      (handleB.onversionchange as (() => void) | null)?.();
      assert.deepEqual(seenB, ["versionchange"]);
      assert.equal(handleB.closed, true);
      assert.deepEqual(seenA, ["close"]);

      await assert.rejects(() => idbGet(dbA, "songs", "1"), { name: "ConnectionClosedError" });
      await assert.rejects(() => idbGet(dbB, "songs", "1"), { name: "ConnectionClosedError" });
    } finally {
      fake.restore();
    }
  });

  it("keeps the legacy reset fallback only when no per-connection handler is registered", async () => {
    const fake = installFakeIndexedDB();
    let resets = 0;
    _registerResetDatabase(() => {
      resets += 1;
    });
    try {
      await openIDB("legacy-db", 1, () => undefined);
      const handle = fake.handles.find((h) => h.name === "legacy-db")!;
      (handle.onclose as (() => void) | null)?.();
      assert.equal(resets, 1);
    } finally {
      fake.restore();
      _registerResetDatabase(() => {});
    }
  });
});
