/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Wrench } from "lucide-react";
import {
  formatDuration,
  normalizeToolName,
  parseToolOutput,
  toolIcon,
  toolLabel,
  toolPayloadText,
  toolResultHint,
  toolSummary,
} from "../src/core/tools/meta.ts";
import type { AiToolCallState } from "../src/types/index.ts";
import type { LogosTranslate } from "../src/kernel/host.ts";

describe("normalizeToolName", () => {
  it("replaces dots with underscores and leaves other characters alone", () => {
    assert.equal(normalizeToolName("songs.get"), "songs_get");
    assert.equal(normalizeToolName("folders.update.many"), "folders_update_many");
    assert.equal(normalizeToolName("songs_save"), "songs_save");
    assert.equal(normalizeToolName(""), "");
  });
});

describe("toolIcon", () => {
  it("maps known tools and dotted aliases", () => {
    assert.notEqual(toolIcon("songs_get"), Wrench);
    assert.equal(toolIcon("songs.get"), toolIcon("songs_get"));
    assert.equal(toolIcon("hosanna_capabilities"), toolIcon("hosanna.capabilities"));
  });

  it("falls back to a wrench for unknown tools", () => {
    assert.equal(toolIcon("totally_unknown"), Wrench);
    assert.equal(toolIcon(""), Wrench);
  });
});

describe("toolLabel", () => {
  const t: LogosTranslate = (key) => (key === "ai.chat.tools.songs_get" ? "Get song" : key);

  it("uses a translated label when the dictionary has one", () => {
    assert.equal(toolLabel("songs_get", t), "Get song");
    assert.equal(toolLabel("songs.get", t), "Get song");
  });

  it("prettifies known tools with a missing translation", () => {
    assert.equal(toolLabel("songs_save", t), "Songs save");
    assert.equal(toolLabel("folders.create", t), "Folders create");
  });

  it("prettifies unknown tools", () => {
    assert.equal(toolLabel("internal_tool", t), "Internal tool");
    assert.equal(toolLabel("", t), "");
  });
});

describe("parseToolOutput", () => {
  it("parses JSON strings and leaves plain strings alone", () => {
    assert.deepEqual(parseToolOutput('{"a":1}'), { a: 1 });
    assert.deepEqual(parseToolOutput("[1,2]"), [1, 2]);
    assert.equal(parseToolOutput("plain text"), "plain text");
    assert.equal(parseToolOutput('{"broken"'), '{"broken"');
  });

  it("passes through null, primitives and plain objects", () => {
    assert.equal(parseToolOutput(null), null);
    assert.equal(parseToolOutput(undefined), undefined);
    assert.equal(parseToolOutput(4), 4);
    assert.deepEqual(parseToolOutput({ a: 1 }), { a: 1 });
  });

  it("unwraps text and content envelopes recursively", () => {
    assert.deepEqual(parseToolOutput({ text: '{"a":1}' }), { a: 1 });
    assert.equal(parseToolOutput({ text: "plain" }), "plain");
    assert.deepEqual(
      parseToolOutput({
        content: [
          { type: "text", text: '{"a":' },
          { type: "tool", text: "ignored" },
          { type: "text", text: "1}" },
        ],
      }),
      { a: 1 },
    );
  });

  it("returns the envelope when there is no usable text", () => {
    const empty = { content: [] };
    assert.deepEqual(parseToolOutput(empty), empty);
    const noText = { content: [{ type: "image" }] };
    assert.deepEqual(parseToolOutput(noText), noText);
  });
});

