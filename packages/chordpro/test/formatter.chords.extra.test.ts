// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  isValidChord,
  normalizeChordContent,
  normalizeChordParens,
  normalizeChordRoot,
  normalizeNotationAlias,
  normalizeSlashChord,
  normalizeUnicodeAccidentals,
} from "../src/formatter/chords";
import {
  buildDirectiveLine,
  detectMalformedDirective,
  DIRECTIVE_ALIAS_MAP,
  KNOWN_DIRECTIVES,
  normalizeDirectiveValue,
  parseDirectiveContent,
} from "../src/formatter/directives";

describe("chord token validation edge cases", () => {
  it("rejects empty, whitespace-only, and non-chord tokens", () => {
    for (const token of ["", "   ", "H", "Cqq", "C##", "[C]", "/C", "C/", "C//E", "N.C."]) {
      assert.equal(isValidChord(token), false, `expected "${token}" to be invalid`);
    }
  });

  it("accepts plain roots, accidentals, extended qualities, and slash chords", () => {
    for (const token of [
      "C",
      " c ",
      "Bb",
      "C#m7/G#",
      "C6/9",
      "Cmaj7#5",
      "C7b9",
      "C5",
      "Cadd9",
      "C(9)",
      "C(no3)",
      "C-7",
      "CΔ7",
      "C°7",
      "Cø7",
    ]) {
      assert.equal(isValidChord(token), true, `expected "${token}" to be valid`);
    }
  });

  it("does not mistake bracketed section words for chords", () => {
    for (const word of [
      "Verse",
      "Bridge",
      "Chorus 2",
      "Intro",
      "Outro",
      "Solo",
      "Guitar",
      "Interlude",
    ]) {
      assert.equal(isValidChord(word), false, `expected "${word}" to be rejected`);
    }
  });

  it("is case insensitive about the root but not about unknown words", () => {
    assert.equal(isValidChord("am"), true);
    assert.equal(isValidChord("AM"), true);
    assert.equal(isValidChord("amazing"), false);
  });
});

describe("unicode accidental normalization", () => {
  it("maps sharp and flat glyphs", () => {
    assert.equal(normalizeUnicodeAccidentals("C♯"), "C#");
    assert.equal(normalizeUnicodeAccidentals("D♭"), "Db");
    assert.equal(normalizeUnicodeAccidentals("E♯♭"), "E#b");
    assert.equal(normalizeUnicodeAccidentals("C#m7/G#"), "C#m7/G#");
    assert.equal(normalizeUnicodeAccidentals("Ebb"), "Ebb");
  });

  it("leaves plain ASCII content untouched", () => {
    assert.equal(normalizeUnicodeAccidentals("C#m7/G#"), "C#m7/G#");
    assert.equal(normalizeUnicodeAccidentals(""), "");
  });
});

describe("notation alias normalization", () => {
  it("rewrites delta, diminished, half-diminished, and dash notation", () => {
    assert.equal(normalizeNotationAlias("Δ7"), "maj7");
    assert.equal(normalizeNotationAlias("Δ"), "maj7");
    assert.equal(normalizeNotationAlias("°7"), "dim7");
    assert.equal(normalizeNotationAlias("°"), "dim");
    assert.equal(normalizeNotationAlias("ø7"), "m7b5");
    assert.equal(normalizeNotationAlias("ø"), "m7b5");
    assert.equal(normalizeNotationAlias("-7"), "m7");
    assert.equal(normalizeNotationAlias("-"), "m");
  });

  it("only rewrites the dash notation it recognizes", () => {
    assert.equal(normalizeNotationAlias("m7-5"), "m7m5");
    assert.equal(normalizeNotationAlias("7sus4"), "7sus4");
    assert.equal(normalizeNotationAlias(""), "");
  });
});

