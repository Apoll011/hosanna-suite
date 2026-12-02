/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { messageText, toUiMessages } from "../src/types/messages.ts";
import type { AiChatMessage } from "../src/types/chat.ts";

const assistant = (parts: AiChatMessage["parts"]): AiChatMessage => ({
  id: "a",
  role: "assistant",
  parts,
  createdAt: 0,
});

const user = (parts: AiChatMessage["parts"]): AiChatMessage => ({
  id: "u",
  role: "user",
  parts,
  createdAt: 0,
});

describe("messageText", () => {
  it("joins only text parts", () => {
    assert.equal(
      messageText(
        assistant([
          { type: "text", text: "a" },
          { type: "reasoning", text: "hidden" },
          { type: "text", text: "b" },
        ]),
      ),
      "ab",
    );
    assert.equal(messageText(assistant([{ type: "step" }])), "");
  });
});

describe("toUiMessages user turns", () => {
  it("drops empty text and non-text parts, keeping files", () => {
    const [out] = toUiMessages([
      user([
        { type: "text", text: "" },
        { type: "reasoning", text: "hidden" },
        { type: "text", text: "hello" },
        { type: "file", data: "data:x", mimeType: "text/plain" },
      ]),
    ]);
    assert.deepEqual(out.parts, [
      { type: "text", text: "hello" },
      { type: "file", url: "data:x", mediaType: "text/plain" },
    ]);
  });

  it("includes a filename only when present", () => {
    const [out] = toUiMessages([
      user([
        { type: "file", data: "data:x", mimeType: "text/plain", name: "notes.txt" },
        { type: "file", data: "data:y", mimeType: "text/plain" },
      ]),
    ]);
    assert.deepEqual(out.parts, [
      { type: "file", url: "data:x", mediaType: "text/plain", filename: "notes.txt" },
      { type: "file", url: "data:y", mediaType: "text/plain" },
    ]);
  });
});

describe("toUiMessages assistant turns", () => {
  it("drops turns with no renderable parts", () => {
    assert.deepEqual(
      toUiMessages([
        assistant([]),
        assistant([{ type: "step" }]),
        assistant([{ type: "reasoning", text: "hidden" }]),
      ]),
      [],
    );
  });

  it("omits running tools and empty text", () => {
    const [out] = toUiMessages([
      assistant([
        { type: "text", text: "" },
        { type: "tool", tool: { toolCallId: "1", toolName: "x", status: "running" } },
        { type: "tool", tool: { toolCallId: "2", toolName: "y", status: "done" } },
      ]),
    ]);
    assert.deepEqual(
      out.parts.map((p) => p.type),
      ["tool-y"],
    );
  });

  it("serializes error tools with fallback text", () => {
    const [out] = toUiMessages([
      assistant([
        {
          type: "tool",
          tool: {
            toolCallId: "1",
            toolName: "songs_save",
            status: "error",
            input: { id: "s1" },
          },
        },
        {
          type: "tool",
          tool: {
            toolCallId: "2",
            toolName: "songs_move",
            status: "error",
            errorText: "denied",
          },
        },
      ]),
    ]);
    assert.deepEqual(out.parts, [
      {
        type: "tool-songs_save",
        toolCallId: "1",
        input: { id: "s1" },
        state: "output-error",
        errorText: "Tool failed",
      },
      {
        type: "tool-songs_move",
        toolCallId: "2",
        input: {},
        state: "output-error",
        errorText: "denied",
      },
    ]);
  });

  it("defaults missing tool input to an empty object", () => {
    const [out] = toUiMessages([
      assistant([
        {
          type: "tool",
          tool: { toolCallId: "1", toolName: "x", status: "done", output: null },
        },
      ]),
    ]);
    assert.deepEqual(out.parts, [
      {
        type: "tool-x",
        toolCallId: "1",
        input: {},
        state: "output-available",
        output: null,
      },
    ]);
  });

  it("clips long string outputs", () => {
    const output = "x".repeat(6001);
    const [out] = toUiMessages([
      assistant([
        { type: "tool", tool: { toolCallId: "1", toolName: "x", status: "done", output } },
      ]),
    ]);
    const part = out.parts[0] as unknown as { output: string };
    assert.equal(part.output, `${"x".repeat(6000)}\n…[clipped]`);
  });

  it("keeps short outputs as structured values", () => {
    const output = { rows: [1, 2] };
    const [out] = toUiMessages([
      assistant([
        { type: "tool", tool: { toolCallId: "1", toolName: "x", status: "done", output } },
      ]),
    ]);
    assert.equal((out.parts[0] as unknown as { output: unknown }).output, output);
  });

  it("clips long JSON outputs to a string", () => {
    const output = { rows: Array.from({ length: 400 }, (_, i) => ({ i, text: "x".repeat(20) })) };
    const [out] = toUiMessages([
      assistant([
        { type: "tool", tool: { toolCallId: "1", toolName: "x", status: "done", output } },
      ]),
    ]);
    const clipped = (out.parts[0] as unknown as { output: string }).output;
    assert.equal(typeof clipped, "string");
    assert.equal(clipped.length, 6000 + "…[clipped]".length);
    assert.ok(clipped.startsWith('{"rows":['));
  });

  it("falls back to String for unserializable outputs", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const [out] = toUiMessages([
      assistant([
        {
          type: "tool",
          tool: { toolCallId: "1", toolName: "x", status: "done", output: circular },
        },
      ]),
    ]);
    assert.equal((out.parts[0] as unknown as { output: string }).output, "[object Object]");
  });
});
