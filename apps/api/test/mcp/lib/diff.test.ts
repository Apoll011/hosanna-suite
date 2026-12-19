// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeDiff, summarizeSongEditDiff } from "../../../src/mcp/lib/diff.js";
import { validateServiceElements } from "../../../src/validators/serviceElement.validators.js";
import { validateChordProContent } from "../../../src/mcp/lib/chordproGate.js";
import { createHosannaMcpServer } from "../../../src/mcp/server.js";

describe("summarizeDiff", () => {
  it("detects unchanged content", () => {
    const result = summarizeDiff("a\nb", "a\nb");
    assert.equal(result.unchanged, true);
    assert.equal(result.preview, "(no changes)");
  });

  it("counts added and removed lines", () => {
    const result = summarizeDiff("a\nb", "a\nc");
    assert.equal(result.unchanged, false);
    assert.ok(result.addedLines >= 1);
    assert.ok(result.removedLines >= 1);
  });

  it("treats empty → content as pure additions", () => {
    const result = summarizeDiff("", "one\ntwo");
    assert.equal(result.unchanged, false);
    assert.equal(result.addedLines, 2);
    assert.equal(result.removedLines, 1); // empty string still yields one "" line
    assert.match(result.preview, /\+ one/);
    assert.match(result.preview, /\+ two/);
  });

  it("caps preview length for large diffs", () => {
    const before = Array.from({ length: 30 }, (_, i) => `old-${i}`).join("\n");
    const after = Array.from({ length: 30 }, (_, i) => `new-${i}`).join("\n");
    const result = summarizeDiff(before, after);
    assert.ok(result.addedLines + result.removedLines > 40);
    assert.match(result.preview, /more line changes/);
    assert.ok(result.preview.split("\n").length <= 41);
  });

  it("summarizes a removed trailing blank line with consistent counts", () => {
    const lines = Array.from({ length: 18 }, (_, i) => `line-${i + 1}`);
    const before = `${lines.join("\n")}\n`;
    const after = lines.join("\n");
    const result = summarizeDiff(before, after);

    assert.equal(result.unchanged, false);
    assert.equal(result.formattingOnly, true);
    assert.equal(result.beforeLines, 19);
    assert.equal(result.afterLines, 18);
    assert.equal(result.addedLines, 0);
    assert.equal(result.removedLines, 1);
    assert.equal(result.beforeLines - result.removedLines + result.addedLines, result.afterLines);
    assert.match(result.preview, /Formatting only: removed trailing blank line/);
  });

  it("summarizes collapsed repeated blank lines", () => {
    const before = "{title: Song}\n\n\n[G]Verse 1";
    const after = "{title: Song}\n\n[G]Verse 1";
    const result = summarizeDiff(before, after);

    assert.equal(result.unchanged, false);
    assert.equal(result.formattingOnly, true);
    assert.equal(result.beforeLines, 4);
    assert.equal(result.afterLines, 3);
    assert.equal(result.addedLines, 0);
    assert.equal(result.removedLines, 1);
    assert.equal(result.beforeLines - result.removedLines + result.addedLines, result.afterLines);
    assert.match(result.preview, /Formatting only: removed 1 repeated blank line/);
  });

  it("represents small indentation edits and summarizes noisy indentation edits", () => {
    const small = summarizeDiff("  [G]Hello\n[C]World", "[G]Hello\n[C]World");
    assert.equal(small.unchanged, false);
    assert.equal(small.formattingOnly, true);
    assert.equal(small.beforeLines, 2);
    assert.equal(small.afterLines, 2);
    assert.equal(small.addedLines, 1);
    assert.equal(small.removedLines, 1);
    assert.match(small.preview, /Formatting only: updated indentation on 1 line/);
    assert.match(small.preview, /- {3}\[G\]Hello/);
    assert.match(small.preview, /\+ \[G\]Hello/);

    const manyBefore = Array.from({ length: 8 }, (_, i) => `  line-${i}`).join("\n");
    const manyAfter = Array.from({ length: 8 }, (_, i) => `line-${i}`).join("\n");
    const noisy = summarizeDiff(manyBefore, manyAfter);
    assert.equal(noisy.unchanged, false);
    assert.equal(noisy.formattingOnly, true);
    assert.equal(noisy.addedLines, 8);
    assert.equal(noisy.removedLines, 8);
    assert.equal(noisy.beforeLines - noisy.removedLines + noisy.addedLines, noisy.afterLines);
    assert.equal(noisy.preview, "Formatting only: updated indentation on 8 lines");
  });

  it("summarizes line-ending normalization without noisy line diffs", () => {
    const before = "{title: Song}\r\n[G]Line 1\r\n[C]Line 2";
    const after = "{title: Song}\n[G]Line 1\n[C]Line 2";
    const result = summarizeDiff(before, after);

    assert.equal(result.unchanged, false);
    assert.equal(result.formattingOnly, true);
    assert.equal(result.beforeLines, 3);
    assert.equal(result.afterLines, 3);
    assert.equal(result.addedLines, 0);
    assert.equal(result.removedLines, 0);
    assert.equal(result.beforeLines - result.removedLines + result.addedLines, result.afterLines);
    assert.equal(result.preview, "Formatting only: normalized line endings (CRLF -> LF)");
  });

  it("represents whitespace-only edits on lines and blank lines", () => {
    const inlineAndTrailing = summarizeDiff("[G]Hello   world  ", "[G]Hello world");
    assert.equal(inlineAndTrailing.unchanged, false);
    assert.equal(inlineAndTrailing.formattingOnly, true);
    assert.equal(inlineAndTrailing.addedLines, 1);
    assert.equal(inlineAndTrailing.removedLines, 1);
    assert.match(inlineAndTrailing.preview, /updated trailing whitespace on 1 line/);
    assert.match(inlineAndTrailing.preview, /adjusted whitespace on 1 line/);

    const blankWhitespace = summarizeDiff("a\n   \nb", "a\n\nb");
    assert.equal(blankWhitespace.unchanged, false);
    assert.equal(blankWhitespace.formattingOnly, true);
    assert.equal(blankWhitespace.beforeLines, 3);
    assert.equal(blankWhitespace.afterLines, 3);
    assert.equal(blankWhitespace.addedLines, 1);
    assert.equal(blankWhitespace.removedLines, 1);
    assert.match(blankWhitespace.preview, /cleaned whitespace-only line/);
    assert.match(blankWhitespace.preview, /\+ \(blank line\)/);
  });

  it("represents blank-line changes alongside content changes", () => {
    const result = summarizeDiff("[G]Old\n\n[C]Keep", "[G]New\n[C]Keep");
    assert.equal(result.unchanged, false);
    assert.equal(result.formattingOnly, false);
    assert.equal(result.beforeLines, 3);
    assert.equal(result.afterLines, 2);
    assert.equal(result.removedLines, 2);
    assert.equal(result.addedLines, 1);
    assert.equal(result.beforeLines - result.removedLines + result.addedLines, result.afterLines);
    assert.match(result.preview, /- \[G\]Old/);
    assert.match(result.preview, /- \(blank line\)/);
    assert.match(result.preview, /\+ \[G\]New/);
  });
});