describe("chord root, slash, and parenthesis normalization", () => {
  it("uppercases root and bass notes without touching qualities", () => {
    assert.equal(normalizeChordRoot("am"), "Am");
    assert.equal(normalizeChordRoot("f#m7"), "F#m7");
    assert.equal(normalizeChordRoot("c/e"), "C/E");
    assert.equal(normalizeChordRoot("c#m7/g#"), "C#m7/G#");
    assert.equal(normalizeChordRoot(""), "");
  });

  it("removes whitespace around slashes", () => {
    assert.equal(normalizeSlashChord("G / B"), "G/B");
    assert.equal(normalizeSlashChord("C /E"), "C/E");
    assert.equal(normalizeSlashChord("A/B/C"), "A/B/C");
  });

  it("collapses whitespace inside parenthetical additions", () => {
    assert.equal(normalizeChordParens("C(add 9)"), "C(add9)");
    assert.equal(normalizeChordParens("C (add9)"), "C(add9)");
    assert.equal(normalizeChordParens("Cmaj7 (9)"), "Cmaj7(9)");
    assert.equal(normalizeChordParens("C(9, 11)"), "C(9,11)");
    assert.equal(normalizeChordParens("C()"), "C()");
  });
});

describe("normalizeChordContent", () => {
  it("trims, normalizes spacing, and reports a change", () => {
    assert.deepEqual(normalizeChordContent(" c / e ", { normalizeNotationAliases: true }), {
      result: "C/E",
      changed: true,
    });
  });

  it("respects the notation alias option", () => {
    assert.equal(normalizeChordContent("cΔ7", { normalizeNotationAliases: true }).result, "Cmaj7");
    assert.equal(normalizeChordContent("cΔ7", { normalizeNotationAliases: false }).result, "CΔ7");
  });

  it("leaves already-normalized and non-chord content alone", () => {
    assert.deepEqual(normalizeChordContent("[C]", { normalizeNotationAliases: true }), {
      result: "[C]",
      changed: false,
    });
    assert.deepEqual(normalizeChordContent("", { normalizeNotationAliases: true }), {
      result: "",
      changed: false,
    });
    assert.deepEqual(normalizeChordContent("  ", { normalizeNotationAliases: true }), {
      result: "",
      changed: true,
    });
  });
});

describe("directive parsing edge cases", () => {
  it("returns null for blank interiors", () => {
    assert.equal(parseDirectiveContent(""), null);
    assert.equal(parseDirectiveContent("   "), null);
  });

  it("expands aliases and records whether the name was an alias", () => {
    const parsed = parseDirectiveContent("t: Song");
    assert.ok(parsed);
    assert.equal(parsed.name, "title");
    assert.equal(parsed.rawName, "t");
    assert.equal(parsed.value, "Song");
    assert.equal(parsed.hasColon, true);
    assert.equal(parsed.wasAlias, true);
    assert.equal(parsed.isKnown, true);
  });

  it("lowercases directive names for matching but keeps raw casing", () => {
    const parsed = parseDirectiveContent("TITLE");
    assert.ok(parsed);
    assert.equal(parsed.name, "title");
    assert.equal(parsed.rawName, "TITLE");
    assert.equal(parsed.value, "");
    assert.equal(parsed.hasColon, false);
    assert.equal(parsed.wasAlias, false);
    assert.equal(parsed.isKnown, true);
  });

  it("recognizes extension directives but not arbitrary names", () => {
    assert.equal(parseDirectiveContent("x_custom: 1")?.isKnown, true);
    assert.equal(parseDirectiveContent("weird: 2")?.isKnown, false);
  });

  it("splits on the first colon only", () => {
    const parsed = parseDirectiveContent("comment: a:b:c");
    assert.ok(parsed);
    assert.equal(parsed.name, "comment");
    assert.equal(parsed.value, "a:b:c");
  });

  it("handles a missing name and an empty value", () => {
    assert.equal(parseDirectiveContent(": value")?.name, "");
    assert.equal(parseDirectiveContent("a:")?.value, "");
    assert.equal(parseDirectiveContent("a:")?.hasColon, true);
  });

  it("expands multi-name aliases", () => {
    assert.equal(parseDirectiveContent("time_signature: 6/8")?.name, "time");
    assert.equal(parseDirectiveContent("sov_ver: Live")?.name, "start_of_version");
    assert.equal(parseDirectiveContent("ks: -2")?.name, "keyshift");
    assert.equal(parseDirectiveContent("cb2: x")?.name, "column_break");
  });
});

