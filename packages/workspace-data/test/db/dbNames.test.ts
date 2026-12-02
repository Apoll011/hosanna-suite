// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEMO_CHECKPOINT_DB_NAME,
  DEMO_CHECKPOINT_LS_PREFIX,
  DEMO_DB_NAME,
  DEMO_EPOCH_LS_KEY,
  DEMO_DATABASE_NAMES,
  PROD_CHECKPOINT_DB_NAME,
  PROD_CHECKPOINT_LS_PREFIX,
  PROD_DB_NAME,
  PROD_EPOCH_LS_KEY,
  deleteIndexedDbByName,
  getCheckpointDbName,
  getCheckpointLsPrefix,
  getEpochLsKey,
  getMainDbName,
} from "@hosanna/workspace-data/db/dbNames";
import { DEMO_ORG_SLUG } from "../../src/demo/flags.js";

const originalSessionStorage = globalThis.sessionStorage;
const originalIndexedDB = globalThis.indexedDB;

afterEach(() => {
  globalThis.sessionStorage = originalSessionStorage;
  globalThis.indexedDB = originalIndexedDB;
});

describe("database names by session mode", () => {
  it("uses isolated demo and production names and keys", () => {
    const values = new Map<string, string>();
    globalThis.sessionStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    } as unknown as Storage;

    assert.equal(getMainDbName(), PROD_DB_NAME);
    assert.equal(getCheckpointDbName(), PROD_CHECKPOINT_DB_NAME);
    assert.equal(getCheckpointLsPrefix(), PROD_CHECKPOINT_LS_PREFIX);
    assert.equal(getEpochLsKey(), PROD_EPOCH_LS_KEY);
    assert.deepEqual(DEMO_DATABASE_NAMES, [DEMO_DB_NAME, DEMO_CHECKPOINT_DB_NAME]);

    values.set("isDemo", "true");
    assert.equal(getMainDbName(), DEMO_DB_NAME);
    assert.equal(getCheckpointDbName(), DEMO_CHECKPOINT_DB_NAME);
    assert.equal(getCheckpointLsPrefix(), DEMO_CHECKPOINT_LS_PREFIX);
    assert.equal(getEpochLsKey(), DEMO_EPOCH_LS_KEY);
    assert.equal(DEMO_ORG_SLUG, "hosanna-demo");
  });
});

describe("IndexedDB deletion", () => {
  it("resolves safely when IndexedDB is unavailable", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    await assert.doesNotReject(deleteIndexedDbByName("db"));
  });

  it("resolves on success, error, and blocked deletion requests", async () => {
    for (const eventName of ["onsuccess", "onerror", "onblocked"] as const) {
      const request: Partial<IDBOpenDBRequest> = {};
      globalThis.indexedDB = {
        deleteDatabase: () => request,
      } as unknown as IDBFactory;
      const promise = deleteIndexedDbByName(`db-${eventName}`);
      request[eventName]?.call(request as IDBOpenDBRequest, new Event(eventName));
      await assert.doesNotReject(promise);
    }
  });
});
