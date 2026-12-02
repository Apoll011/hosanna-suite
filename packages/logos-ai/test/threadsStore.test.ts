/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { AiThread } from "../src/types/index.ts";

type Row = Record<string, unknown> & { key: string; scope?: string };

class FakeStore {
  readonly records = new Map<string, Row>();
  readonly indexes = new Map<string, string>();

  constructor(readonly keyPath: string) {}

  createIndex(name: string, keyPath: string) {
    this.indexes.set(name, keyPath);
    return { name, keyPath };
  }
}

function requestOf<T>(compute: () => T) {
  const req: {
    result?: T;
    error?: unknown;
    onsuccess?: (() => void) | null;
    onerror?: (() => void) | null;
  } = {};
  queueMicrotask(() => {
    try {
      req.result = compute();
      req.onsuccess?.();
    } catch (error) {
      req.error = error;
      req.onerror?.();
    }
  });
  return req;
}

function createFakeIndexedDb() {
  const databases = new Map<string, { stores: Map<string, FakeStore>; version: number }>();

  const open = (name: string, version: number) => {
    const req: {
      result?: unknown;
      error?: unknown;
      onupgradeneeded?: (() => void) | null;
      onsuccess?: (() => void) | null;
      onerror?: (() => void) | null;
    } = {};
    queueMicrotask(() => {
      let record = databases.get(name);
      if (!record) {
        record = { stores: new Map(), version: 0 };
        databases.set(name, record);
      }
      const current = record;
      const db = {
        objectStoreNames: {
          contains: (storeName: string) => current.stores.has(storeName),
        },
        createObjectStore: (storeName: string, opts: { keyPath: string }) => {
          const store = new FakeStore(opts.keyPath);
          current.stores.set(storeName, store);
          return store;
        },
        transaction: (names: string | string[], _mode: string) => {
          const list = Array.isArray(names) ? names : [names];
          const tx = {
            error: undefined as unknown,
            oncomplete: null as (() => void) | null,
            onerror: null as (() => void) | null,
            onabort: null as (() => void) | null,
            objectStore: (storeName: string) => {
              if (!list.includes(storeName))
                throw new Error(`store not in transaction: ${storeName}`);
              const store = current.stores.get(storeName);
              if (!store) throw new Error(`missing store: ${storeName}`);
              return {
                index: (indexName: string) => {
                  const keyPath = store.indexes.get(indexName);
                  if (!keyPath) throw new Error(`missing index: ${indexName}`);
                  return {
                    getAll: (query: { only?: unknown }) =>
                      requestOf(() =>
                        [...store.records.values()].filter((row) => row[keyPath] === query.only),
                      ),
                  };
                },
                get: (key: string) => requestOf(() => store.records.get(key)),
                put: (row: Row) =>
                  requestOf(() => {
                    store.records.set(String(row[store.keyPath]), row);
                    return undefined;
                  }),
                delete: (key: string) =>
                  requestOf(() => {
                    store.records.delete(key);
                    return undefined;
                  }),
              };
            },
          };
          setTimeout(() => tx.oncomplete?.(), 0);
          return tx;
        },
        close: () => undefined,
        onversionchange: null as (() => void) | null,
      };
      req.result = db;
      if (version > current.version) {
        current.version = version;
        req.onupgradeneeded?.();
      }
      req.onsuccess?.();
    });
    return req;
  };

  const factory = {
    open,
    reset() {
      for (const record of databases.values()) {
        for (const store of record.stores.values()) store.records.clear();
      }
    },
  };
  return factory;
}

const fake = createFakeIndexedDb();
Object.defineProperty(globalThis, "indexedDB", {
  value: fake,
  writable: true,
  configurable: true,
});
Object.defineProperty(globalThis, "IDBKeyRange", {
  value: { only: (value: unknown) => ({ only: value }) },
  writable: true,
  configurable: true,
});

const { threadStore, MAX_THREADS_PER_SCOPE } = await import("../src/core/threads/store.ts");

const thread = (id: string, updatedAt: number, messageCount = 1): AiThread => ({
  id,
  title: `Thread ${id}`,
  createdAt: updatedAt - 100,
  updatedAt,
  messages: Array.from({ length: messageCount }, (_, i) => ({
    id: `${id}-${i}`,
    role: i % 2 === 0 ? "user" : "assistant",
    parts: [{ type: "text", text: `m${i}` }],
    createdAt: updatedAt,
  })),
});

beforeEach(() => fake.reset());

describe("threadStore", () => {
  it("returns empty results before anything is written", async () => {
    assert.deepEqual(await threadStore.list("org:user"), []);
    assert.equal(await threadStore.load("org:user", "missing"), null);
  });

  it("round-trips threads and lists summaries newest first", async () => {
    await threadStore.save("scope-a", thread("a", 10, 2));
    await threadStore.save("scope-a", thread("b", 30, 1));
    await threadStore.save("scope-a", thread("c", 20, 3));

    const list = await threadStore.list("scope-a");
    assert.deepEqual(
      list.map((t) => [t.id, t.updatedAt, t.messageCount]),
      [
        ["b", 30, 1],
        ["c", 20, 3],
        ["a", 10, 2],
      ],
    );
    assert.deepEqual(Object.keys(list[0]).sort(), [
      "createdAt",
      "id",
      "messageCount",
      "title",
      "updatedAt",
    ]);

    assert.deepEqual(await threadStore.load("scope-a", "a"), thread("a", 10, 2));
  });

  it("isolates threads by scope", async () => {
    await threadStore.save("scope-a", thread("same", 10));
    await threadStore.save("scope-b", thread("same", 20));

    assert.equal((await threadStore.list("scope-a")).length, 1);
    assert.equal((await threadStore.load("scope-a", "same"))?.updatedAt, 10);
    assert.equal((await threadStore.load("scope-b", "same"))?.updatedAt, 20);
  });

  it("replaces an existing thread instead of duplicating it", async () => {
    await threadStore.save("scope", thread("a", 10, 1));
    await threadStore.save("scope", thread("a", 20, 5));
    const list = await threadStore.list("scope");
    assert.equal(list.length, 1);
    assert.equal(list[0].messageCount, 5);
    assert.equal((await threadStore.load("scope", "a"))?.updatedAt, 20);
  });

  it("removes meta and body, tolerating missing ids", async () => {
    await threadStore.save("scope", thread("a", 10));
    await threadStore.remove("scope", "a");
    assert.deepEqual(await threadStore.list("scope"), []);
    assert.equal(await threadStore.load("scope", "a"), null);
    await threadStore.remove("scope", "a");
  });

  it("prunes to the newest threads per scope", async () => {
    for (let i = 0; i < MAX_THREADS_PER_SCOPE + 3; i++) {
      await threadStore.save("scope", thread(`t${i}`, i, 1));
    }
    const list = await threadStore.list("scope");
    assert.equal(list.length, MAX_THREADS_PER_SCOPE);
    assert.equal(list[0].id, `t${MAX_THREADS_PER_SCOPE + 2}`);
    assert.equal(await threadStore.load("scope", "t0"), null);
    assert.equal(await threadStore.load("scope", "t2"), null);
    assert.ok(await threadStore.load("scope", "t3"));
  });

  it("prune on an empty scope is a no-op", async () => {
    await threadStore.prune("empty");
    assert.deepEqual(await threadStore.list("empty"), []);
  });
});
