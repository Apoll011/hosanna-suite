// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createSessionFetchCoordinator } from "../src/session-fetch-coordinator.js";

describe("createSessionFetchCoordinator", () => {
  it("coalesces concurrent refetches and ignores stale generations", async () => {
    const coordinator = createSessionFetchCoordinator();
    const applied: number[] = [];
    const started: number[] = [];
    let releaseFirst!: () => void;

    const first = coordinator.request(async (runId) => {
      started.push(runId);
      await new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      if (coordinator.isCurrent(runId)) applied.push(1);
    });

    const second = coordinator.request(async (runId) => {
      started.push(runId);
      if (coordinator.isCurrent(runId)) applied.push(2);
    });

    assert.equal(first, second);
    assert.deepEqual(started, [1]);

    releaseFirst();
    await Promise.all([first, second]);

    assert.deepEqual(started, [1, 2]);
    assert.deepEqual(applied, [2]);
  });

  it("runs follow-up refetches in order after an in-flight task settles", async () => {
    const coordinator = createSessionFetchCoordinator();
    const completed: number[] = [];
    let release!: () => void;

    const first = coordinator.request(async (runId) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      if (coordinator.isCurrent(runId)) completed.push(runId);
    });
    const second = coordinator.request(async (runId) => {
      if (coordinator.isCurrent(runId)) completed.push(runId);
    });
    const third = coordinator.request(async (runId) => {
      if (coordinator.isCurrent(runId)) completed.push(runId);
    });

    release();
    await Promise.all([first, second, third]);

    assert.equal(completed.length, 1);
    assert.equal(completed[0], coordinator.generation());
  });

  it("invalidates an in-flight generation without starting a new task", async () => {
    const coordinator = createSessionFetchCoordinator();
    let staleApplied = false;
    let release!: () => void;

    const first = coordinator.request(async (runId) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      if (coordinator.isCurrent(runId)) staleApplied = true;
    });

    assert.equal(coordinator.invalidate(), 2);
    release();
    await first;

    assert.equal(staleApplied, false);
  });
});
