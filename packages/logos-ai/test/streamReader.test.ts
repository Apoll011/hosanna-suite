/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readUiMessageStream } from "../src/core/stream/reader.ts";
import type { StreamEvent } from "../src/core/stream/types.ts";

const encoder = new TextEncoder();

function responseOf(chunks: Array<string | Uint8Array>): Response {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk);
        }
        controller.close();
      },
    }),
  );
}

async function collect(response: Response): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const event of readUiMessageStream(response)) events.push(event);
  return events;
}

describe("readUiMessageStream", () => {
  it("yields one event per data line", async () => {
    const events = await collect(
      responseOf([
        'data: {"type":"start"}\n\n',
        ': keepalive\n',
        'data: {"type":"text-delta","id":"t","delta":"hi"}\n',
      ]),
    );
    assert.deepEqual(events, [
      { type: "start" },
      { type: "text-delta", id: "t", delta: "hi" },
    ]);
  });

  it("parses bare JSON lines and ignores [DONE] plus blank lines", async () => {
    const events = await collect(
      responseOf(['{"type":"start"}\n', "data: [DONE]\n", "\n", "   \n", '{"type":"finish"}\n']),
    );
    assert.deepEqual(events, [{ type: "start" }, { type: "finish" }]);
  });

  it("tolerates malformed chunks and keeps reading", async () => {
    const events = await collect(
      responseOf([`data: {"broken"}\n`, `data: {"type":"start"}\n`, `data: nope\n`]),
    );
    assert.deepEqual(events, [{ type: "start" }]);
  });

  it("buffers a JSON object split across chunks", async () => {
    const events = await collect(
      responseOf(['data: {"type":"text-delta","id":"t","del', 'ta":"split"}\n']),
    );
    assert.deepEqual(events, [{ type: "text-delta", id: "t", delta: "split" }]);
  });

  it("decodes multi-byte characters split across chunk boundaries", async () => {
    const bytes = encoder.encode('data: {"type":"text-delta","id":"t","delta":"olá"}\n');
    const accentStart = bytes.indexOf(0xc3);
    assert.ok(accentStart > 0);
    const events = await collect(responseOf([bytes.slice(0, accentStart + 1), bytes.slice(accentStart + 1)]));
    assert.deepEqual(events, [{ type: "text-delta", id: "t", delta: "olá" }]);
  });

  it("flushes a final line with no trailing newline", async () => {
    const events = await collect(responseOf(['data: {"type":"start"}']));
    assert.deepEqual(events, [{ type: "start" }]);
  });

  it("ignores a malformed final line and a bare [DONE] tail", async () => {
    assert.deepEqual(await collect(responseOf(['{"type":"start"}\n', "not json"])), [
      { type: "start" },
    ]);
    assert.deepEqual(await collect(responseOf(["data: [DONE]"])), []);
  });

  it("handles responses without a body", async () => {
    assert.deepEqual(await collect(new Response(null)), []);
  });

  it("releases the reader after the stream completes", async () => {
    const response = responseOf(['{"type":"start"}\n']);
    await collect(response);
    assert.equal(response.body?.locked, false);
  });

  it("releases the reader and rethrows when the stream errors", async () => {
    let pulled = 0;
    const response = new Response(
      new ReadableStream<Uint8Array>({
        pull(controller) {
          if (pulled++ === 0) {
            controller.enqueue(encoder.encode('{"type":"start"}\n'));
            return;
          }
          controller.error(new Error("boom"));
        },
      }),
    );
    const events: StreamEvent[] = [];
    await assert.rejects(async () => {
      for await (const event of readUiMessageStream(response)) events.push(event);
    }, /boom/);
    assert.deepEqual(events, [{ type: "start" }]);
    assert.equal(response.body?.locked, false);
  });
});