describe("toolSummary", () => {
  const tool = (input: unknown): AiToolCallState => ({
    toolCallId: "1",
    toolName: "x",
    status: "done",
    input,
  });

  it("returns the first summary field found", () => {
    assert.equal(toolSummary(tool({ query: "q", title: "t", name: "n" })), "n");
    assert.equal(toolSummary(tool({ title: "t", query: "q" })), "t");
    assert.equal(toolSummary(tool({ targetKey: "k" })), "k");
  });

  it("trims values and clips long ones", () => {
    assert.equal(toolSummary(tool({ name: "   my song   " })), "my song");
    const long = "x".repeat(60);
    const clipped = toolSummary(tool({ name: long }));
    assert.equal(clipped.length, 48);
    assert.equal(clipped, `${"x".repeat(47)}…`);
  });

  it("ignores blank and non-string summary fields", () => {
    assert.equal(toolSummary(tool({ name: "   ", title: "Title" })), "Title");
    assert.equal(toolSummary(tool({ name: 5, title: null, reason: "why" })), "why");
  });

  it("appends color, icon and id counts", () => {
    assert.equal(
      toolSummary(tool({ name: "chip", color: "red", icon: "star", ids: [1, 2], songIds: ["a"] })),
      "chip · red · star · 2× · 1×",
    );
    assert.equal(toolSummary(tool({ color: "blue" })), "blue");
    assert.equal(toolSummary(tool({ ids: [] })), "0×");
  });

  it("returns an empty string for unusable input", () => {
    assert.equal(toolSummary(tool(null)), "");
    assert.equal(toolSummary(tool("string")), "");
    assert.equal(toolSummary(tool(["a"])), "");
    assert.equal(toolSummary(tool({})), "");
  });
});

describe("toolResultHint", () => {
  const tool = (status: AiToolCallState["status"], output: unknown): AiToolCallState => ({
    toolCallId: "1",
    toolName: "x",
    status,
    output,
  });

  it("only reports finished tools", () => {
    assert.equal(toolResultHint(tool("running", [1])), "");
    assert.equal(toolResultHint(tool("error", [1])), "");
  });

  it("counts arrays and known collection keys", () => {
    assert.equal(toolResultHint(tool("done", [1, 2, 3])), "3");
    assert.equal(toolResultHint(tool("done", { songs: [1, 2], services: [1] })), "2");
    assert.equal(toolResultHint(tool("done", { services: [1] })), "1");
    assert.equal(toolResultHint(tool("done", { items: [] })), "0");
  });

  it("parses JSON strings and unwraps envelopes", () => {
    assert.equal(toolResultHint(tool("done", '{"songs":[{},{}]}')), "2");
    assert.equal(toolResultHint(tool("done", { text: '{"folders":[{}]}' })), "1");
  });

  it("returns an empty hint for scalars and unknown shapes", () => {
    assert.equal(toolResultHint(tool("done", null)), "");
    assert.equal(toolResultHint(tool("done", 5)), "");
    assert.equal(toolResultHint(tool("done", { ok: true })), "");
  });
});

describe("formatDuration", () => {
  it("formats milliseconds and seconds", () => {
    assert.equal(formatDuration(undefined), "");
    assert.equal(formatDuration(-1), "");
    assert.equal(formatDuration(0), "1 ms");
    assert.equal(formatDuration(1), "1 ms");
    assert.equal(formatDuration(999), "999 ms");
    assert.equal(formatDuration(1000), "1.0 s");
    assert.equal(formatDuration(1500), "1.5 s");
    assert.equal(formatDuration(9999), "10.0 s");
    assert.equal(formatDuration(10_000), "10 s");
    assert.equal(formatDuration(123_456), "123 s");
  });
});

describe("toolPayloadText", () => {
  it("returns plain text as-is and pretty-prints JSON", () => {
    assert.equal(toolPayloadText(null), "");
    assert.equal(toolPayloadText(undefined), "");
    assert.equal(toolPayloadText("plain"), "plain");
    assert.equal(toolPayloadText("42"), "42");
    assert.equal(toolPayloadText(42), "42");
    assert.equal(toolPayloadText('{"a":1}'), '{\n  "a": 1\n}');
    assert.equal(toolPayloadText({ a: 1 }), '{\n  "a": 1\n}');
  });

  it("falls back to String for values JSON cannot encode", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    assert.equal(toolPayloadText(circular), "[object Object]");
  });
});
