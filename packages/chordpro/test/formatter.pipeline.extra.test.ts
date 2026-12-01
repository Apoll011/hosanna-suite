// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { formatChordPro } from "../src/formatter/format";
import { normalizeLine } from "../src/formatter/normalize";
import type { FormatOptions } from "../src/formatter/types";

const OPTIONS: Required<FormatOptions> = {
  maxBlankLines: 1,
  normalizeNotationAliases: true,
  expandDirectiveAliases: true,
  normalizeChordLyricSpacing: true,
};

function normalize(line: string, overrides: Partial<FormatOptions> = {}) {
  const result = normalizeLine(line, 1, { ...OPTIONS, ...overrides });
  return {
    content: result.content,
    changes: result.changes.map((change) => change.type),
    warnings: result.warnings.map((warning) => warning.type),
  };
}

describe("normalizeLine: whitespace and empty input", () => {
  it("preserves an empty line without reporting changes", () => {
    assert.deepEqual(normalize(""), { content: "", changes: [], warnings: [] });
  });

  it("collapses whitespace-only lines to empty", () => {
    assert.deepEqual(normalize("   "), { content: "", changes: ["whitespace"], warnings: [] });
  });

  it("trims leading and trailing whitespace", () => {
    assert.deepEqual(normalize("  text  "), {
      content: "text",
      changes: ["whitespace", "whitespace"],
      warnings: [],
    });
  });

  it("trims trailing whitespace but preserves a comment body", () => {
    const result = normalize("#  note  ");
    assert.equal(result.content, "#  note");
    assert.deepEqual(result.changes, ["whitespace"]);
  });

  it("collapses runs of spaces and tabs between words", () => {
    assert.equal(normalize("a  b").content, "a b");
    assert.equal(normalize("a\t\tb").content, "a b");
  });

  it("does not touch whitespace inside chord brackets", () => {
    const result = normalize("[C  E]x");
    assert.equal(result.content, "[C  E]x");
    assert.deepEqual(result.changes, []);
  });
});

describe("normalizeLine: invisible characters", () => {
  it("strips zero-width, BOM, soft hyphen, and paragraph separators", () => {
    const result = normalize("\u200B[C]\uFEFFHi\u00AD there\u2028next");
    assert.equal(result.content, "[C]Hi therenext");
    assert.deepEqual(result.changes, ["unicode"]);
  });

  it("strips zero-width joiner and non-joiner", () => {
    assert.equal(normalize("A\u200CB\u200DC").content, "ABC");
  });
});

describe("normalizeLine: directives", () => {
  it("expands a known alias and labels the change directive_name", () => {
    assert.deepEqual(normalize("{t: Song}"), {
      content: "{title: Song}",
      changes: ["directive_name"],
      warnings: [],
    });
  });

  it("keeps aliases when expansion is disabled", () => {
    assert.deepEqual(normalize("{t: Song}", { expandDirectiveAliases: false }), {
      content: "{t: Song}",
      changes: [],
      warnings: [],
    });
  });

  it("normalizes spacing, casing, and values inside directives", () => {
    assert.equal(normalize("{ weIrD :  value  }").content, "{weird: value}");
    assert.equal(normalize("{key: g}").content, "{key: G}");
    assert.equal(normalize("{tempo:  120 }").content, "{tempo: 120}");
    assert.equal(normalize("{time:  4/4 }").content, "{time: 4/4}");
  });

  it("drops the colon when a directive has no value", () => {
    assert.equal(normalize("{title: }").content, "{title}");
    assert.equal(normalize("{t}").content, "{title}");
  });

  it("warns about a known directive missing its colon", () => {
    const result = normalize("{title Song}");
    assert.equal(result.content, "{title song}");
    assert.deepEqual(result.changes, ["directive_spacing"]);
    assert.deepEqual(result.warnings, ["malformed_directive"]);
  });

  it("leaves unknown directives and multi-word unknown names alone", () => {
    assert.equal(normalize("{weird: 2}").content, "{weird: 2}");
    assert.equal(normalize("{original key: f#}").content, "{original key: f#}");
  });
});

