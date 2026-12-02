/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyStreamEvent,
  countByName,
  groupParts,
  settleRunningTools,
  toolRunStatus,
} from "../src/core/stream/reducer.ts";
import type { StreamEvent } from "../src/core/stream/types.ts";
import type { AiChatMessage, AiMessagePart } from "../src/types/index.ts";

const base = (parts: AiMessagePart[] = []): AiChatMessage => ({
  id: "m1",
  role: "assistant",
  parts,
  createdAt: 0,
});

const toolPart = (id: string, name: string, status: "running" | "done" | "error") =>
  ({ type: "tool", tool: { toolCallId: id, toolName: name, status } }) as AiMessagePart;

describe("applyStreamEvent text and reasoning", () => {
  it("returns the same message for empty or non-string deltas", () => {
    const msg = base();
    assert.equal(applyStreamEvent(msg, { type: "text-delta", id: "t", delta: "" }), msg);
    assert.equal(
      applyStreamEvent(msg, { type: "text-delta", id: "t", delta: 42 as unknown as string }),
      msg,
    );
    assert.equal(applyStreamEvent(msg, { type: "reasoning-delta", id: "r", delta: "" }), msg);
  });

  it("appends consecutive text and switches when the part type changes", () => {
    const msg = [
      { type: "text-delta", id: "t", delta: "a" },
      { type: "text-delta", id: "t", delta: "b" },
      { type: "reasoning-delta", id: "r", delta: "think" },
      { type: "text-delta", id: "t2", delta: "c" },
    ].reduce<AiChatMessage>((m, event) => applyStreamEvent(m, event as StreamEvent), base());
    assert.deepEqual(msg.parts, [
      { type: "text", text: "ab" },
      { type: "reasoning", text: "think" },
      { type: "text", text: "c" },
    ]);
  });

  it("does not mutate the incoming message", () => {
    const msg = base([{ type: "text", text: "a" }]);
    const next = applyStreamEvent(msg, { type: "text-delta", id: "t", delta: "b" });
    assert.deepEqual(msg.parts, [{ type: "text", text: "a" }]);
    assert.deepEqual(next.parts, [{ type: "text", text: "ab" }]);
    assert.notEqual(next, msg);
  });
});

describe("applyStreamEvent step markers", () => {
  it("ignores a leading step, then adds exactly one", () => {
    const empty = base();
    assert.equal(applyStreamEvent(empty, { type: "start-step" }), empty);

    const withText = base([{ type: "text", text: "hi" }]);
    const one = applyStreamEvent(withText, { type: "start-step" });
    assert.deepEqual(one.parts, [{ type: "text", text: "hi" }, { type: "step" }]);
    assert.equal(applyStreamEvent(one, { type: "start-step" }), one);
  });
});

