import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ServiceElement } from "@hosanna/workspace-data/types";
import {
  createInspectorSaveQueue,
  validateServiceItemTitle,
} from "../src/components/services/serviceItemSaveQueue";

describe("validateServiceItemTitle", () => {
  it("requires a non-empty trimmed title for non-song items", () => {
    assert.equal(validateServiceItemTitle("custom", ""), "required");
    assert.equal(validateServiceItemTitle("welcome", "   "), "required");
    assert.equal(validateServiceItemTitle("scripture", "Reading"), null);
    assert.equal(validateServiceItemTitle("song", ""), null);
  });
});

describe("createInspectorSaveQueue", () => {
  it("merges queued edits and flushes them immediately on demand", async () => {
    const calls: Array<{ elementId: string; patch: Partial<ServiceElement> }> = [];
    const errors: boolean[] = [];
    const queue = createInspectorSaveQueue({
      delayMs: 500,
      save: async (elementId, patch) => {
        calls.push({ elementId, patch });
        return true;
      },
      onErrorChange: (hasError) => errors.push(hasError),
    });

    queue.queue("el-1", { title: "Opening" });
    queue.queue("el-1", { duration: 180, notes: "Stand" });

    assert.equal(queue.hasPending(), true);
    const saved = await queue.flush();
    assert.equal(saved, true);
    assert.equal(queue.hasPending(), false);
    assert.deepEqual(calls, [
      { elementId: "el-1", patch: { title: "Opening", duration: 180, notes: "Stand" } },
    ]);
    assert.deepEqual(errors, [false]);
  });

  it("retains the failed patch and merges newer edits for retry", async () => {
    let shouldFail = true;
    const calls: Array<{ elementId: string; patch: Partial<ServiceElement> }> = [];
    const errors: boolean[] = [];

    const queue = createInspectorSaveQueue({
      delayMs: 500,
      save: async (elementId, patch) => {
        calls.push({ elementId, patch });
        return !shouldFail;
      },
      onErrorChange: (hasError) => errors.push(hasError),
    });

    queue.queue("el-1", { title: "Prayer" });
    const firstAttempt = await queue.flush();
    assert.equal(firstAttempt, false);
    assert.equal(queue.hasPending(), true);
    assert.deepEqual(errors, [true]);

    queue.queue("el-1", { notes: "Keep short" });
    shouldFail = false;
    const retryAttempt = await queue.flush();
    assert.equal(retryAttempt, true);
    assert.equal(queue.hasPending(), false);
    assert.deepEqual(calls, [
      { elementId: "el-1", patch: { title: "Prayer" } },
      { elementId: "el-1", patch: { title: "Prayer", notes: "Keep short" } },
    ]);
    assert.deepEqual(errors, [true, false]);
  });

  it("awaits in-flight saves and flushes edits queued during the request", async () => {
    let resolveFirst!: (value: boolean) => void;
    let callCount = 0;
    const patches: Array<Partial<ServiceElement>> = [];

    const queue = createInspectorSaveQueue({
      delayMs: 500,
      save: async (_elementId, patch) => {
        callCount += 1;
        patches.push(patch);
        if (callCount === 1) {
          return new Promise<boolean>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return true;
      },
    });

    queue.queue("el-1", { title: "Message" });
    const firstFlush = queue.flush();
    queue.queue("el-1", { duration: 1200 });
    const secondFlush = queue.flush();

    resolveFirst(true);
    const [firstResult, secondResult] = await Promise.all([firstFlush, secondFlush]);

    assert.equal(firstResult, true);
    assert.equal(secondResult, true);
    assert.deepEqual(patches, [{ title: "Message" }, { duration: 1200 }]);
  });

  it("keeps newer edits intact if an in-flight save fails", async () => {
    let resolveFirst!: (value: boolean) => void;
    let attempt = 0;
    const patches: Array<Partial<ServiceElement>> = [];

    const queue = createInspectorSaveQueue({
      delayMs: 500,
      save: async (_elementId, patch) => {
        attempt += 1;
        patches.push(patch);
        if (attempt === 1) {
          return new Promise<boolean>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return true;
      },
    });

    queue.queue("el-1", { title: "Welcome" });
    const firstFlush = queue.flush();
    queue.queue("el-1", { notes: "Greet guests" });
    const secondFlush = queue.flush();

    resolveFirst(false);
    const [firstResult, secondResult] = await Promise.all([firstFlush, secondFlush]);

    assert.equal(firstResult, false);
    assert.equal(secondResult, false);
    assert.equal(queue.hasPending(), true);

    const retryResult = await queue.flush();
    assert.equal(retryResult, true);
    assert.deepEqual(patches, [
      { title: "Welcome" },
      { title: "Welcome", notes: "Greet guests" },
    ]);
  });

  it("treats rejected save calls as failures without discarding the patch", async () => {
    let shouldThrow = true;
    const queue = createInspectorSaveQueue({
      delayMs: 500,
      save: async () => {
        if (shouldThrow) throw new Error("network");
        return true;
      },
    });

    queue.queue("el-1", { title: "Announcement" });
    assert.equal(await queue.flush(), false);
    assert.equal(queue.hasPending(), true);

    shouldThrow = false;
    assert.equal(await queue.flush(), true);
    assert.equal(queue.hasPending(), false);
  });

  it("flushes stale edits when switching to another element without blocking the new one", async () => {
    const calls: Array<{ elementId: string; patch: Partial<ServiceElement> }> = [];
    const queue = createInspectorSaveQueue({
      delayMs: 500,
      save: async (elementId, patch) => {
        calls.push({ elementId, patch });
        return elementId !== "el-1";
      },
    });

    queue.queue("el-1", { title: "Old" });
    queue.flushIfDifferent("el-2");
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(await queue.flush(), true);
    assert.deepEqual(calls, [{ elementId: "el-1", patch: { title: "Old" } }]);
  });
});
