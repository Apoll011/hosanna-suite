// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildChordProText,
  parseChordPro,
  parseChordProDocument,
  parseLineSegments,
  selectVersion,
  slugifyVariantName,
} from "../src/parser/parser";
import { analyzeSong } from "../src/parser/analysis";

describe("parseLineSegments edge cases", () => {
  it("returns a single text segment for lines without chords", () => {
    assert.deepEqual(parseLineSegments(""), [{ chord: "", text: "" }]);
    assert.deepEqual(parseLineSegments("no chords"), [{ chord: "", text: "no chords" }]);
  });

  it("handles chord-only and adjacent chord tokens", () => {
    assert.deepEqual(parseLineSegments("[C]"), [{ chord: "C", text: "" }]);
    assert.deepEqual(parseLineSegments("[C][G]"), [
      { chord: "C", text: "" },
      { chord: "G", text: "" },
    ]);
  });

  it("interleaves leading text, lyrics, and trailing text", () => {
    assert.deepEqual(parseLineSegments("x[C]y[G]z"), [
      { chord: "", text: "x" },
      { chord: "C", text: "y" },
      { chord: "G", text: "z" },
    ]);
  });

  it("treats unclosed and empty brackets as text", () => {
    assert.deepEqual(parseLineSegments("[C"), [{ chord: "", text: "[C" }]);
    assert.deepEqual(parseLineSegments("[]"), [{ chord: "", text: "[]" }]);
  });

  it("keeps the first closing bracket of a nested form", () => {
    assert.deepEqual(parseLineSegments("[[C]]"), [{ chord: "[C", text: "]" }]);
  });

  it("preserves spaces inside brackets and as segment text", () => {
    assert.deepEqual(parseLineSegments("[ C ]x"), [{ chord: " C ", text: "x" }]);
    assert.deepEqual(parseLineSegments("[C] [G]"), [
      { chord: "C", text: " " },
      { chord: "G", text: "" },
    ]);
  });

  it("keeps newlines inside a single line string", () => {
    assert.deepEqual(parseLineSegments("[C]\n[G]"), [
      { chord: "C", text: "\n" },
      { chord: "G", text: "" },
    ]);
  });
});

describe("slugifyVariantName", () => {
  it("lowercases, strips accents, and joins words with hyphens", () => {
    assert.equal(slugifyVariantName("  Ao   Vivo  "), "ao-vivo");
    assert.equal(slugifyVariantName("Coração"), "coracao");
    assert.equal(slugifyVariantName("Ao  Vivo!! 2024"), "ao-vivo-2024");
  });

  it("collapses punctuation and strips edge hyphens", () => {
    assert.equal(slugifyVariantName("--A--B--"), "a-b");
    assert.equal(slugifyVariantName("A_B"), "a-b");
    assert.equal(slugifyVariantName("A😀B"), "a-b");
  });

  it("returns an empty slug when nothing survives", () => {
    assert.equal(slugifyVariantName(""), "");
    assert.equal(slugifyVariantName("  "), "");
    assert.equal(slugifyVariantName("???"), "");
    assert.equal(slugifyVariantName("日本"), "");
  });

  it("keeps digits and already-lowercase names", () => {
    assert.equal(slugifyVariantName("123"), "123");
    assert.equal(slugifyVariantName("default"), "default");
  });
});