describe("normalizeLine: chord brackets", () => {
  it("removes spaces between a bracket and its lyric", () => {
    assert.equal(normalize("[G] Amazing [C] grace").content, "[G]Amazing [C]grace");
  });

  it("keeps chord-only lines spaced", () => {
    assert.equal(normalize("[C] [G] [Am]").content, "[C] [G] [Am]");
    assert.equal(normalize("| [C] | [G] |").content, "| [C] | [G] |");
    assert.equal(normalize("[C] . . [G]").content, "[C] . . [G]");
  });

  it("collapses whitespace between adjacent chord brackets", () => {
    assert.equal(normalize("[C]  [G]").content, "[C] [G]");
  });

  it("does not change already-adjacent chords", () => {
    assert.deepEqual(normalize("[C][G]Amazing"), {
      content: "[C][G]Amazing",
      changes: [],
      warnings: [],
    });
  });

  it("normalizes chord roots, unicode accidentals, and notation aliases", () => {
    assert.equal(normalize("[am]Hi").content, "[Am]Hi");
    assert.equal(normalize("[B♭]x").content, "[Bb]x");
    assert.equal(normalize("[CΔ7]x").content, "[Cmaj7]x");
  });

  it("respects the notation alias option", () => {
    assert.equal(
      normalize("[CΔ7]x", { normalizeNotationAliases: false }).content,
      "[CΔ7]x",
    );
  });

  it("normalizes annotation brackets but leaves bracketed words alone", () => {
    assert.equal(normalize("[ *Bass fill ]").content, "[*Bass fill]");
    assert.equal(normalize("[*Bass fill]").content, "[*Bass fill]");
    assert.equal(normalize("[hello]x").content, "[hello]x");
    assert.equal(normalize("[Verse]").content, "[Verse]");
  });

  it("honors the chord/lyric spacing option", () => {
    assert.equal(
      normalize("[C] Hi", { normalizeChordLyricSpacing: false }).content,
      "[C] Hi",
    );
  });
});

describe("formatChordPro: document level", () => {
  it("leaves an empty document untouched", () => {
    const result = formatChordPro("");
    assert.equal(result.content, "");
    assert.equal(result.changed, false);
  });

  it("trims leading and trailing blank lines", () => {
    const result = formatChordPro("\n\na\n\n");
    assert.equal(result.content, "a");
    assert.equal(result.changed, true);
    assert.deepEqual(
      result.changes.map((change) => change.type),
      ["empty_lines", "empty_lines"],
    );
  });

  it("collapses excessive blank lines to one by default", () => {
    assert.equal(formatChordPro("a\n\n\nb").content, "a\n\nb");
  });

  it("honors maxBlankLines", () => {
    assert.equal(formatChordPro("a\n\n\nb", { maxBlankLines: 0 }).content, "a\nb");
    assert.equal(formatChordPro("a\n\n\nb", { maxBlankLines: 3 }).content, "a\n\n\nb");
  });

  it("normalizes CRLF and bare CR line endings", () => {
    const crlf = formatChordPro("[C]Hi\r\n[G]Bye");
    assert.equal(crlf.content, "[C]Hi\n[G]Bye");
    assert.deepEqual(crlf.changes.map((change) => change.type), ["line_ending"]);

    const cr = formatChordPro("[C]Hi\r[G]Bye");
    assert.equal(cr.content, "[C]Hi\n[G]Bye");
  });

  it("drops one trailing newline", () => {
    assert.equal(formatChordPro("a\nb\n").content, "a\nb");
  });

  it("leaves already-formatted content unchanged", () => {
    const source = "[C]Hello\n\n{title: Song}";
    const result = formatChordPro(source);
    assert.equal(result.content, source);
    assert.equal(result.changed, false);
    assert.deepEqual(result.changes, []);
  });

  it("is idempotent after the first pass", () => {
    const once = formatChordPro("[c]  hello  \n\n\n{title Song}").content;
    assert.equal(formatChordPro(once).content, once);
  });

  it("handles very long lines without dropping content", () => {
    const lyric = "a".repeat(5000);
    const result = formatChordPro(`[C]${lyric}`);
    assert.equal(result.content, `[C]${lyric}`);
    assert.equal(result.changed, false);
  });

  it("keeps duplicate chord tokens", () => {
    assert.equal(formatChordPro("[C][C] [C]").content, "[C][C] [C]");
  });

  it("combines several independent normalizations in one pass", () => {
    const result = formatChordPro("{t: Song}\n\n[C]  Hi\r\n[am]bye   ");
    assert.equal(result.content, "{title: Song}\n\n[C]Hi\n[Am]bye");
    assert.equal(result.changed, true);
  });
});
