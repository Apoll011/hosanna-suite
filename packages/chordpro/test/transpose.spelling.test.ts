// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { parseChordPro } from "../src/parser/parser";
import type { SongAST } from "../src/parser/parser";
import {
  getNoteValue,
  normalizeChordSpelling,
  transposeChord,
  transposeKey,
} from "../src/parser/transpose";
import { transposeChordProSource } from "../src/parser/transposeSource";
import { ChordProRenderer } from "../src/renderer/index";

function chordsOf(song: SongAST): string[] {
  return song.sections.flatMap((section) =>
    section.lines.flatMap((line) =>
      (line.segments ?? [])
        .map((segment) => segment.chord)
        .filter((chord): chord is string => !!chord),
    ),
  );
}

function transposedChords(source: string, semitones: number): string[] {
  return chordsOf(parseChordPro(source).transpose(semitones));
}

const UNCOMMON = /^(?:B#|Cb|Fb)/;

describe("enharmonic spellings — recognition", () => {
  it("reads spellings outside the 12-name tables", () => {
    assert.equal(getNoteValue("B#"), 0);
    assert.equal(getNoteValue("E#"), 5);
    assert.equal(getNoteValue("Cb"), 11);
    assert.equal(getNoteValue("Fb"), 4);
    assert.equal(getNoteValue("B##"), 1);
    assert.equal(getNoteValue("Fbb"), 3);
  });

  it("does not confuse accidentals with quality text", () => {
    assert.equal(getNoteValue("C7b9"), 0);
    assert.equal(getNoteValue("Cm7b5"), 0);
    assert.equal(getNoteValue("Bbmaj7"), 10);
  });
});

describe("enharmonic spellings — transposition", () => {
  it("transposes legacy enharmonic roots instead of leaving them untouched", () => {
    assert.equal(transposeChord("B#", 2), "D");
    assert.equal(transposeChord("E#m", 1), "F#m");
    assert.equal(transposeChord("Cb", 2), "Db");
    assert.equal(transposeChord("Fb", -1), "Eb");
    assert.equal(transposeChord("B##", -1), "C");
  });

  it("avoids B#, Cb, Fb and double accidentals for every derived key", () => {
    const keys = ["C", "G", "D", "A", "E", "F", "Bb", "Eb", "Ab", "Am", "Em", "Bm", "Dm", "Gm"];
    const chords = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B", "C#", "G#"];
    for (const key of keys) {
      for (const chord of chords) {
        for (const semitones of [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]) {
          const target = transposeKey(key, semitones);
          const result = transposeChord(chord, semitones, { fromKey: key, key: target });
          const root = result.match(/^[A-G][#b]*/)?.[0] ?? "";
          const impractical = UNCOMMON.test(root) || root.includes("##") || root.includes("bb");
          assert.equal(
            impractical,
            false,
            `${chord} by ${semitones} into ${target} produced ${result}`,
          );
        }
      }
    }
  });

  it("keeps a key's own leading-tone spelling instead of forcing a natural", () => {
    assert.equal(transposeChord("B", 6, { fromKey: "C", key: "F#" }), "E#");
    assert.equal(transposeChord("B#", 1, { fromKey: "C#", key: "D" }), "C#");
  });

  it("transposes quality, extensions, and accidentals without changing them", () => {
    assert.equal(transposeChord("Cmaj7/E", 2, { fromKey: "C", key: "D" }), "Dmaj7/F#");
    assert.equal(transposeChord("C7b9/E", 3, { fromKey: "C", key: "Eb" }), "Eb7b9/G");
    assert.equal(transposeChord("Bbm7b5", -1, { fromKey: "Bb", key: "A" }), "Am7b5");
    assert.equal(transposeChord("F#7sus4", 1, { fromKey: "F#", key: "G" }), "G7sus4");
    assert.equal(transposeChord("D9/F#", 1, { fromKey: "D", key: "Eb" }), "Eb9/G");
  });

  it("preserves sounding pitch for roots and basses in both directions", () => {
    const chords = [
      "C",
      "C#m",
      "Dbmaj7",
      "Ebm",
      "E",
      "F#dim",
      "Gb",
      "G",
      "G#m7",
      "A",
      "Bbm",
      "B",
      "C/E",
      "Am/G",
      "F#m7/A",
      "Bb/D",
    ];
    for (const chord of chords) {
      for (const semitones of [-7, -5, -3, -1, 1, 2, 3, 5, 7]) {
        const result = transposeChord(chord, semitones);
        const [root, bass] = result.split("/");
        const [sourceRoot, sourceBass] = chord.split("/");
        assert.equal(
          getNoteValue(root),
          (getNoteValue(sourceRoot)! + semitones + 120) % 12,
          `${chord} by ${semitones}`,
        );
        if (bass) {
          assert.equal(
            getNoteValue(bass),
            (getNoteValue(sourceBass)! + semitones + 120) % 12,
            `${chord} by ${semitones}`,
          );
        }
      }
    }
  });

  it("round-trips spelling for common intervals", () => {
    const cases: Array<[string, number]> = [
      ["C", 1],
      ["C", 2],
      ["G", -1],
      ["Bb", 2],
      ["F#m7", 3],
      ["C/E", 2],
      ["Am/G", 3],
    ];
    for (const [chord, semitones] of cases) {
      assert.equal(transposeChord(transposeChord(chord, semitones), -semitones), chord);
    }
  });
});

describe("enharmonic spellings — representative keys", () => {
  it("transposes a C major progression up and down", () => {
    const source = "{key: C}\n[C] [F] [G] [Am] [Dm] [E]";
    assert.deepEqual(transposedChords(source, 1), ["Db", "Gb", "Ab", "Bbm", "Ebm", "F"]);
    assert.deepEqual(transposedChords(source, -1), ["B", "E", "F#", "G#m", "C#m", "D#"]);
  });

  it("uses flat spellings when the target key is flat", () => {
    assert.deepEqual(transposedChords("{key: Bb}\n[Bb] [Eb] [F] [Gm] [Bb/D]", -2), [
      "Ab",
      "Db",
      "Eb",
      "Fm",
      "Ab/C",
    ]);
    assert.deepEqual(transposedChords("{key: G}\n[G] [C] [D] [Em] [C/G] [D/F#] [Bm]", 3), [
      "Bb",
      "Eb",
      "F",
      "Gm",
      "Eb/Bb",
      "F/A",
      "Dm",
    ]);
  });

  it("uses sharp spellings when the target key is sharp", () => {
    assert.deepEqual(transposedChords("{key: E}\n[E] [A] [B] [C#m] [F#m] [B/D#]", 1), [
      "F",
      "Bb",
      "C",
      "Dm",
      "Gm",
      "C/E",
    ]);
    assert.deepEqual(transposedChords("{key: Eb}\n[Eb] [Ab] [Bb] [Cm] [Ab/C]", 1), [
      "E",
      "A",
      "B",
      "C#m",
      "A/C#",
    ]);
  });

  it("preserves borrowed flat chords in sharp keys", () => {
    assert.deepEqual(transposedChords("{key: G}\n[Eb] [Bb] [Ab] [F]", 2), ["F", "C", "Bb", "G"]);
    assert.deepEqual(transposedChords("{key: G}\n[Eb] [Bb] [Ab] [F]", 7), ["Bb", "F", "Eb", "C"]);
  });

  it("transposes minor keys", () => {
    assert.deepEqual(transposedChords("{key: Am}\n[Am] [F] [C] [G] [E] [E/G#]", 3), [
      "Cm",
      "Ab",
      "Eb",
      "Bb",
      "G",
      "G/B",
    ]);
    assert.deepEqual(transposedChords("{key: Bm}\n[Bm] [G] [D] [A] [F#] [F#/A#]", -2), [
      "Am",
      "F",
      "C",
      "G",
      "E",
      "E/G#",
    ]);
  });

  it("picks practical key names for the transposed song", () => {
    for (const [source, semitones, key] of [
      ["{key: C}\n[C]", 1, "Db"],
      ["{key: C}\n[C]", 3, "Eb"],
      ["{key: D}\n[D]", 1, "Eb"],
      ["{key: F}\n[F]", 1, "F#"],
      ["{key: Am}\n[Am]", 1, "Bbm"],
      ["{key: Em}\n[Em]", 1, "Fm"],
      ["{key: Bm}\n[Bm]", -1, "Bbm"],
      ["{key: F#m}\n[F#m]", 1, "Gm"],
    ] as const) {
      assert.equal(parseChordPro(source).transpose(semitones).metadata.key, key);
    }
  });

  it("transposes key names without impractical signatures", () => {
    assert.equal(transposeKey("C", 1), "Db");
    assert.equal(transposeKey("C", 3), "Eb");
    assert.equal(transposeKey("C", 6), "F#");
    assert.equal(transposeKey("G", -1), "F#");
    assert.equal(transposeKey("F", 1), "F#");
    assert.equal(transposeKey("Bb", 1), "B");
    assert.equal(transposeKey("Eb", -1), "D");
    assert.equal(transposeKey("F#", 2), "Ab");
    assert.equal(transposeKey("Am", 1), "Bbm");
    assert.equal(transposeKey("Em", 1), "Fm");
    assert.equal(transposeKey("Gm", -1), "F#m");
    assert.equal(transposeKey("F#m", 1), "Gm");
  });

  it("preserves key casing and mode text", () => {
    assert.equal(transposeKey("g", 2), "a");
    assert.equal(transposeKey("A minor", 2), "B minor");
    assert.equal(transposeKey("H", 2), "H");
  });
});

describe("enharmonic spellings — slash chords", () => {
  it("keeps slash basses spelled against the chord root", () => {
    assert.equal(normalizeChordSpelling("E/Ab", "C"), "E/G#");
    assert.equal(normalizeChordSpelling("Gm7/A#", "C"), "Gm7/Bb");
    assert.equal(normalizeChordSpelling("D/F#", "D"), "D/F#");
    assert.equal(normalizeChordSpelling("C/D", "C"), "C/D");
  });

  it("transposes inversions in both directions", () => {
    assert.equal(transposeChord("C/E", 2, { fromKey: "C", key: "D" }), "D/F#");
    assert.equal(transposeChord("D/F#", -2, { fromKey: "D", key: "C" }), "C/E");
    assert.equal(transposeChord("G/B", -2, { fromKey: "G", key: "F" }), "F/A");
    assert.equal(transposeChord("Am/G", 3, { fromKey: "C", key: "Eb" }), "Cm/Bb");
    assert.equal(transposeChord("F#m7/A", 1, { fromKey: "A", key: "Bb" }), "Gm7/Bb");
    assert.equal(transposeChord("Emaj7/G#", 2, { fromKey: "E", key: "F#" }), "F#maj7/A#");
  });

  it("leaves non-chord-tone pedal basses on the key's spelling", () => {
    assert.equal(transposeChord("C/D", 2, { fromKey: "C", key: "D" }), "D/E");
    assert.equal(transposeChord("Bb/C", 2, { fromKey: "Bb", key: "C" }), "C/D");
  });

  it("keeps slash qualities containing a slash intact", () => {
    assert.equal(transposeChord("C6/9", 2, { fromKey: "C", key: "D" }), "D6/9");
    assert.equal(transposeChord("D6/9", -2, { fromKey: "D", key: "C" }), "C6/9");
  });
});

describe("enharmonic spellings — source transposition", () => {
  it("preserves lyrics and directives while normalizing chords", () => {
    const source = "{title: Test}\n{key: Bb}\nHello [Bb]world, [Gm]sing [Eb]now";
    const result = transposeChordProSource(source, 2);
    assert.equal(result.content, "{title: Test}\n{key: C}\nHello [C]world, [Am]sing [F]now");
    assert.equal(result.fromKey, "Bb");
    assert.equal(result.toKey, "C");
  });

  it("accepts an explicit source key for text without a key directive", () => {
    const result = transposeChordProSource("[C] [F] [G]", { toKey: "D#", fromKey: "C" });
    assert.equal(result.content, "[D#] [G#] [A#]");
    assert.equal(result.semitones, 3);
    assert.equal(result.toKey, "D#");
  });

  it("agrees with toKey transposition in both directions", () => {
    const source = "{key: C}\n[C] [G] [Am] [F]";
    const up = transposeChordProSource(source, { toKey: "Eb" });
    assert.equal(up.content, "{key: Eb}\n[Eb] [Bb] [Cm] [Ab]");
    assert.equal(up.semitones, 3);

    const back = transposeChordProSource(up.content, { toKey: "C" });
    assert.equal(back.content, source);
    assert.equal(back.semitones, -3);
  });

  it("handles sharp targets from flat sources and vice versa", () => {
    assert.equal(
      transposeChordProSource("{key: Eb}\n[Eb] [Ab] [Cm]", { toKey: "E" }).content,
      "{key: E}\n[E] [A] [C#m]",
    );
    assert.equal(
      transposeChordProSource("{key: A}\n[A] [F#m] [D]", { toKey: "Bb" }).content,
      "{key: Bb}\n[Bb] [Gm] [Eb]",
    );
  });
});

describe("enharmonic spellings — renderer", () => {
  function render(source: string): string {
    return renderToStaticMarkup(
      React.createElement(ChordProRenderer, { song: parseChordPro(source) }),
    );
  }

  it("displays conventional spellings for legacy input", () => {
    const html = render("{title: T}\n[B#]one [E#]two [E/Ab]three [Gm7/A#]four");
    assert.ok(html.includes(">C<"), "B# should display as C");
    assert.ok(html.includes(">F<"), "E# should display as F");
    assert.ok(html.includes(">E/G#<"), "E/Ab should display against the E root");
    assert.ok(html.includes(">Gm7/Bb<"), "Gm7/A# should use the chord's own third");
    assert.ok(!html.includes(">B#<"));
    assert.ok(!html.includes(">E#<"));
  });

  it("never rewrites the parsed song when displaying", () => {
    const song = parseChordPro("{title: T}\n[B#]one [E/Ab]two");
    renderToStaticMarkup(React.createElement(ChordProRenderer, { song }));
    assert.deepEqual(chordsOf(song), ["B#", "E/Ab"]);
  });

  it("keeps a user's practical spelling", () => {
    const html = render("{title: T}\n{key: C}\n[Ab]one [A#]two");
    assert.ok(html.includes(">Ab<"));
    assert.ok(html.includes(">A#<"));
  });
});
