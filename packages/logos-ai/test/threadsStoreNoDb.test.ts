/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_THREADS_PER_SCOPE, threadStore } from "../src/core/threads/store.ts";
import type { AiThread } from "../src/types/index.ts";

const thread: AiThread = {
  id: "t1",
  title: "Thread",
  createdAt: 1,
  updatedAt: 2,
  messages: [],
};

describe("threadStore without IndexedDB", () => {
  it("fails soft on every operation", async () => {
    assert.equal(typeof indexedDB, "undefined");
    assert.deepEqual(await threadStore.list("scope"), []);
    assert.equal(await threadStore.load("scope", "t1"), null);
    await assert.doesNotReject(threadStore.save("scope", thread));
    await assert.doesNotReject(threadStore.remove("scope", "t1"));
    await assert.doesNotReject(threadStore.prune("scope"));
    assert.equal(MAX_THREADS_PER_SCOPE, 40);
  });
});
