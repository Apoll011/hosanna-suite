// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  notify,
  notifyCollection,
  notifyLocalChange,
  notifyPushBaseline,
  subscribe,
  subscribeLocalChange,
  subscribePushBaseline,
} from "../src/engine/bus.js";
import {
  clearCheckpointPersistence,
  clearCheckpointDbHandle,
  clearReplicationCollectionState,
  getPopulationEpoch,
  loadCheckpoint,
  markPopulationEpoch,
  saveCheckpoint,
} from "../src/replication/checkpoints.js";
import type { ReplicationStorage } from "../src/replication/types.js";

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

afterEach(() => {
  clearCheckpointDbHandle();
  if (originalLocalStorage) Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

function installStorage(entries: Record<string, string> = {}, throwOnRead = false) {
  const store = new Map(Object.entries(entries));
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return store.size;
      },
      key: (index: number) => [...store.keys()][index] ?? null,
      getItem: (key: string) => {
        if (throwOnRead) throw new Error("denied");
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
  });
  return store;
}

function storage(overrides: Partial<ReplicationStorage> = {}): ReplicationStorage {
  return {
    checkpointDbName: () => "checkpoints-db",
    checkpointLsPrefix: () => "cp",
    epochLsKey: () => "cp-epoch",
    deleteCheckpointDb: async () => {},
    ...overrides,
  } as ReplicationStorage;
}

describe("reactive bus", () => {
  it("notifies doc and collection scopes and unsubscribes", () => {
    const calls: string[] = [];
    const stopDoc = subscribe("songs", "s1", () => calls.push("doc"));
    const stopAll = subscribe("songs", "*", () => calls.push("all"));

    notify("songs", "s1");
    assert.deepEqual(calls, ["doc", "all"]);

    stopDoc();
    notify("songs", "s1");
    assert.deepEqual(calls, ["doc", "all", "all"]);

    stopAll();
    notify("songs", "s1");
    assert.equal(calls.length, 3);

    const stopAgain = subscribe("songs", "s2", () => calls.push("s2"));
    notify("songs", "other");
    assert.deepEqual(calls, ["doc", "all", "all"]);
    stopAgain();
  });

  it("notifies specific ids or every listener for a collection wipe", () => {
    const calls: string[] = [];
    subscribe("folders", "*", () => calls.push("all"));
    subscribe("folders", "f1", () => calls.push("f1"));
    subscribe("folders", "f2", () => calls.push("f2"));
    subscribe("other", "*", () => calls.push("other"));

    notifyCollection("folders", ["f1"]);
    assert.deepEqual(calls, ["all", "f1"]);

    calls.length = 0;
    notifyCollection("folders");
    assert.deepEqual(calls.sort(), ["all", "f1", "f2"]);

    calls.length = 0;
    notifyCollection("missing");
    assert.deepEqual(calls, []);
  });

  it("tracks local writes and pre-write baselines", () => {
    const local: string[] = [];
    const baselines: unknown[] = [];
    const stopLocal = subscribeLocalChange("songs", () => local.push("local"));
    const stopBaseline = subscribePushBaseline("songs", (previous) => baselines.push(previous));

    notifyLocalChange("songs");
    notifyLocalChange("folders");
    notifyPushBaseline("songs", { id: "s1" });
    notifyPushBaseline("folders", { id: "f1" });

    assert.deepEqual(local, ["local"]);
    assert.deepEqual(baselines, [{ id: "s1" }]);

    stopLocal();
    stopBaseline();
    notifyLocalChange("songs");
    notifyPushBaseline("songs", { id: "s1" });
    assert.equal(local.length, 1);
    assert.equal(baselines.length, 1);
  });
});

describe("checkpoint storage", () => {
  it("saves to and loads from localStorage when IDB is unavailable", async () => {
    const store = installStorage();
    const config = storage();

    assert.equal(await loadCheckpoint(config, "songs"), null);

    const cp = { id: "songs", updatedAt: 1234 };
    await saveCheckpoint(config, "songs", cp);
    assert.equal(store.get("cp_songs"), JSON.stringify(cp));
    assert.deepEqual(await loadCheckpoint(config, "songs"), cp);
  });

  it("falls back to null for corrupted local checkpoints and blocked storage", async () => {
    const store = installStorage({ cp_songs: "{bad" });
    assert.equal(await loadCheckpoint(storage(), "songs"), null);

    const throwing = storage({
      checkpointLsPrefix: () => {
        throw new Error("denied");
      },
    });
    assert.equal(await loadCheckpoint(throwing, "songs"), null);
    await assert.doesNotReject(() =>
      saveCheckpoint(throwing, "songs", { id: "songs", updatedAt: 1 }),
    );
    assert.equal(store.size, 1);
  });

  it("clears collection state and checkpoint persistence", async () => {
    const store = installStorage({
      cp_songs: "{}",
      cp_folders: "{}",
      "cp-epoch": "1",
      unrelated: "keep",
    });
    const deleted: number[] = [];
    const config = storage({
      deleteCheckpointDb: async () => {
        deleted.push(1);
      },
    });

    await clearReplicationCollectionState(config, "songs");
    assert.equal(store.has("cp_songs"), false);
    assert.equal(store.has("cp_folders"), true);

    await clearCheckpointPersistence(config);
    assert.equal(store.get("unrelated"), "keep");
    assert.equal(store.has("cp-epoch"), false);
    assert.equal(store.has("cp_folders"), false);
    assert.equal(deleted.length, 1);
  });

  it("tracks the population epoch once and tolerates bad values", () => {
    const store = installStorage({ "cp-epoch": "not-a-number" });
    const config = storage();
    assert.equal(getPopulationEpoch(config), 0);

    markPopulationEpoch(config);
    assert.equal(store.get("cp-epoch"), "1");
    markPopulationEpoch(config);
    assert.equal(store.get("cp-epoch"), "1");

    store.set("cp-epoch", "7");
    assert.equal(getPopulationEpoch(config), 7);

    delete (globalThis as { localStorage?: unknown }).localStorage;
    assert.equal(getPopulationEpoch(config), 0);
    assert.doesNotThrow(() => markPopulationEpoch(config));
  });
});
