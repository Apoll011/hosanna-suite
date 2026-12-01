// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseChordPro } from "../src/parser/parser";

function chordsOf(song: ReturnType<typeof parseChordPro>): string[] {
  return song.sections
    .flatMap((section) => section.lines)
    .flatMap((line) => line.segments ?? [])
    .map((segment) => segment.chord)
    .filter(Boolean);
}

describe("simplifyChords", () => {
  const source = "{key: C}\n[Am7]x [Cadd9]y [F#m7b5]z [Gsus4]w [C/E]v";

  it("level 0 leaves every chord unchanged", () => {
    assert.deepEqual(chordsOf(parseChordPro(source).simplifyChords(0)), [
      "Am7",
      "Cadd9",
      "F#m7b5",
      "Gsus4",
      "C/E",
    ]);
  });

  it("level 1 removes added and extended numbers", () => {
    assert.deepEqual(chordsOf(parseChordPro(source).simplifyChords(1)), [
      "Am7",
      "C",
      "F#m7b5",
      "Gsus4",
      "C/E",
    ]);
  });

  it("level 2 also removes major sevenths, suspensions, and sevenths", () => {
    assert.deepEqual(chordsOf(parseChordPro(source).simplifyChords(2)), [
      "Am",
      "C",
      "F#mb5",
      "G",
      "C/E",
    ]);
  });

  it("level 3 also removes minor markers", () => {
    assert.deepEqual(chordsOf(parseChordPro(source).simplifyChords(3)), [
      "A",
      "C",
      "F#b5",
      "G",
      "C/E",
    ]);
  });

  it("keeps slash bass notes intact", () => {
    assert.equal(
      chordsOf(parseChordPro("[Cmaj7/E]x").simplifyChords(3))[0],
      "C/E",
    );
  });
});

describe("withCapo", () => {
  const song = parseChordPro("{capo: 0}\n[C]x [G]y [Am7]z");

  it("shifts chord shapes down by the capo and stores the capo", () => {
    const result = song.withCapo(5);
    assert.deepEqual(chordsOf(result), ["G", "D", "Em7"]);
    assert.equal(result.metadata.capo, "5");
  });

  it("returns to concert pitch when the capo is removed", () => {
    const result = song.withCapo(5).withCapo(0);
    assert.deepEqual(chordsOf(result), ["C", "G", "Am7"]);
    assert.equal(result.metadata.capo, "0");
  });

  it("clamps negative capo values to zero", () => {
    const result = song.withCapo(-3);
    assert.deepEqual(chordsOf(result), ["C", "G", "Am7"]);
    assert.equal(result.metadata.capo, "0");
  });

  it("truncates fractional capo values", () => {
    const result = song.withCapo(2.9);
    assert.deepEqual(chordsOf(result), ["A#", "F", "Gm7"]);
    assert.equal(result.metadata.capo, "2");
  });

  it("shifts chords inside grid measures", () => {
    const result = parseChordPro("{capo: 0}\n| [C] | [G] |").withCapo(2);
    const measureChords = result.sections[0].lines[0].measures?.flatMap((measure) =>
      measure.chords.map((chord) => chord.chord),
    );
    assert.deepEqual(measureChords, ["A#", "F"]);
  });
});

describe("transpose", () => {
  it("transposes chords and the declared key", () => {
    const result = parseChordPro("{key: C}\n[C]x [Am]y").transpose(2);
    assert.equal(result.metadata.key, "D");
    assert.deepEqual(chordsOf(result), ["D", "Bm"]);
  });

  it("transposes chords without a declared key", () => {
    const result = parseChordPro("[C]x").transpose(2);
    assert.equal(result.metadata.key, undefined);
    assert.deepEqual(chordsOf(result), ["D"]);
  });

  it("does not mutate the original song", () => {
    const original = parseChordPro("{key: C}\n[C]x");
    original.transpose(5);
    assert.equal(original.metadata.key, "C");
    assert.deepEqual(chordsOf(original), ["C"]);
  });
});

describe("removeChords", () => {
  it("clears chord-only sections", () => {
    const result = parseChordPro("| [C] | [G] |").removeChords();
    const line = result.sections[0].lines[0];
    assert.equal(line.type, "empty");
    assert.equal(line.segments, undefined);
    assert.equal(line.measures, undefined);
  });

  it("keeps lyric text and drops chord labels", () => {
    const result = parseChordPro("[C]Hello [G]world").removeChords();
    assert.deepEqual(result.sections[0].lines[0].segments, [
      { chord: "", text: "Hello world" },
    ]);
  });

  it("cleans display hyphenation when requested", () => {
    const result = parseChordPro("[C]Let  me   go_ _ _   now").removeChords(true);
    assert.deepEqual(result.sections[0].lines[0].segments, [
      { chord: "", text: "Let me go now" },
    ]);
  });
});

describe("selectVariant and instrument", () => {
  const source =
    "{title: A}\n{key: C}\n[C]x\n{start_of_version: Ao Vivo}\n{key: D}\n[D]y\n{end_of_version}";

  it("promotes the selected variant to the song", () => {
    const result = parseChordPro(source).selectVariant("ao-vivo");
    assert.equal(result.id, "ao-vivo");
    assert.equal(result.name, "Ao Vivo");
    assert.equal(result.metadata.title, "A");
    assert.equal(result.metadata.key, "D");
    assert.deepEqual(chordsOf(result), ["D"]);
    assert.deepEqual(result.variants, []);
  });

  it("returns to the default variant for a missing or empty id", () => {
    const song = parseChordPro(source);
    assert.equal(song.selectVariant().id, "default");
    assert.equal(song.selectVariant("missing").id, "default");
    assert.equal(song.selectVariant(null).id, "default");
  });

  it("sets and clears the instrument id", () => {
    const withInstrument = parseChordPro(source).instrument("guitar");
    assert.equal(withInstrument.metadata.instrument, "guitar");
    assert.equal(withInstrument.instrument(null).metadata.instrument, undefined);
  });

  it("keeps transformations chainable", () => {
    const result = parseChordPro("{key: C}\n[C]x")
      .transpose(2)
      .instrument("piano")
      .withCapo(3);
    assert.equal(result.metadata.key, "D");
    assert.equal(result.metadata.instrument, "piano");
    assert.equal(result.metadata.capo, "3");
  });
});