describe("directive value normalization", () => {
  it("normalizes key roots and accidentals", () => {
    assert.equal(normalizeDirectiveValue("key", "g"), "G");
    assert.equal(normalizeDirectiveValue("key", "bb"), "Bb");
    assert.equal(normalizeDirectiveValue("key", "f#"), "F#");
    assert.equal(normalizeDirectiveValue("key", " a minor "), "A minor");
    assert.equal(normalizeDirectiveValue("original_key", "D"), "D");
  });

  it("trims tempo and time values", () => {
    assert.equal(normalizeDirectiveValue("tempo", " 120 "), "120");
    assert.equal(normalizeDirectiveValue("time", " 4/4 "), "4/4");
  });

  it("leaves non-numeric values and unrelated directives untouched", () => {
    assert.equal(normalizeDirectiveValue("key", "123"), "123");
    assert.equal(normalizeDirectiveValue("key", "H"), "H");
    assert.equal(normalizeDirectiveValue("title", " Song "), " Song ");
  });
});

describe("directive line rebuilding", () => {
  const parse = (value: string) => {
    const parsed = parseDirectiveContent(value);
    assert.ok(parsed);
    return parsed;
  };

  it("expands aliases when requested", () => {
    assert.equal(
      buildDirectiveLine(parse("t: Song"), { expandDirectiveAliases: true }),
      "{title: Song}",
    );
    assert.equal(
      buildDirectiveLine(parse("t: Song"), { expandDirectiveAliases: false }),
      "{t: Song}",
    );
  });

  it("normalizes values while expanding aliases", () => {
    assert.equal(buildDirectiveLine(parse("k: g"), { expandDirectiveAliases: false }), "{k: G}");
  });

  it("drops the colon for empty and colonless directives", () => {
    assert.equal(buildDirectiveLine(parse("title: "), { expandDirectiveAliases: true }), "{title}");
    assert.equal(buildDirectiveLine(parse("title"), { expandDirectiveAliases: true }), "{title}");
  });

  it("preserves colons inside values", () => {
    assert.equal(
      buildDirectiveLine(parse("comment: a:b"), { expandDirectiveAliases: true }),
      "{comment: a:b}",
    );
  });
});

describe("malformed directive detection", () => {
  it("flags an opening brace without a closing brace", () => {
    const warning = detectMalformedDirective("{title: Song", 4);
    assert.equal(warning?.type, "malformed_directive");
    assert.match(warning?.message ?? "", /missing closing brace/);
    assert.equal(warning?.line, 4);
  });

  it("flags known directives that are missing a colon", () => {
    for (const line of [
      "{title Amazing Grace}",
      "{t Amazing}",
      "{Verse 1}",
      "{start_of_verse Label}",
    ]) {
      assert.equal(detectMalformedDirective(line, 1)?.type, "malformed_directive", line);
    }
  });

  it("does not flag unknown words, unknown extensions, or valid directives", () => {
    for (const line of ["{foo bar}", "{x_custom some}", "{title: Song}", "hello {", "{}"]) {
      assert.equal(detectMalformedDirective(line, 1), null, line);
    }
  });
});

describe("directive tables", () => {
  it("only maps aliases to known canonical directives", () => {
    const orphans = Object.entries(DIRECTIVE_ALIAS_MAP).filter(
      ([, canonical]) => !KNOWN_DIRECTIVES.has(canonical),
    );
    assert.deepEqual(orphans, []);
  });

  it("keeps aliases and known names lowercase", () => {
    assert.equal(
      Object.keys(DIRECTIVE_ALIAS_MAP).every((name) => name === name.toLowerCase()),
      true,
    );
    assert.equal(
      [...KNOWN_DIRECTIVES].every((name) => name === name.toLowerCase()),
      true,
    );
  });

  it("does not treat arbitrary x_ names as known directives", () => {
    assert.equal(KNOWN_DIRECTIVES.has("x_foo"), false);
  });
});