describe("parseChordProDocument edge cases", () => {
  it("supplies a fallback title for an empty document", () => {
    const document = parseChordProDocument("");
    assert.equal(document.default.metadata.title, "Sem Título");
    assert.deepEqual(document.default.body, []);
    assert.deepEqual(document.errors, []);
    assert.deepEqual(document.variants, []);
  });

  it("normalizes CRLF input", () => {
    const document = parseChordProDocument("{title: A}\r\n{artist: B}\r\n[C]x");
    assert.equal(document.default.metadata.title, "A");
    assert.equal(document.default.metadata.artist, "B");
    assert.equal(document.default.body[0].lines[0].type, "lyrics");
  });

  it("lets the last duplicate metadata value win", () => {
    const song = parseChordPro("{title: A}\n{title: B}");
    assert.equal(song.metadata.title, "B");
  });

  it("maps aliases and multi-word directive names to metadata", () => {
    const song = parseChordPro(
      "{time signature: 6/8}\n{original key: D}\n{keyshift: 2}\n{key_shift: -1}",
    );
    assert.equal(song.metadata.time, "6/8");
    assert.equal(song.metadata.originalKey, "D");
    assert.equal(song.metadata.keyShift, "-1");
  });

  it("converts unknown directive names to camelCase metadata", () => {
    const song = parseChordPro("{foo_bar: x}\n{custom-key: 1}");
    assert.equal(song.metadata.fooBar, "x");
    assert.equal(song.metadata.customKey, "1");
  });

  it("accumulates comma-separated and repeated tags", () => {
    const song = parseChordPro("{tags: a, b}\n{tags: c}");
    assert.deepEqual(song.metadata.tags, ["c", "a", "b"]);
  });

  it("parses comment styles and comment variants", () => {
    const song = parseChordPro("{comment: hi|warning}\n{comment: plain}\n{ci: x|style=tip}");
    assert.equal(song.sections[0].type, "comment");
    assert.deepEqual(song.sections[0].lines[0], {
      type: "comment",
      text: "hi",
      style: "warning",
    });
    assert.equal(song.sections[1].lines[0].type, "comment");
    assert.equal(
      song.sections[1].lines[0].type === "comment" ? song.sections[1].lines[0].text : "",
      "plain",
    );
    assert.deepEqual(song.sections[2].lines[0], {
      type: "comment_italic",
      text: "x",
      style: "tip",
    });
  });

  it("turns repeat directives into readable comment boxes", () => {
    const song = parseChordPro("{repeat: }\n{repeat: 3x}");
    assert.deepEqual(song.sections[0].lines[0], {
      type: "comment_box",
      text: "Repetir: 2",
    });
    assert.deepEqual(song.sections[1].lines[0], {
      type: "comment_box",
      text: "Repetir: 3x",
    });
  });

  it("keeps hash lines inside tab blocks as tab text", () => {
    const song = parseChordPro("{start_of_tab}\n# not comment\n\n e|--|\n{end_of_tab}");
    assert.equal(song.sections[0].type, "tab");
    assert.equal(song.sections[0].lines[0].type, "tab");
    assert.equal(
      song.sections[0].lines[0].type === "tab" ? song.sections[0].lines[0].text : "",
      "# not comment",
    );
  });

  it("parses bar-delimited grids with measures", () => {
    const song = parseChordPro("| [C] | [G] |");
    const line = song.sections[0].lines[0];
    assert.equal(line.type, "chord-section");
    assert.equal(line.startBarline, "|");
    assert.deepEqual(
      line.measures?.map((measure) => measure.chords[0].chord),
      ["C", "G"],
    );
  });
});

describe("version selection", () => {
  const document = parseChordProDocument(
    "{title: A}\n{start_of_version: Ao Vivo}\n{key: D}\ntext\n{end_of_version}",
  );

  it("selects the default version by default and by explicit id", () => {
    assert.equal(selectVersion(document).id, "default");
    assert.equal(selectVersion(document, "default").id, "default");
    assert.equal(selectVersion(document, "").id, "default");
  });

  it("selects a variant by its slug id, case-sensitively", () => {
    assert.equal(selectVersion(document, "ao-vivo").id, "ao-vivo");
    assert.equal(selectVersion(document, "Ao Vivo").id, "default");
  });

  it("falls back to the default for an unknown id", () => {
    assert.equal(selectVersion(document, "missing").id, "default");
  });
});

describe("buildChordProText", () => {
  it("serializes primary metadata in a stable order", () => {
    assert.equal(
      buildChordProText({ title: "S", originalKey: "G", keyShift: "2", songNumber: "5" }, "body"),
      "{title: S}\n{original_key: G}\n{key_shift: 2}\n{song_number: 5}\n\nbody",
    );
  });

  it("converts unknown camelCase keys to snake_case and skips empty values", () => {
    assert.equal(
      buildChordProText({ fooBar: "x", empty: "", title: "S" }, "body"),
      "{title: S}\n{foo_bar: x}\n\nbody",
    );
  });

  it("trims the body and handles an empty body", () => {
    assert.equal(buildChordProText({ title: "S" }, "  a \n b  "), "{title: S}\n\na \n b");
    assert.equal(buildChordProText({}, ""), "\n");
  });
});

describe("analyzeSong numeric and empty inputs", () => {
  it("reports an empty song without a detected key", () => {
    const analysis = analyzeSong(parseChordPro(""));
    assert.deepEqual(analysis, {
      key: undefined,
      detectedKey: undefined,
      tempo: undefined,
      chordCount: 0,
      uniqueChords: [],
      sections: 0,
      lyricsLength: 0,
      hasTabs: false,
      hasAnnotations: false,
      hasVariants: false,
    });
  });

  it("parses finite tempos and rejects non-numeric ones", () => {
    assert.equal(analyzeSong(parseChordPro("{tempo: 120}")).tempo, 120);
    assert.equal(analyzeSong(parseChordPro("{tempo: 0}")).tempo, 0);
    assert.equal(analyzeSong(parseChordPro("{tempo: abc}")).tempo, undefined);
  });

  it("keeps an explicit key even when chords suggest another", () => {
    const analysis = analyzeSong(parseChordPro("{key: G}\n[C] [F] [G]"));
    assert.equal(analysis.key, "G");
    assert.equal(analysis.detectedKey, "C");
  });

  it("detects annotations from inline comment lines and sections", () => {
    assert.equal(analyzeSong(parseChordPro("{comment: hi}\n[C]x")).hasAnnotations, true);
    assert.equal(analyzeSong(parseChordPro("[C]x")).hasAnnotations, false);
  });
});
