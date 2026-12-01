// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildItems,
  buildSplitItems,
  computeDiff,
  diffSequences,
  resolveHunks,
  segmentLine,
  splitLines,
  tokenizeLine,
  wordDiff,
} from "../src/diff/diff";

describe("tokenizeLine", () => {
  it("returns no tokens for an empty string", () => {
    assert.deepEqual(tokenizeLine(""), []);
  });

  it("keeps chords atomic and splits punctuation and whitespace", () => {
    assert.deepEqual(tokenizeLine("[C]hello, world!"), [
      "[C]",
      "hello",
      ",",
      " ",
      "world",
      "!",
    ]);
    assert.deepEqual(tokenizeLine("[C][G]"), ["[C]", "[G]"]);
  });

  it("preserves whitespace-only input", () => {
    assert.deepEqual(tokenizeLine("   "), ["   "]);
  });

  it("keeps unicode words together", () => {
    assert.deepEqual(tokenizeLine("ção 日本"), ["ção", " ", "日本"]);
  });
});

describe("wordDiff", () => {
  it("reports full similarity for identical text", () => {
    assert.deepEqual(wordDiff("abc def", "abc def"), {
      oldRanges: [],
      newRanges: [],
      similarity: 1,
    });
  });

  it("handles empty sides", () => {
    assert.deepEqual(wordDiff("", ""), { oldRanges: [], newRanges: [], similarity: 0 });
    assert.deepEqual(wordDiff("", "abc"), {
      oldRanges: [],
      newRanges: [[0, 3]],
      similarity: 0,
    });
  });

  it("treats chords as single tokens and reports their ranges", () => {
    const diff = wordDiff("[C]hello world", "[G]hello world");
    assert.deepEqual(diff.oldRanges, [[0, 3]]);
    assert.deepEqual(diff.newRanges, [[0, 3]]);
    assert.ok(Math.abs(diff.similarity - 11 / 14) < 1e-9);
  });

  it("reports unrelated lines with full ranges and zero similarity", () => {
    assert.deepEqual(wordDiff("abcdef", "zzzzzz"), {
      oldRanges: [[0, 6]],
      newRanges: [[0, 6]],
      similarity: 0,
    });
  });
});

describe("splitLines", () => {
  it("normalizes CRLF and bare CR", () => {
    assert.deepEqual(splitLines("a\r\nb\r\n"), ["a", "b"]);
    assert.deepEqual(splitLines("a\rb"), ["a", "b"]);
  });

  it("distinguishes an empty document from one newline", () => {
    assert.deepEqual(splitLines(""), []);
    assert.deepEqual(splitLines("\n"), [""]);
  });

  it("drops only one trailing newline", () => {
    assert.deepEqual(splitLines("a\n\n"), ["a", ""]);
  });
});

describe("diffSequences", () => {
  it("handles both-empty and one-empty inputs", () => {
    assert.deepEqual(diffSequences([], []), []);
    assert.deepEqual(diffSequences([1], []), [{ type: "delete", aIndex: 0, bIndex: -1 }]);
    assert.deepEqual(diffSequences([], [1]), [{ type: "insert", aIndex: -1, bIndex: 0 }]);
  });

  it("supports a custom equality predicate", () => {
    const ops = diffSequences([1, 2, 3], [1, 3], (a, b) => a === b);
    assert.deepEqual(ops, [
      { type: "equal", aIndex: 0, bIndex: 0 },
      { type: "delete", aIndex: 1, bIndex: -1 },
      { type: "equal", aIndex: 2, bIndex: 1 },
    ]);
  });

  it("trims the common prefix and suffix", () => {
    const ops = diffSequences(["a", "X", "b"], ["a", "Y", "b"]);
    assert.deepEqual(ops, [
      { type: "equal", aIndex: 0, bIndex: 0 },
      { type: "delete", aIndex: 1, bIndex: -1 },
      { type: "insert", aIndex: -1, bIndex: 1 },
      { type: "equal", aIndex: 2, bIndex: 2 },
    ]);
  });
});

describe("computeDiff", () => {
  it("reports identical and empty inputs as identical", () => {
    assert.deepEqual(computeDiff("a\nb", "a\nb").stats, { added: 0, removed: 0, changes: 0 });
    assert.equal(computeDiff("", "").identical, true);
    assert.deepEqual(computeDiff("", "").hunks, []);
  });

  it("counts pure insertions and deletions", () => {
    assert.deepEqual(computeDiff("a\nb", "a\nx\nb").stats, {
      added: 1,
      removed: 0,
      changes: 1,
    });
    assert.deepEqual(computeDiff("a\nx\nb", "a\nb").stats, {
      added: 0,
      removed: 1,
      changes: 1,
    });
  });

  it("pairs changed lines into one hunk", () => {
    const diff = computeDiff("a\nx\nb", "a\ny\nb");
    assert.deepEqual(
      diff.lines.map((line) => ({ type: line.type, hunk: line.hunk })),
      [
        { type: "equal", hunk: -1 },
        { type: "delete", hunk: 0 },
        { type: "insert", hunk: 0 },
        { type: "equal", hunk: -1 },
      ],
    );
    assert.equal(diff.identical, false);
  });
});