describe("applyStreamEvent tools", () => {
  it("upserts duplicate tool ids instead of adding parts", () => {
    const start = applyStreamEvent(
      base(),
      { type: "tool-input-start", toolCallId: "1", toolName: "songs_get" },
      1000,
    );
    const again = applyStreamEvent(
      start,
      { type: "tool-input-start", toolCallId: "1", toolName: "" },
      2000,
    );
    assert.equal(again.parts.length, 1);
    const tool = again.parts[0].type === "tool" && again.parts[0].tool;
    assert.equal(tool && tool.startedAt, 1000);
    assert.equal(tool && tool.status, "running");
    assert.equal(tool && tool.toolName, "");
  });

  it("falls back to a generic tool name when the event omits one", () => {
    const msg = applyStreamEvent(base(), {
      type: "tool-input-start",
      toolCallId: "1",
      toolName: undefined as unknown as string,
    });
    const part = msg.parts[0];
    assert.equal(part.type === "tool" && part.tool.toolName, "tool");
  });

  it("keeps the start timestamp and status when input becomes available", () => {
    const msg = applyStreamEvent(
      base(),
      { type: "tool-input-start", toolCallId: "1", toolName: "songs_get" },
      1000,
    );
    const withInput = applyStreamEvent(
      msg,
      { type: "tool-input-available", toolCallId: "1", toolName: "songs_get", input: { id: "s" } },
      2000,
    );
    const tool = withInput.parts[0].type === "tool" && withInput.parts[0].tool;
    assert.equal(tool && tool.startedAt, 1000);
    assert.equal(tool && tool.status, "running");
    assert.deepEqual(tool && tool.input, { id: "s" });
  });

  it("creates a running tool when input arrives before start", () => {
    const msg = applyStreamEvent(base(), {
      type: "tool-input-available",
      toolCallId: "1",
      toolName: "songs_get",
      input: null,
    });
    const tool = msg.parts[0].type === "tool" && msg.parts[0].tool;
    assert.equal(tool && tool.status, "running");
    assert.equal(tool && tool.input, null);
  });

  it("marks tool errors with a fallback message and preserves prior input", () => {
    const started = applyStreamEvent(base(), {
      type: "tool-input-available",
      toolCallId: "1",
      toolName: "songs_save",
      input: { id: "s" },
    });
    const failed = applyStreamEvent(
      started,
      { type: "tool-output-error", toolCallId: "1", toolName: "songs_save" },
      5000,
    );
    const tool = failed.parts[0].type === "tool" && failed.parts[0].tool;
    assert.equal(tool && tool.status, "error");
    assert.equal(tool && tool.errorText, "Tool failed");
    assert.deepEqual(tool && tool.input, { id: "s" });
    assert.equal(tool && tool.endedAt, 5000);
  });

  it("uses an explicit tool error message", () => {
    const msg = applyStreamEvent(base(), {
      type: "tool-output-error",
      toolCallId: "1",
      errorText: "no access",
    });
    const tool = msg.parts[0].type === "tool" && msg.parts[0].tool;
    assert.equal(tool && tool.errorText, "no access");
    assert.equal(tool && tool.toolName, "tool");
  });

  it("collects followups from suggest_followups output, capped and trimmed", () => {
    const started = applyStreamEvent(
      base(),
      {
        type: "tool-input-available",
        toolCallId: "1",
        toolName: "suggest_followups",
        input: { options: ["  one ", "two", "", 3, "three", "four", "five"] },
      },
      2000,
    );
    const done = applyStreamEvent(
      started,
      { type: "tool-output-available", toolCallId: "1", output: { ok: true } },
      3000,
    );
    assert.deepEqual(done.followups, ["one", "two", "three", "four"]);
    const tool = done.parts[0].type === "tool" && done.parts[0].tool;
    assert.equal(tool && tool.status, "done");
    assert.equal(tool && tool.startedAt, 2000);
    assert.equal(tool && tool.endedAt, 3000);
  });

  it("ignores malformed followup options", () => {
    const msg = applyStreamEvent(base(), {
      type: "tool-input-available",
      toolCallId: "1",
      toolName: "suggest_followups",
      input: { options: "one" },
    });
    const done = applyStreamEvent(msg, {
      type: "tool-output-available",
      toolCallId: "1",
      output: null,
    });
    assert.equal(done.followups, undefined);
  });

  it("keeps earlier followups when a later suggest tool has no options", () => {
    let msg = applyStreamEvent(base(), {
      type: "tool-input-available",
      toolCallId: "1",
      toolName: "suggest_followups",
      input: { options: ["keep me"] },
    });
    msg = applyStreamEvent(msg, { type: "tool-output-available", toolCallId: "1", output: {} });
    msg = applyStreamEvent(msg, {
      type: "tool-input-available",
      toolCallId: "2",
      toolName: "suggest_followups",
      input: {},
    });
    msg = applyStreamEvent(msg, { type: "tool-output-available", toolCallId: "2", output: {} });
    assert.deepEqual(msg.followups, ["keep me"]);
  });

  it("creates followups for a tool that never saw an input event", () => {
    const done = applyStreamEvent(
      base(),
      {
        type: "tool-output-available",
        toolCallId: "1",
        output: { ok: true },
      },
      4000,
    );
    assert.equal(done.followups, undefined);
    const tool = done.parts[0].type === "tool" && done.parts[0].tool;
    assert.equal(tool && tool.startedAt, 4000);
    assert.equal(tool && tool.endedAt, 4000);
  });
});

describe("applyStreamEvent metadata and lifecycle", () => {
  it("merges metadata, dropping undefined fields", () => {
    const msg = applyStreamEvent(base(), {
      type: "finish",
      messageMetadata: {
        model: "m",
        durationMs: "bad",
        steps: 2,
        usage: { inputTokens: 5 },
        truncated: true,
      },
    });
    assert.deepEqual(msg.meta, {
      model: "m",
      steps: 2,
      inputTokens: 5,
    });
    assert.equal(msg.truncated, true);
  });

  it("accumulates metadata from start, message-metadata and finish events", () => {
    let msg = applyStreamEvent(base(), {
      type: "message-metadata",
      messageMetadata: { model: "m", usage: { outputTokens: 9 } },
    });
    msg = applyStreamEvent(msg, {
      type: "finish",
      finishReason: "length",
      messageMetadata: { steps: 3, toolCalls: 1, toolLimit: 8, limitReached: true },
    });
    assert.deepEqual(msg.meta, {
      model: "m",
      outputTokens: 9,
      steps: 3,
      toolCalls: 1,
      toolLimit: 8,
      limitReached: true,
      finishReason: "length",
    });
  });

  it("returns the same message when there is nothing to merge", () => {
    const msg = base();
    assert.equal(applyStreamEvent(msg, { type: "start" }), msg);
    assert.equal(applyStreamEvent(msg, { type: "finish", finishReason: "" }), msg);
    assert.equal(applyStreamEvent(msg, { type: "message-metadata", messageMetadata: 7 }), msg);
  });

  it("keeps an existing truncated flag", () => {
    const msg = applyStreamEvent(base(), {
      type: "finish",
      messageMetadata: { steps: 1 },
    });
    msg.truncated = true;
    const next = applyStreamEvent(msg, { type: "finish", messageMetadata: { steps: 2 } });
    assert.equal(next.truncated, true);
  });

  it("records abort and errors", () => {
    const aborted = applyStreamEvent(base(), { type: "abort" });
    assert.equal(aborted.aborted, true);

    const failed = applyStreamEvent(base(), { type: "error" });
    assert.equal(failed.error, "AI stream error");
    const withText = applyStreamEvent(base(), { type: "error", errorText: "rate limited" });
    assert.equal(withText.error, "rate limited");
    assert.equal(withText.parts.length, 0);
  });

  it("ignores unknown event types", () => {
    const msg = base([{ type: "text", text: "kept" }]);
    assert.equal(applyStreamEvent(msg, { type: "something-new", payload: 1 }), msg);
  });
});