describe("summarizeSongEditDiff", () => {
  const baseSong = {
    title: "Amazing Grace",
    artist: "John Newton",
    content: "{title: Amazing Grace}\n{artist: John Newton}\n[G]Amazing grace",
    tags: ["hymn"],
    folderId: null,
    song_number: null,
  };

  it("reports unchanged for a true no-op proposal", () => {
    const result = summarizeSongEditDiff(baseSong, { ...baseSong, tags: ["hymn"] });
    assert.equal(result.unchanged, true);
    assert.equal(result.metadata.unchanged, true);
    assert.deepEqual(result.metadata.changes, []);
    assert.equal(result.content.unchanged, true);
    assert.equal(result.preview, "(no changes)");
  });

  it("includes one-field metadata-only edits in diff and preview", () => {
    const result = summarizeSongEditDiff(baseSong, {
      ...baseSong,
      tags: ["hymn", "classic"],
    });
    assert.equal(result.unchanged, false);
    assert.equal(result.content.unchanged, true);
    assert.equal(result.metadata.unchanged, false);
    assert.deepEqual(result.metadata.changes, [
      { field: "tags", before: ["hymn"], after: ["hymn", "classic"] },
    ]);
    assert.match(result.preview, /Metadata:/);
    assert.match(result.preview, /tags:/);
    assert.doesNotMatch(result.preview, /\(no changes\)/);
  });

  it("includes multi-field metadata-only edits with before/after values", () => {
    const folderId = "11111111-1111-4111-8111-111111111111";
    const result = summarizeSongEditDiff(baseSong, {
      ...baseSong,
      title: "Amazing Grace (Live)",
      artist: "Chris Tomlin",
      tags: ["hymn", "modern"],
      folderId,
      song_number: 42,
    });
    assert.equal(result.unchanged, false);
    assert.equal(result.content.unchanged, true);
    assert.equal(result.metadata.unchanged, false);
    assert.deepEqual(
      result.metadata.changes.map((c) => c.field),
      ["title", "artist", "tags", "folderId", "song_number"],
    );
    assert.match(result.metadata.preview, /title: "Amazing Grace" -> "Amazing Grace \(Live\)"/);
    assert.match(result.metadata.preview, /artist: "John Newton" -> "Chris Tomlin"/);
    assert.match(
      result.metadata.preview,
      /folderId: null -> "11111111-1111-4111-8111-111111111111"/,
    );
    assert.match(result.metadata.preview, /song_number: null -> 42/);
  });

  it("presents metadata and content diffs separately when both change", () => {
    const result = summarizeSongEditDiff(baseSong, {
      ...baseSong,
      title: "Amazing Grace (Edited)",
      content: "{title: Amazing Grace (Edited)}\n{artist: John Newton}\n[G]Amazing grace",
    });
    assert.equal(result.unchanged, false);
    assert.equal(result.metadata.unchanged, false);
    assert.equal(result.content.unchanged, false);
    assert.match(result.preview, /Metadata:\n- title:/);
    assert.match(
      result.preview,
      /Content:\n- \{title: Amazing Grace\}\n\+ \{title: Amazing Grace \(Edited\)\}/,
    );
  });
});

describe("validateServiceElements", () => {
  it("requires songId for song elements", () => {
    const result = validateServiceElements([{ id: "1", type: "song", title: "Test" }]);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("songId")));
  });

  it("accepts a welcome element", () => {
    const result = validateServiceElements([
      { id: "1", type: "welcome", title: "Welcome", position: 0 },
    ]);
    assert.equal(result.ok, true);
  });
});

describe("validateChordProContent", () => {
  it("accepts a simple valid document", () => {
    const report = validateChordProContent("{title: Test}\n{key: G}\n[G]Hello");
    assert.equal(report.ok, true);
    assert.equal(report.metadata.title, "Test");
  });

  it("reports unclosed braces", () => {
    const report = validateChordProContent("{title: Broken\n[G]Hi");
    assert.equal(report.ok, false);
  });
});

describe("createHosannaMcpServer", () => {
  it("registers without throwing", () => {
    const server = createHosannaMcpServer();
    assert.ok(server);
    assert.equal(typeof server.registerTool, "function");
  });
});
