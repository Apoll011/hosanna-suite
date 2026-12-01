// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countConfiguredDocs,
  groupCollectionsByWave,
  type DbWithCollections,
} from "../src/replication/cycle.js";
import type { ReplicationCollectionConfig } from "../src/replication/types.js";

describe("replication cycle helpers", () => {
  it("groups waves in numeric order and preserves collection order within a wave", () => {
    const collections: ReplicationCollectionConfig[] = [
      { name: "songs", wave: 3 },
      { name: "users", wave: 1 },
      { name: "folders", wave: 1 },
      { name: "services", wave: 2 },
      { name: "events", wave: 3 },
    ];
    assert.deepEqual(
      groupCollectionsByWave(collections).map((wave) => wave.map(({ name }) => name)),
      [["users", "folders"], ["services"], ["songs", "events"]],
    );
  });

  it("returns no waves for an empty configuration", () => {
    assert.deepEqual(groupCollectionsByWave([]), []);
  });

  it("counts documents only from configured collections that exist", () => {
    const db = {
      songs: { getAllRaw: () => [{ id: "s1" }, { id: "s2" }] },
      folders: { getAllRaw: () => [{ id: "f1" }] },
      unrelated: { getAllRaw: () => [{ id: "ignored" }] },
    };
    const collections: ReplicationCollectionConfig[] = [
      { name: "songs", wave: 1 },
      { name: "folders", wave: 1 },
      { name: "missing", wave: 2 },
    ];
    assert.equal(countConfiguredDocs(db as unknown as DbWithCollections, collections), 3);
  });

  it("returns zero when all configured collections are missing", () => {
    assert.equal(countConfiguredDocs({}, [{ name: "missing", wave: 1 }]), 0);
  });
});
