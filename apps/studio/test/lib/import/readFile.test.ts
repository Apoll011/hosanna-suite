// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  readFileBufferWithProgress,
  readFileTextWithProgress,
  yieldToUi,
} from "../../../src/lib/import/readFile.js";

const originalRequestAnimationFrame = globalThis.requestAnimationFrame;

afterEach(() => {
  if (originalRequestAnimationFrame === undefined) {
    Reflect.deleteProperty(globalThis, "requestAnimationFrame");
  } else {
    globalThis.requestAnimationFrame = originalRequestAnimationFrame;
  }
});

describe("file reading progress helpers", () => {
  it("reads small and empty files through the direct path and reports total bytes", async () => {
    const textProgress: Array<{ bytesRead: number; totalBytes: number }> = [];
    const smallText = new File(["Hosanna 🎵"], "small.txt");
    assert.equal(
      await readFileTextWithProgress(smallText, (progress) => textProgress.push(progress)),
      "Hosanna 🎵",
    );
    assert.deepEqual(textProgress, [
      { bytesRead: smallText.size, totalBytes: smallText.size },
    ]);

    const emptyProgress: Array<{ bytesRead: number; totalBytes: number }> = [];
    const emptyBuffer = await readFileBufferWithProgress(
      new File([], "empty.bin"),
      (progress) => emptyProgress.push(progress),
    );
    assert.equal(emptyBuffer.byteLength, 0);
    assert.deepEqual(emptyProgress, [{ bytesRead: 0, totalBytes: 0 }]);
  });

  it("streams large UTF-8 files, reports chunks, and preserves exact bytes", async () => {
    const expected = "𝄞line 🎵\n".repeat(80_000);
    const file = new File([expected], "large.txt");
    const textProgress: Array<{ bytesRead: number; totalBytes: number }> = [];
    const readText = await readFileTextWithProgress(file, (progress) => textProgress.push(progress));
    assert.equal(readText, expected);
    assert.ok(textProgress.length >= 2);
    assert.deepEqual(textProgress.at(-1), { bytesRead: file.size, totalBytes: file.size });

    const bufferProgress: Array<{ bytesRead: number; totalBytes: number }> = [];
    const readBuffer = await readFileBufferWithProgress(file, (progress) =>
      bufferProgress.push(progress),
    );
    assert.deepEqual(new Uint8Array(readBuffer), new Uint8Array(await file.arrayBuffer()));
    assert.deepEqual(bufferProgress.at(-1), { bytesRead: file.size, totalBytes: file.size });
  });

  it("uses RAF when available and otherwise yields through a timer", async () => {
    let rafCalls = 0;
    globalThis.requestAnimationFrame = (callback) => {
      rafCalls += 1;
      callback(0);
      return rafCalls;
    };
    await yieldToUi();
    assert.equal(rafCalls, 1);

    Reflect.deleteProperty(globalThis, "requestAnimationFrame");
    await yieldToUi();
  });

  it("propagates stream reader failures rather than reporting partial success", async () => {
    const broken = {
      size: 300_000,
      stream: () => {
        throw new Error("stream failed");
      },
    } as unknown as File;
    await assert.rejects(readFileTextWithProgress(broken), /stream failed/);
    await assert.rejects(readFileBufferWithProgress(broken), /stream failed/);
  });
});
