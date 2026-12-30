// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { subscribe, subscribeLocalChange } from "../src/engine/bus.js";
import { HosanaCollection, type AnyDoc } from "../src/engine/collection.js";
import { _registerResetDatabase } from "../src/engine/idb.js";

type TestDoc = AnyDoc & { title: string; updatedAt: string };

function closedError(): Error {
  const err = new Error("The database connection is closing.");
  err.name = "InvalidStateError";
  return err;
}

function makeDb(options: { failWrites?: Error; count?: number; deferWrites?: boolean } = {}) {
  const writes: Array<{ store: string; doc: unknown }> = [];
  let transactions = 0;
  let lastTx: Record<string, unknown> | null = null;

  const db = {
    objectStoreNames: { length: 1, contains: () => true },
    transaction(store: string, mode: string) {
      transactions += 1;
      const tx: Record<string, unknown> = {
        error: null,
        oncomplete: null,
        onerror: null,
        onabort: null,
      };
      lastTx = tx;
      const os = {
        put: (doc: unknown) => {
          if (options.failWrites) throw options.failWrites;
          writes.push({ store, doc });
        },
        delete: () => undefined,
        clear: () => undefined,
        count: () => {
          const req: Record<string, unknown> = { onsuccess: null, onerror: null, error: null };
          queueMicrotask(() => {
            req.result = options.count ?? 0;
            (req.onsuccess as (() => void) | null)?.();
          });
          return req;
        },
      };
      tx.objectStore = () => os;
      if (mode === "readwrite" && !options.deferWrites) {
        queueMicrotask(() => (tx.oncomplete as (() => void) | null)?.());
      }
      return tx;
    },
  } as unknown as IDBDatabase;

  return {
    db,
    writes,
    get transactions() {
      return transactions;
    },
    finishWrite() {
      (lastTx?.oncomplete as (() => void) | null)?.();
    },
  };
}

describe("HosanaCollection persistence lifecycle", () => {
  afterEach(() => {
    _registerResetDatabase(() => {});
  });

  it("persists to IDB before updating memory or notifying subscribers", async () => {
    const mock = makeDb({ deferWrites: true });
    const initial: TestDoc = { id: "s1", title: "old", updatedAt: "2026-12-19T10:00:00.000Z" };
    const collection = new HosanaCollection<TestDoc>(mock.db, "songs-tx-order", [initial]);
    const notifications: string[] = [];
    const localChanges: string[] = [];
    const stopBus = subscribe("songs-tx-order", "*", () => notifications.push("notify"));
    const stopLocal = subscribeLocalChange("songs-tx-order", () => localChanges.push("local"));

    const doc = await collection.findOne("s1").exec();
    assert.ok(doc);
    const patchPromise = doc.patch({ title: "new" });

    assert.equal(notifications.length, 0);
    assert.equal(localChanges.length, 0);
    const before = await collection.findOne("s1").exec();
    assert.equal(before?.title, "old");

    mock.finishWrite();
    await patchPromise;

    const after = await collection.findOne("s1").exec();
    assert.equal(after?.title, "new");
    assert.equal(mock.writes[0]?.store, "songs-tx-order");
    assert.equal((mock.writes[0]?.doc as TestDoc).title, "new");
    assert.equal(notifications.length, 1);
    assert.equal(localChanges.length, 1);
    stopBus();
    stopLocal();
  });

  it("reopens through the connection resolver after a closed write and retries once", async () => {
    _registerResetDatabase(() => {});
    const failing = makeDb({ failWrites: closedError() });
    const working = makeDb();
    let resolves = 0;
    const collection = new HosanaCollection<TestDoc>(
      failing.db,
      "songs-reconnect",
      [{ id: "s1", title: "old", updatedAt: "2026-12-19T10:00:00.000Z" }],
      {
        resolveDb: async () => {
          resolves += 1;
          return working.db;
        },
      },
    );

    const doc = await collection.findOne("s1").exec();
    assert.ok(doc);
    await doc.patch({ title: "recovered" });

    assert.equal(resolves, 1);
    assert.equal(failing.transactions, 1);
    assert.equal(working.writes.length, 1);
    assert.equal((working.writes[0]?.doc as TestDoc).title, "recovered");
    const stored = await collection.findOne("s1").exec();
    assert.equal(stored?.title, "recovered");
    assert.equal(working.writes[0]?.store, "songs-reconnect");
  });

  it("rejects failed writes without mutating memory or notifying", async () => {
    _registerResetDatabase(() => {});
    const failing = makeDb({ failWrites: closedError() });
    const collection = new HosanaCollection<TestDoc>(failing.db, "songs-fail", [
      { id: "s1", title: "old", updatedAt: "2026-12-19T10:00:00.000Z" },
    ]);
    const notifications: string[] = [];
    const stop = subscribe("songs-fail", "*", () => notifications.push("notify"));

    const doc = await collection.findOne("s1").exec();
    assert.ok(doc);
    await assert.rejects(() => doc.patch({ title: "must-not-stick" }), {
      name: "ConnectionClosedError",
    });

    const after = await collection.findOne("s1").exec();
    assert.equal(after?.title, "old");
    assert.equal(notifications.length, 0);
    stop();
  });

  it("rejects batch writes without partially updating memory", async () => {
    _registerResetDatabase(() => {});
    const failing = makeDb({ failWrites: closedError() });
    const collection = new HosanaCollection<TestDoc>(failing.db, "songs-batch-fail", [
      { id: "s1", title: "one", updatedAt: "2026-12-19T10:00:00.000Z" },
    ]);
    await assert.rejects(
      () =>
        collection._putBatch(
          [
            { id: "s1", title: "changed", updatedAt: "2026-12-19T10:00:01.000Z" },
            { id: "s2", title: "two", updatedAt: "2026-12-19T10:00:01.000Z" },
          ],
          "local",
        ),
      { name: "ConnectionClosedError" },
    );
    assert.equal((await collection.findOne("s1").exec())?.title, "one");
    assert.equal(await collection.findOne("s2").exec(), null);
  });

  it("counts durable records for wipe detection and preserves newer local docs on merge", async () => {
    const mock = makeDb({ count: 3 });
    const collection = new HosanaCollection<TestDoc>(
      mock.db,
      "songs-count",
      [{ id: "s1", title: "dirty-local", updatedAt: "2026-12-19T10:00:05.000Z" }],
      { resolveDb: async () => mock.db },
    );

    assert.equal(await collection._countStored(), 3);

    await collection._mergeBatchFromServer([
      { id: "s1", title: "stale-server", updatedAt: "2026-12-19T10:00:01.000Z" },
    ]);
    const after = await collection.findOne("s1").exec();
    assert.equal(after?.title, "dirty-local");
  });
});
