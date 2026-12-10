// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  getNoteValue,
  getSuggestedCapo,
  transposeChord,
  transposeNote,
} from "../src/parser/transpose";
import { transposeChordProSource } from "../src/parser/transposeSource";

describe("getNoteValue edge cases", () => {
  it("resolves uppercase, lowercase, and solfege spellings", () => {
    assert.equal(getNoteValue("c"), 0);
    assert.equal(getNoteValue("Db"), 1);
    assert.equal(getNoteValue("dó"), 0);
    assert.equal(getNoteValue("RÉ"), 2);
    assert.equal(getNoteValue("SOL"), 7);
    assert.equal(getNoteValue("FA"), 5);
    assert.equal(getNoteValue("sol menor"), 7);
  });

  it("matches a note prefix before a quality suffix", () => {
    assert.equal(getNoteValue("C#m7"), 1);
  });

  it("rejects unknown and incomplete input", () => {
    assert.equal(getNoteValue(""), undefined);
    assert.equal(getNoteValue("H"), undefined);
    assert.equal(getNoteValue("  C"), undefined);
  });

  it("reads enharmonic spellings that are not part of the 12-name table", () => {
    assert.equal(getNoteValue("B#"), 0);
    assert.equal(getNoteValue("E#"), 5);
    assert.equal(getNoteValue("Cb"), 11);
    assert.equal(getNoteValue("Fb"), 4);
    assert.equal(getNoteValue("cb"), 11);
  });
});

describe("transposeNote edge cases", () => {
  it("wraps across octaves for large positive and negative shifts", () => {
    assert.equal(transposeNote("C", 12), "C");
    assert.equal(transposeNote("C", 13), "C#");
    assert.equal(transposeNote("C", 100), "E");
    assert.equal(transposeNote("C", -12), "C");
    assert.equal(transposeNote("C", -1), "B");
    assert.equal(transposeNote("B", 1), "C");
  });

  it("returns unknown notes unchanged", () => {
    assert.equal(transposeNote("H", 2), "H");
    assert.equal(transposeNote("", 2), "");
  });

  it("preserves lowercase input and can prefer flats", () => {
    assert.equal(transposeNote("a", 2), "b");
    assert.equal(transposeNote("C", 1, true), "Db");
    assert.equal(transposeNote("db", 2, true), "eb");
    assert.equal(transposeNote("C#", -1, true), "C");
  });
});

describe("transposeChord edge cases", () => {
  it("returns empty, unknown, and zero-shift chords unchanged", () => {
    assert.equal(transposeChord("", 2), "");
    assert.equal(transposeChord("H7", 4), "H7");
    assert.equal(transposeChord("N.C.", 4), "N.C.");
    assert.equal(transposeChord("C", 0), "C");
  });

  it("transposes both slash components with chord-tone basses", () => {
    assert.equal(transposeChord("C/E", 2), "D/F#");
    assert.equal(transposeChord("C/G", -7), "F/C");
    assert.equal(transposeChord("F#m7/A", 1), "Gm7/Bb");
    assert.equal(transposeChord("Am/G", 3), "Cm/Bb");
  });

  it("transposes legacy enharmonic roots instead of leaving them alone", () => {
    assert.equal(transposeChord("B#", 2), "D");
    assert.equal(transposeChord("E#m", 1), "F#m");
    assert.equal(transposeChord("Cb", 2), "Db");
  });

  it("only transposes uppercase roots", () => {
    assert.equal(transposeChord("c/e", 2), "c/e");
  });

  it("keeps flat spelling when the source uses flats", () => {
    assert.equal(transposeChord("Bb", -2), "Ab");
    assert.equal(transposeChord("Bm", 1), "Cm");
  });
});

describe("getSuggestedCapo edge cases", () => {
  it("prefers the first playable open shape", () => {
    assert.deepEqual(getSuggestedCapo("C", 0), { capo: 5, chordShape: "G" });
    assert.deepEqual(getSuggestedCapo("C", 2), { capo: 2, chordShape: "C" });
    assert.deepEqual(getSuggestedCapo("C", 7), { capo: 7, chordShape: "C" });
    assert.deepEqual(getSuggestedCapo("C", 8), { capo: 1, chordShape: "G" });
  });

  it("falls back to C for unknown and missing keys", () => {
    assert.deepEqual(getSuggestedCapo(undefined, 0), { capo: 5, chordShape: "G" });
    assert.deepEqual(getSuggestedCapo("H", 0), { capo: 5, chordShape: "G" });
  });

  it("accepts solfege keys and normalizes extreme shifts", () => {
    assert.deepEqual(getSuggestedCapo("Sol", 0), { capo: 7, chordShape: "C" });
    assert.deepEqual(getSuggestedCapo("C", -5), { capo: 7, chordShape: "C" });
    assert.deepEqual(getSuggestedCapo("C", 30), { capo: 6, chordShape: "C" });
  });
});

