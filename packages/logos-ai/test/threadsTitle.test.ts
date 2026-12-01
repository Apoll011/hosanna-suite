/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deriveThreadTitle } from "../src/core/threads/title.ts";
import type { AiChatMessage, AiThread } from "../src/types/index.ts";

const message = (role: "user" | "assistant", parts: AiChatMessage["parts"]): AiChatMessage => ({
  id: `${role}-${parts.length}`,
  role,
  parts,
  createdAt: 0,
});

const thread = (messages: AiChatMessage[]): AiThread => ({
  id: "t",
  title: "",
  createdAt: 0,
  updatedAt: 0,
  messages,
});

describe("deriveThreadTitle", () => {
  it("returns an empty title without a user message", () => {
    assert.equal(deriveThreadTitle(thread([])), "");
    assert.equal(
      deriveThreadTitle(thread([message("assistant", [{ type: "text", text: "Hello" }])])),
      "",
    );
  });

  it("uses the first user message, ignoring later ones", () => {
    const title = deriveThreadTitle(
      thread([
        message("assistant", [{ type: "text", text: "Greeting" }]),
        message("user", [{ type: "text", text: "First question" }]),
        message("user", [{ type: "text", text: "Second question" }]),
      ]),
    );
    assert.equal(title, "First question");
  });

  it("joins text parts and ignores tool, reasoning and file parts", () => {
    const title = deriveThreadTitle(
      thread([
        message("user", [
          { type: "text", text: "Fix " },
          { type: "reasoning", text: "hidden" },
          { type: "tool", tool: { toolCallId: "1", toolName: "x", status: "done" } },
          { type: "text", text: "this song" },
        ]),
      ]),
    );
    assert.equal(title, "Fix this song");
  });

  it("collapses whitespace and trims", () => {
    assert.equal(
      deriveThreadTitle(
        thread([
          message("user", [
            { type: "text", text: "  line one\n\nline\ttwo   " },
            { type: "text", text: "\n end  " },
          ]),
        ]),
      ),
      "line one line two end",
    );
  });

  it("returns an empty string for a user message without text", () => {
    assert.equal(deriveThreadTitle(thread([message("user", [{ type: "step" }])])), "");
  });

  it("keeps a 60-character title unchanged", () => {
    const text = "a".repeat(60);
    assert.equal(deriveThreadTitle(thread([message("user", [{ type: "text", text }])])), text);
  });

  it("truncates longer titles to 60 characters with an ellipsis", () => {
    const title = deriveThreadTitle(
      thread([message("user", [{ type: "text", text: "b".repeat(61) }])]),
    );
    assert.equal(title.length, 60);
    assert.equal(title, `${"b".repeat(59)}…`);
  });

  it("counts UTF-16 units for unicode titles", () => {
    const emoji = "😀".repeat(30);
    assert.equal(emoji.length, 60);
    assert.equal(
      deriveThreadTitle(thread([message("user", [{ type: "text", text: emoji }])])),
      emoji,
    );

    const longer = "é".repeat(61);
    assert.equal(
      deriveThreadTitle(thread([message("user", [{ type: "text", text: longer }])])),
      `${"é".repeat(59)}…`,
    );
  });
});
