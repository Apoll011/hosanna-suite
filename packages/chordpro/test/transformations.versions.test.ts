// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseChordPro } from "../src/parser/parser";

const multiVersionSong = () =>
  parseChordPro(
    [
      "{title: Song}",
      "{key: G}",
      "{start_of_part: Intro}",
      "| [G] | [D] |",
      "{end_of_part}",
      "{start_of_verse: V1}",
      "[G]main [D]lyrics",
      "{end_of_verse}",
      "{start_of_version: Alt}",
      "{key: D}",
      "{start_of_part: Alt Intro}",
      "| [D] | [A] |",
      "{end_of_part}",
      "{start_of_verse: V1}",
      "[D]alt [A]lyrics",
      "{end_of_verse}",
      "{end_of_version}",
    ].join("\n"),
  );

describe("transformations across versions", () => {
  it("transposes chords and keys in every version", () => {
    const song = multiVersionSong().transpose(2);
    assert.equal(song.metadata.key, "A");
    assert.equal(song.variants?.[0].metadata.key, "E");
    assert.deepEqual(
      song.sections[1].lines[0].segments?.map((segment) => segment.chord),
      ["A", "E"],
    );
    assert.deepEqual(
      song.variants?.[0].body[1].lines[0].segments?.map((segment) => segment.chord),
      ["E", "B"],
    );
  });

  it("transposes chords inside grid measures in every version", () => {
    const song = multiVersionSong().transpose(-2);
    assert.equal(song.sections[0].lines[0].measures?.[0].chords[0].chord, "F");
    assert.equal(song.variants?.[0].body[0].lines[0].measures?.[0].chords[0].chord, "C");
  });

  it("does not mutate the source song when transposing", () => {
    const original = multiVersionSong();
    const transposed = original.transpose(3);
    assert.equal(original.metadata.key, "G");
    assert.equal(original.variants?.[0].metadata.key, "D");
    assert.equal(transposed.metadata.key, "A#");
  });

  it("applies the capo to every version body", () => {
    const song = multiVersionSong().withCapo(2);
    assert.equal(song.metadata.capo, "2");
    assert.equal(song.variants?.[0].metadata.capo, "2");
    assert.equal(song.sections[1].lines[0].segments?.[0].chord, "F");
    assert.equal(song.variants?.[0].body[1].lines[0].segments?.[0].chord, "C");
  });

  it("returns to concert pitch when the capo is cleared", () => {
    const song = multiVersionSong().withCapo(2).withCapo(0);
    assert.equal(song.metadata.capo, "0");
    assert.equal(song.sections[1].lines[0].segments?.[0].chord, "G");
    assert.equal(song.variants?.[0].body[1].lines[0].segments?.[0].chord, "D");
  });

  it("simplifies chords in every version", () => {
    const song = parseChordPro(
      [
        "{start_of_verse}",
        "[Cmaj7]a [Gadd9]b",
        "{end_of_verse}",
        "{start_of_version: Alt}",
        "[Dmaj7]c [Aadd9]d",
        "{end_of_version}",
      ].join("\n"),
    ).simplifyChords(1);
    assert.deepEqual(
      song.sections[0].lines[0].segments?.filter((s) => s.chord).map((s) => s.chord),
      ["Cmaj7", "G"],
    );
    assert.deepEqual(
      song.variants?.[0].body[0].lines[0].segments?.filter((s) => s.chord).map((s) => s.chord),
      ["Dmaj7", "A"],
    );
  });

  it("removes chords from every version and clears grids", () => {
    const song = multiVersionSong().removeChords(true);
    assert.equal(song.sections[0].lines[0].type, "empty");
    assert.equal(song.variants?.[0].body[0].lines[0].type, "empty");
    assert.equal(
      song.sections[1].lines[0].segments?.map((segment) => segment.text).join(""),
      "main lyrics",
    );
    assert.equal(
      song.variants?.[0].body[1].lines[0].segments?.map((segment) => segment.text).join(""),
      "alt lyrics",
    );
  });

  it("selects a variant after transposing", () => {
    const song = multiVersionSong().transpose(2).selectVariant("alt");
    assert.equal(song.id, "alt");
    assert.equal(song.metadata.key, "E");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[0].label, "Alt Intro");
    assert.deepEqual(song.variants, []);
  });

  it("selects the default version with the original sections", () => {
    const song = multiVersionSong().selectVariant("default");
    assert.equal(song.id, "default");
    assert.equal(song.sections[1].label, "V1");
    assert.equal(song.sections[1].lines[0].segments?.[0].chord, "G");
  });

  it("applies the instrument setting to every version", () => {
    const song = multiVersionSong().instrument("ukulele");
    assert.equal(song.metadata.instrument, "ukulele");
    assert.equal(song.variants?.[0].metadata.instrument, "ukulele");
    const cleared = song.instrument(null);
    assert.equal(cleared.metadata.instrument, undefined);
    assert.equal(cleared.variants?.[0].metadata.instrument, undefined);
  });

  it("keeps transformations chainable over several steps", () => {
    const song = multiVersionSong().transpose(2).withCapo(3).simplifyChords(2).instrument("piano");
    assert.equal(song.metadata.key, "A");
    assert.equal(song.metadata.capo, "3");
    assert.equal(song.metadata.instrument, "piano");
    assert.equal(song.variants?.[0].metadata.key, "E");
    assert.equal(song.variants?.[0].metadata.capo, "3");
  });

  it("analyzes all versions together", () => {
    const analysis = multiVersionSong().analyze();
    assert.equal(analysis.hasVariants, true);
    assert.ok(analysis.uniqueChords.includes("A"));
    assert.ok(analysis.uniqueChords.includes("D"));
    assert.ok(analysis.sections > 0);
  });
});