describe("transposeChordProSource: semitone mode", () => {
  it("returns the source untouched for an empty string", () => {
    assert.deepEqual(transposeChordProSource("", 2), {
      content: "",
      semitones: 2,
      fromKey: null,
      toKey: null,
    });
  });

  it("transposes chords even without a key directive", () => {
    const result = transposeChordProSource("[C]Hi", 2);
    assert.equal(result.content, "[D]Hi");
    assert.equal(result.fromKey, null);
    assert.equal(result.toKey, null);
  });

  it("rewrites key directives and reports the applied interval", () => {
    const result = transposeChordProSource("{key: C}\n[C]Hi", 13);
    assert.equal(result.content, "{key: Db}\n[Db]Hi");
    assert.equal(result.semitones, 1);
    assert.equal(result.fromKey, "C");
    assert.equal(result.toKey, "Db");
  });

  it("normalizes intervals into -11..11", () => {
    assert.equal(transposeChordProSource("{key: C}\n[C]x", 7).semitones, -5);
    assert.equal(transposeChordProSource("{key: C}\n[C]x", -13).semitones, -1);
    assert.equal(transposeChordProSource("{key: C}\n[Am]x", 12).semitones, 0);
  });

  it("supports original_key, key aliases, and multi-word key names", () => {
    assert.equal(
      transposeChordProSource("{original_key: D}\n[D]Hi", 2).content,
      "{original_key: E}\n[E]Hi",
    );
    assert.equal(transposeChordProSource("{k: G}\n[G]Hi", 2).content, "{k: A}\n[A]Hi");
    assert.equal(
      transposeChordProSource("{original key: E}\n[E]x", 2).content,
      "{original key: F#}\n[F#]x",
    );
  });

  it("does not transpose unrelated directives or unknown chords", () => {
    assert.equal(transposeChordProSource("{title: C}\n[C]Hi", 2).content, "{title: C}\n[D]Hi");
    assert.equal(
      transposeChordProSource("{key: C}\n[Verse] [N.C.]", 2).content,
      "{key: D}\n[Verse] [N.C.]",
    );
  });

  it("preserves lowercase key casing and leaves lowercase chords alone", () => {
    const result = transposeChordProSource("{key: g}\n[g]Hi", 2);
    assert.equal(result.content, "{key: a}\n[g]Hi");
  });
});

describe("transposeChordProSource: target key mode", () => {
  it("computes the interval between declared and target keys", () => {
    const result = transposeChordProSource("{key: C}\n[D]Hi", { toKey: "B" });
    assert.equal(result.content, "{key: B}\n[C#]Hi");
    assert.equal(result.semitones, -1);
    assert.equal(result.fromKey, "C");
    assert.equal(result.toKey, "B");
  });

  it("keeps the requested spelling even for enharmonic keys", () => {
    assert.equal(
      transposeChordProSource("{key: F#}\n[C#]x", { toKey: "Gb" }).content,
      "{key: Gb}\n[C#]x",
    );
    assert.equal(
      transposeChordProSource("{key: Gb}\n[Gb]x", { toKey: "F#" }).content,
      "{key: F#}\n[Gb]x",
    );
  });

  it("does nothing when the requested key equals the current key", () => {
    const result = transposeChordProSource("{key: C}\n[C]Hi", { toKey: "C" });
    assert.equal(result.content, "{key: C}\n[C]Hi");
    assert.equal(result.semitones, 0);
  });

  it("does not transpose when the target key is empty", () => {
    const result = transposeChordProSource("{key: C}\n[C]Hi", { toKey: "" });
    assert.equal(result.content, "{key: C}\n[C]Hi");
    assert.equal(result.semitones, 0);
    assert.equal(result.toKey, "C");
  });

  it("does not transpose when there is no declared key", () => {
    const result = transposeChordProSource("[C]Hi", { toKey: "D" });
    assert.equal(result.content, "[C]Hi");
    assert.equal(result.semitones, 0);
    assert.equal(result.fromKey, null);
    assert.equal(result.toKey, "D");
  });

  it("supports minor target keys", () => {
    assert.equal(
      transposeChordProSource("{key: Am}\n[Am]Hi", { toKey: "Bm" }).content,
      "{key: Bm}\n[Bm]Hi",
    );
  });

  it("forces the first key directive to the exact target spelling", () => {
    assert.equal(
      transposeChordProSource("{key: C}\n{key: G}\n[C]Hi", { toKey: "D" }).content,
      "{key: D}\n{key: A}\n[D]Hi",
    );
  });

  it("accepts an options object with semitones", () => {
    const result = transposeChordProSource("{key: C}\n[C]x", { semitones: 3 });
    assert.equal(result.content, "{key: Eb}\n[Eb]x");
    assert.equal(result.semitones, 3);
  });
});
