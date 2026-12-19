/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SongSaveQueue, type SongSaveState } from "../../src/lib/songSaveQueue";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("SongSaveQueue", () => {
  it("only reports saved after durable persistence completes", async () => {
    const states: SongSaveState[] = [];
    const savedEvents: string[] = [];
    const pending = deferred<{ updatedAt: string }>();
    const writes: Array<[string, string]> = [];

    const queue = new SongSaveQueue({
      persist: async (songId, content) => {
        writes.push([songId, content]);
        return pending.promise;
      },
      onStateChange: (state) => states.push(state),
      onSaved: (songId) => savedEvents.push(songId),
    });

    queue.bindSong("song-1", "{title: Old}");
    queue.edit("{title: New}");
    assert.equal(queue.getState(), "dirty");

    const savePromise = queue.save();
    assert.equal(queue.getState(), "saving");
    assert.deepEqual(savedEvents, []);
    assert.deepEqual(writes, [["song-1", "{title: New}"]]);

    pending.resolve({ updatedAt: "2026-12-19T10:00:00.000Z" });
    assert.equal(await savePromise, true);
    assert.equal(queue.getState(), "saved");
    assert.equal(queue.isDirty(), false);
    assert.deepEqual(savedEvents, ["song-1"]);
    assert.deepEqual(states, ["dirty", "saving", "saved"]);
  });

  it("keeps edits dirty on failure and retries the latest content", async () => {
    const states: SongSaveState[] = [];
    const saved: string[] = [];
    const failures: string[] = [];
    let fail = true;

    const queue = new SongSaveQueue({
      persist: async (_songId, content) => {
        if (fail) throw new Error("IndexedDB unavailable");
        return { updatedAt: content };
      },
      onStateChange: (state) => states.push(state),
      onSaved: (_songId, updatedAt) => saved.push(updatedAt ?? ""),
      onFailed: () => failures.push("failed"),
    });

    queue.bindSong("song-1", "v1", "t0");
    queue.edit("v2");
    assert.equal(await queue.save(), false);
    assert.equal(queue.getState(), "failed");
    assert.equal(queue.isDirty(), true);
    assert.equal(queue.getContent(), "v2");
    assert.deepEqual(failures, ["failed"]);
    assert.deepEqual(saved, []);

    queue.edit("v3");
    assert.equal(queue.getState(), "dirty");
    fail = false;
    assert.equal(await queue.save(), true);
    assert.equal(queue.getState(), "saved");
    assert.equal(queue.isDirty(), false);
    assert.deepEqual(saved, ["v3"]);
    assert.deepEqual(states, ["dirty", "saving", "failed", "dirty", "saving", "saved"]);
  });

  it("persists edits made during an in-flight save before resolving saved", async () => {
    const writes: string[] = [];
    const saved: string[] = [];
    const first = deferred<{ updatedAt: string }>();
    const second = deferred<{ updatedAt: string }>();

    const queue = new SongSaveQueue({
      persist: async (_songId, content) => {
        writes.push(content);
        return content === "v1" ? first.promise : second.promise;
      },
      onSaved: (_songId, updatedAt) => saved.push(updatedAt ?? ""),
    });

    queue.bindSong("song-1", "v0", "t0");
    queue.edit("v1");
    const savePromise = queue.save();
    queue.edit("v2");
    assert.equal(queue.getState(), "dirty");

    first.resolve({ updatedAt: "t1" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(writes, ["v1", "v2"]);
    assert.deepEqual(saved, []);
    assert.equal(queue.isDirty(), true);

    second.resolve({ updatedAt: "t2" });
    assert.equal(await savePromise, true);
    assert.equal(queue.getState(), "saved");
    assert.equal(queue.getContent(), "v2");
    assert.deepEqual(saved, ["t2"]);
  });

  it("ignores remote updates while dirty and applies newer remote content when clean", () => {
    const queue = new SongSaveQueue({
      persist: async () => ({ updatedAt: "t-local" }),
    });

    queue.bindSong("song-1", "base", "t1");
    queue.edit("local edit");
    assert.equal(queue.applyRemote("song-1", "server", "t2"), false);
    assert.equal(queue.getContent(), "local edit");

    queue.bindSong("song-1", "base", "t1");
    assert.equal(queue.applyRemote("song-1", "server", "t1"), false);
    assert.equal(queue.applyRemote("song-1", "server", "t2"), true);
    assert.equal(queue.getContent(), "server");
  });

  it("isolates active saves per song and can wait for a previous song", async () => {
    const oldSave = deferred<{ updatedAt: string }>();
    const writes: string[] = [];

    const queue = new SongSaveQueue({
      persist: async (songId, content) => {
        writes.push(`${songId}:${content}`);
        if (songId === "song-old") return oldSave.promise;
        return { updatedAt: "t-new" };
      },
    });

    queue.bindSong("song-old", "old base", "t0");
    queue.edit("old latest");
    const oldRun = queue.save();

    queue.bindSong("song-new", "new base", "t0");
    queue.edit("new edit");
    assert.equal(await queue.save(), true);
    assert.deepEqual(writes, ["song-old:old latest", "song-new:new edit"]);
    assert.equal(queue.getState(), "saved");

    let oldFinished = false;
    const waiting = queue.waitForSong("song-old").then(() => {
      oldFinished = true;
    });
    await Promise.resolve();
    assert.equal(oldFinished, false);
    oldSave.resolve({ updatedAt: "t-old" });
    assert.equal(await oldRun, true);
    await waiting;
    assert.equal(oldFinished, true);
  });

  it("flushes dirty content and skips clean saves", async () => {
    let calls = 0;
    const queue = new SongSaveQueue({
      persist: async () => {
        calls += 1;
      },
    });

    queue.bindSong("song-1", "base", "t0");
    assert.equal(await queue.flush(), false);
    assert.equal(calls, 0);

    queue.edit("changed");
    assert.equal(await queue.flush(), true);
    assert.equal(calls, 1);
    assert.equal(await queue.flush(), false);
  });
});