describe("settleRunningTools", () => {
  it("returns the same message when nothing is running", () => {
    const msg = base([{ type: "text", text: "a" }, toolPart("1", "songs_get", "done")]);
    assert.equal(settleRunningTools(msg, "stopped", 10), msg);
  });

  it("marks only running tools as errored", () => {
    const msg = base([
      toolPart("1", "a", "running"),
      { type: "text", text: "between" },
      toolPart("2", "b", "done"),
      toolPart("3", "c", "running"),
    ]);
    const next = settleRunningTools(msg, "Stopped by user", 5000);
    const tools = next.parts.filter((p) => p.type === "tool");
    assert.equal(tools.length, 3);
    assert.deepEqual(
      tools.map((p) =>
        p.type === "tool" ? [p.tool.status, p.tool.errorText, p.tool.endedAt] : [],
      ),
      [
        ["error", "Stopped by user", 5000],
        ["done", undefined, undefined],
        ["error", "Stopped by user", 5000],
      ],
    );
    assert.deepEqual(msg.parts[0].type === "tool" && msg.parts[0].tool.status, "running");
  });
});

describe("toolRunStatus", () => {
  it("counts each status and prefers running", () => {
    assert.deepEqual(toolRunStatus([]), { status: "done", running: 0, failed: 0, done: 0 });
    assert.deepEqual(
      toolRunStatus([
        { toolCallId: "1", toolName: "a", status: "done" },
        { toolCallId: "2", toolName: "b", status: "error" },
        { toolCallId: "3", toolName: "c", status: "running" },
      ]),
      { status: "running", running: 1, failed: 1, done: 1 },
    );
    assert.equal(
      toolRunStatus([
        { toolCallId: "1", toolName: "a", status: "error" },
        { toolCallId: "2", toolName: "b", status: "done" },
      ]).status,
      "error",
    );
    assert.equal(
      toolRunStatus([{ toolCallId: "1", toolName: "a", status: "done" }]).status,
      "done",
    );
  });
});

describe("countByName", () => {
  it("counts in first-seen order", () => {
    assert.deepEqual(countByName([]), []);
    assert.deepEqual(
      countByName([
        { toolCallId: "1", toolName: "b", status: "done" },
        { toolCallId: "2", toolName: "a", status: "done" },
        { toolCallId: "3", toolName: "b", status: "error" },
      ]),
      [
        ["b", 2],
        ["a", 1],
      ],
    );
  });
});

describe("groupParts", () => {
  it("returns no blocks for empty or ignorable parts", () => {
    assert.deepEqual(groupParts([]), []);
    assert.deepEqual(
      groupParts([
        { type: "step" },
        { type: "file", data: "data:", mimeType: "text/plain" },
        { type: "text", text: "   " },
        { type: "tool", tool: { toolCallId: "1", toolName: "studio_sync", status: "done" } },
      ]),
      [],
    );
  });

  it("keeps adjacent text parts separate and drops whitespace-only runs", () => {
    const blocks = groupParts([
      { type: "text", text: "one" },
      { type: "text", text: "two" },
      { type: "text", text: " " },
      { type: "reasoning", text: "why" },
    ]);
    assert.deepEqual(blocks, [
      { kind: "text", key: "text-0", text: "one" },
      { kind: "text", key: "text-1", text: "two" },
      { kind: "reasoning", key: "reasoning-3", text: "why" },
    ]);
  });

  it("groups tools across step markers but not across visible text", () => {
    const blocks = groupParts([
      toolPart("1", "a", "done"),
      { type: "step" },
      toolPart("2", "b", "running"),
      { type: "text", text: "done" },
      toolPart("3", "c", "done"),
    ]);
    assert.deepEqual(
      blocks.map((b) => b.kind),
      ["tools", "text", "tools"],
    );
    const first = blocks[0];
    assert.equal(first.kind === "tools" && first.tools.length, 2);
    assert.equal(first.kind === "tools" && first.key, "tools-1");
    const third = blocks[2];
    assert.equal(third.kind === "tools" && third.tools[0].toolCallId, "3");
  });
});