describe("resolveHunks", () => {
  const diff = computeDiff("a\nx\nb", "a\ny\nb");

  it("returns the modified text when nothing is rejected", () => {
    assert.equal(resolveHunks(diff), "a\ny\nb");
    assert.equal(resolveHunks(diff, []), "a\ny\nb");
  });

  it("returns the original text when every hunk is rejected", () => {
    assert.equal(resolveHunks(diff, [0]), "a\nx\nb");
    assert.equal(resolveHunks(diff, new Set([0])), "a\nx\nb");
  });

  it("resolves insertions and deletions independently", () => {
    const insertion = computeDiff("a\nb", "a\nb\nc");
    assert.equal(resolveHunks(insertion), "a\nb\nc");
    assert.equal(resolveHunks(insertion, [0]), "a\nb");

    const deletion = computeDiff("a\nb\nc", "a\nc");
    assert.equal(resolveHunks(deletion), "a\nc");
    assert.equal(resolveHunks(deletion, [0]), "a\nb\nc");
  });

  it("preserves a trailing newline from the modified text", () => {
    const trailing = computeDiff("a\n", "a\nb\n");
    assert.equal(resolveHunks(trailing), "a\nb\n");
    assert.equal(resolveHunks(trailing, [0]), "a\n");
  });
});

describe("buildItems", () => {
  it("returns no items for identical empty text", () => {
    assert.deepEqual(buildItems(computeDiff("", ""), 2), []);
  });

  it("folds unchanged runs and keeps nearby context", () => {
    const diff = computeDiff("a\nb\nc\nd\ne", "a\nB\nc\nd\ne");
    const items = buildItems(diff, 0);
    assert.equal(items[0].kind, "line");
    assert.equal(items[items.length - 1].kind, "fold");
    const fold = items[items.length - 1];
    assert.equal(fold.kind === "fold" ? fold.lines.length : 0, 3);
  });

  it("expands a fold when its id is listed", () => {
    const diff = computeDiff("a\nb\nc\nd\ne", "a\nB\nc\nd\ne");
    const collapsed = buildItems(diff, 0);
    const fold = collapsed.find((item) => item.kind === "fold");
    assert.ok(fold);
    const expanded = buildItems(diff, 0, new Set([fold.id]));
    assert.equal(expanded.some((item) => item.kind === "fold"), false);
  });
});

describe("buildSplitItems", () => {
  it("pairs deletes with inserts and mirrors equal lines", () => {
    const rows = buildSplitItems(buildItems(computeDiff("a\nx\nb", "a\ny\nb"), 0));
    assert.deepEqual(
      rows.map((row) => ({
        kind: row.kind,
        left: row.kind === "row" ? row.left?.text : undefined,
        right: row.kind === "row" ? row.right?.text : undefined,
      })),
      [
        { kind: "row", left: "a", right: "a" },
        { kind: "row", left: "x", right: "y" },
        { kind: "row", left: "b", right: "b" },
      ],
    );
  });

  it("keeps fold items intact", () => {
    const items = buildItems(computeDiff("a\nb\nc\nd\ne", "a\nB\nc\nd\ne"), 0);
    const split = buildSplitItems(items);
    assert.equal(split.some((item) => item.kind === "fold"), true);
  });
});

describe("segmentLine", () => {
  it("returns no segments for an empty line", () => {
    assert.deepEqual(segmentLine(""), []);
  });

  it("tags whole comment lines", () => {
    assert.deepEqual(segmentLine("# hi [C]"), [
      { text: "# hi [C]", syntax: "comment", changed: false },
    ]);
  });

  it("splits plain text, chords, and directives", () => {
    assert.deepEqual(segmentLine("{title: X}text"), [
      { text: "{title: X}", syntax: "directive", changed: false },
      { text: "text", syntax: "text", changed: false },
    ]);
    assert.deepEqual(segmentLine("[C]x"), [
      { text: "[C]", syntax: "chord", changed: false },
      { text: "x", syntax: "text", changed: false },
    ]);
  });

  it("marks changed ranges and clamps out-of-bounds ranges", () => {
    assert.deepEqual(segmentLine("abcdef", [[1, 3]]), [
      { text: "a", syntax: "text", changed: false },
      { text: "bc", syntax: "text", changed: true },
      { text: "def", syntax: "text", changed: false },
    ]);
    assert.deepEqual(segmentLine("abc", [[-5, 99]]), [
      { text: "abc", syntax: "text", changed: true },
    ]);
  });
});
