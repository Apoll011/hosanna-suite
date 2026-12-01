// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  convertToChordProDetailed,
  detectSourceFormat,
  slugifyTitle,
  toChordPro,
} from "../src/parser/txt-to-chordpro";

describe("detectSourceFormat", () => {
  it("returns plain for empty, lyric-only, and already-inline content", () => {
    assert.equal(detectSourceFormat(""), "plain");
    assert.equal(detectSourceFormat("   "), "plain");
    assert.equal(detectSourceFormat("hello\nworld"), "plain");
    assert.equal(detectSourceFormat("{title: X}\n[C]hello"), "plain");
  });

  it("detects Ultimate Guitar style headers and metadata", () => {
    assert.equal(detectSourceFormat("[Verse]\nC G\nhello"), "ultimate-guitar");
    assert.equal(detectSourceFormat("[Intro]\nC G\nhello"), "ultimate-guitar");
    assert.equal(detectSourceFormat("Capo: 2\nC G\nhello"), "ultimate-guitar");
  });

  it("detects CifraClub metadata and syllable hyphenation", () => {
    const source =
      "Tom: G\nCapotraste: 2\n[Refrão]\nG D\nDeus-que-tomou-meu-lugar dans-une-vie";
    assert.equal(detectSourceFormat(source), "cifraclub");
  });

  it("returns plain for chord-over-lyric sheets without site markers", () => {
    assert.equal(detectSourceFormat("C G\nhello"), "plain");
    assert.equal(detectSourceFormat("Verse 1\nC G\nhello"), "plain");
  });
});

describe("convertToChordProDetailed: empty and simple input", () => {
  it("reports empty input without throwing", () => {
    assert.deepEqual(convertToChordProDetailed(""), {
      chordpro: "",
      title: null,
      detectedSource: "plain",
      warnings: ["Empty input."],
    });
    assert.deepEqual(convertToChordProDetailed("   ").warnings, ["Empty input."]);
  });

  it("converts a chord line over a lyric line", () => {
    const result = convertToChordProDetailed("C G\nhello");
    assert.equal(result.chordpro, "[C]he[G]llo\n");
    assert.equal(result.title, null);
    assert.equal(result.detectedSource, "plain");
    assert.ok(result.warnings.includes("No {title: ...} directive was detected in the input."));
  });

  it("keeps CRLF input from leaking carriage returns", () => {
    assert.equal(convertToChordProDetailed("C G\r\nhello\r\n").chordpro, "[C]he[G]llo\n");
  });

  it("keeps trailing repeat markers in the lyric line", () => {
    assert.equal(convertToChordProDetailed("C G\nhello x2").chordpro, "[C]he[G]llo x2\n");
  });

  it("passes already-inline ChordPro through untouched", () => {
    const result = convertToChordProDetailed("{title: X}\n[C]one\n[G]two");
    assert.equal(result.chordpro, "{title: X}\n[C]one\n[G]two\n");
    assert.equal(result.title, "X");
  });

  it("converts standalone chord lines and preserves blank lines", () => {
    const result = convertToChordProDetailed("C G\n\nAm F");
    assert.equal(result.chordpro, "[C] [G]\n\n[Am] [F]\n");
  });

  it("converts a final chord line that has no lyric beneath it", () => {
    assert.equal(convertToChordProDetailed("hello\nC G").chordpro, "hello\n[C] [G]\n");
  });

  it("keeps N.C. tokens uppercased in brackets", () => {
    assert.equal(convertToChordProDetailed("C G\nhello\nN.C.").chordpro, "[C]he[G]llo\n[N.C.]\n");
  });
});

describe("convertToChordProDetailed: metadata and sections", () => {
  it("maps CifraClub metadata and sections", () => {
    const source = `Título: Grande É o Senhor
Intérprete: Banda
Tom: G
Capotraste: 2
[Refrão]
G D
Deus-que-tomou-meu-lugar
[Verso 1]
Em C
Ele-é-fiel`;

    const result = convertToChordProDetailed(source);
    assert.equal(result.detectedSource, "cifraclub");
    assert.equal(result.title, "Grande É o Senhor");
    assert.equal(
      result.chordpro,
      "{title: Grande É o Senhor}\n" +
        "{artist: Banda}\n" +
        "{key: G}\n" +
        "{capo: 2}\n" +
        "{start_of_chorus: Refrão}\n" +
        "[G]De[D]us que tomou meu lugar\n" +
        "{end_of_chorus}\n" +
        "{start_of_verse: Verso 1}\n" +
        "[Em]Ele[C] é-fiel\n" +
        "{end_of_verse}\n",
    );
    assert.deepEqual(result.warnings, []);
  });

  it("turns section headers into comments when detection is disabled", () => {
    assert.equal(
      convertToChordProDetailed("[Verse]\nC G\nhello\n[Chorus]\nF C\nworld", {
        detectSections: false,
      }).chordpro,
      "{comment: Verse}\n[C]he[G]llo\n{comment: Chorus}\n[F]wo[C]rld\n",
    );
  });

  it("uses configurable tags for non-standard parts", () => {
    assert.equal(
      convertToChordProDetailed("[Solo]\nC G\nhello", {
        partTagNames: { start: "start_solo", end: "end_solo" },
      }).chordpro,
      "{start_solo: Solo}\n[C]he[G]llo\n{end_solo}\n",
    );
  });

  it("turns hash lines into comments", () => {
    assert.equal(
      convertToChordProDetailed("# note\nC G\nhello").chordpro,
      "{comment: note}\n[C]he[G]llo\n",
    );
  });

  it("accepts an explicit source override", () => {
    const result = convertToChordProDetailed("C G\nhello", { source: "cifraclub" });
    assert.equal(result.detectedSource, "cifraclub");
    assert.equal(result.chordpro, "[C]he[G]llo\n");
  });
});

describe("convertToChordProDetailed: warnings and options", () => {
  it("warns about ambiguous bare-number chords", () => {
    const result = convertToChordProDetailed("G4 D9\nhello");
    assert.equal(result.chordpro, "[G4]hel[D9]lo\n");
    assert.equal(result.warnings.length, 2);
    assert.match(result.warnings[1], /G4, D9/);
  });

  it("uses lenient chord detection when strictness is disabled", () => {
    const result = convertToChordProDetailed("C G Am F stray\nhello", {
      strictChordDetection: false,
    });
    assert.equal(result.chordpro, "[C]he[G]ll[Am]o[F]\n");
  });

  it("does not treat a lyric-only line as a chord line", () => {
    assert.equal(
      convertToChordProDetailed("hello\nworld", { strictChordDetection: false }).chordpro,
      "hello\nworld\n",
    );
  });
});

describe("slugifyTitle and toChordPro", () => {
  it("derives stable file slugs", () => {
    assert.equal(slugifyTitle(null), "cifra_convertida");
    assert.equal(slugifyTitle(""), "cifra_convertida");
    assert.equal(slugifyTitle("  "), "cifra");
    assert.equal(slugifyTitle("Amazing Grace"), "Amazing_Grace");
    assert.equal(slugifyTitle("Café com Pão!"), "Cafe_com_Pao");
    assert.equal(slugifyTitle("???"), "cifra");
    assert.equal(slugifyTitle("日本"), "cifra");
    assert.equal(slugifyTitle("a  b"), "a_b");
  });

  it("returns only the converted source from toChordPro", () => {
    assert.equal(toChordPro("C G\nhello"), "[C]he[G]llo\n");
  });
});
