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
} from "../src/engine/idb.js";

function makeDomError(name: string, message: string): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

function makeMockDb(
  mode: "req-error" | "tx-abort" | "tx-abort-null" | "sync-throw",
  error?: Error,
): IDBDatabase {
  const txFn = () => {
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

  return { transaction: txFn } as unknown as IDBDatabase;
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

  it("resets singleton and resolves fallbacks on AbortError", async () => {
    let resetCalls = 0;
    _registerResetDatabase(() => {
      resetCalls += 1;
    });

    const closedErr = makeDomError("AbortError", "The connection was closed.");
    const readDb = makeMockDb("req-error", closedErr);
    const writeDb = makeMockDb("tx-abort", closedErr);

    assert.equal(await idbGet(readDb, "songs", "1"), undefined);
    assert.deepEqual(await idbGetAll(readDb, "songs"), []);
    assert.deepEqual(await idbGetAllByIndex(readDb, "songs", "updatedAt", "2026"), []);
    assert.equal(await idbCount(readDb, "songs"), 0);

    await idbPut(writeDb, "songs", { id: "1" });
    await idbBulkPut(writeDb, "songs", [{ id: "1" }]);
    await idbDelete(writeDb, "songs", "1");
    await idbBulkDelete(writeDb, "songs", ["1"]);
    await idbClear(writeDb, "songs");

    assert.equal(resetCalls, 9);
  });

  it("resets singleton on synchronous InvalidStateError and null tx.onabort", async () => {
    let resetCalls = 0;
    _registerResetDatabase(() => {
      resetCalls += 1;
    });

    const syncDb = makeMockDb("sync-throw");
    const nullAbortDb = makeMockDb("tx-abort-null");

    assert.equal(await idbGet(syncDb, "songs", "1"), undefined);
    await idbPut(nullAbortDb, "songs", { id: "1" });

    assert.equal(resetCalls, 2);
  });

  it("still rejects non-connection-closed errors without resetting", async () => {
    let resetCalls = 0;
    _registerResetDatabase(() => {
      resetCalls += 1;
    });

    const constraintErr = makeDomError("ConstraintError", "Key already exists");
    const readDb = makeMockDb("req-error", constraintErr);
    const writeDb = makeMockDb("tx-abort", constraintErr);

    await assert.rejects(() => idbGet(readDb, "songs", "1"), { name: "ConstraintError" });
    await assert.rejects(() => idbPut(writeDb, "songs", { id: "1" }), { name: "ConstraintError" });
    assert.equal(resetCalls, 0);
  });
});
