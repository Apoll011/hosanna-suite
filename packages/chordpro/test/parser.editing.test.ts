// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { analyzeSong } from "../src/parser/analysis";
import { buildChordProText, parseChordPro, parseChordProDocument } from "../src/parser/parser";
import { scoreSong } from "../src/parser/score";

describe("authoring — realistic song bodies", () => {
  const song = parseChordPro(
    [
      "{title: Grande é o Senhor}",
      "{subtitle: Versão comunitária}",
      "{artist: Example}",
      "{composer: Example}",
      "{key: G}",
      "{tempo: 72}",
      "{time: 4/4}",
      "{duration: 4:05}",
      "{ccli: 1234567}",
      "{song_number: 42}",
      "{youtube: dQw4w9WgXcQ}",
      "",
      "{start_of_part: Intro}",
      "| [G] | [C] | [G] | [D] |",
      "{end_of_part}",
      "",
      "{start_of_verse: Verso 1}",
      "[G]Grande é o [C]Senhor",
      "[G]Digno de [D]louvor",
      "{end_of_verse}",
      "",
      "{comment: Subida para o refrão|warning}",
      "",
      "{start_of_chorus: Refrão}",
      "[C]Cantamos ale[C]luia",
      "[G]Ao Rei dos [D]reis",
      "{end_of_chorus}",
      "",
      "{start_of_bridge: Ponte}",
      "[Am]Elevamos o teu [C]nome",
      "{end_of_bridge}",
      "",
      "{start_of_part: Final}",
      "[G]Amém",
      "{end_of_part}",
    ].join("\n"),
  );

  it("collects all metadata", () => {
    assert.equal(song.metadata.title, "Grande é o Senhor");
    assert.equal(song.metadata.subtitle, "Versão comunitária");
    assert.equal(song.metadata.key, "G");
    assert.equal(song.metadata.tempo, "72");
    assert.equal(song.metadata.time, "4/4");
    assert.equal(song.metadata.duration, "245");
    assert.equal(song.metadata.ccli, "1234567");
  });

  it("keeps the authored section order", () => {
    assert.deepEqual(
      song.sections.map((section) => section.type),
      ["part", "verse", "comment", "chorus", "bridge", "part"],
    );
  });

  it("keeps labels and lyrics text", () => {
    const verse = song.sections[1];
    assert.equal(verse.label, "Verso 1");
    assert.equal(
      verse.lines[0].segments?.map((segment) => segment.text).join(""),
      "Grande é o Senhor",
    );
    assert.deepEqual(
      verse.lines[0].segments?.map((segment) => segment.chord),
      ["G", "C"],
    );
  });

  it("detects the analysis summary", () => {
    const analysis = analyzeSong(song);
    assert.equal(analysis.key, "G");
    assert.equal(analysis.tempo, 72);
    assert.ok(analysis.uniqueChords.includes("Am"));
    assert.ok(analysis.lyricsLength > 0);
    assert.equal(analysis.hasVariants, false);
    assert.equal(analysis.hasAnnotations, true);
  });

  it("scores a complete song", () => {
    const result = scoreSong(song);
    assert.equal(result.score, 100);
    assert.deepEqual(result.missing, []);
  });

  it("reports missing quality fields for a bare song", () => {
    const result = scoreSong(parseChordPro("just words"));
    assert.ok(result.missing.includes("title"));
    assert.ok(result.missing.includes("artist"));
    assert.ok(result.missing.includes("songNumber"));
    assert.ok(result.missing.includes("ccli"));
    assert.ok(result.score < 100);
  });
});

describe("authoring — loose text and directive placement", () => {
  it("creates an implicit verse for lyrics before any section", () => {
    const song = parseChordPro("[C]Amazing grace");
    assert.equal(song.sections[0].type, "verse");
    assert.equal(song.sections[0].label, undefined);
  });

  it("treats an unclosed brace line as lyrics, not a directive", () => {
    const song = parseChordPro("{title: Missing\nmore text");
    assert.equal(song.metadata.title, "Sem Título");
    assert.equal(song.sections[0].lines[0].type, "lyrics");
    assert.equal(song.sections[0].lines[0].segments?.[0].text, "{title: Missing");
  });

  it("ignores an empty directive", () => {
    const song = parseChordPro("{}\nlyrics");
    assert.equal(song.sections.length, 1);
    assert.equal(song.sections[0].lines.length, 1);
  });

  it("ignores a metadata directive without a value", () => {
    const song = parseChordPro("{title: }\n{artist}\nlyrics");
    assert.equal(song.metadata.title, "Sem Título");
    assert.equal(song.metadata.artist, undefined);
  });

  it("keeps a comment section when no section is open", () => {
    const song = parseChordPro("{comment: intro note}\nlyrics");
    assert.equal(song.sections[0].type, "comment");
    assert.equal(song.sections[1].type, "verse");
  });

  it("adds in-section comments to the current section lines", () => {
    const song = parseChordPro("{start_of_verse}\nline\n{comment: mid}\nline 2\n{end_of_verse}");
    assert.equal(song.sections.length, 1);
    assert.deepEqual(
      song.sections[0].lines.map((line) => line.type),
      ["lyrics", "comment", "lyrics"],
    );
  });

  it("applies comment styles inside a song body", () => {
    const song = parseChordPro("{comment_italic: quiet}\n{comment_box: loud|success}");
    assert.deepEqual(song.sections[0].lines[0], {
      type: "comment_italic",
      text: "quiet",
      style: undefined,
    });
    assert.deepEqual(song.sections[1].lines[0], {
      type: "comment_box",
      text: "loud",
      style: "success",
    });
  });

  it("turns hash lines into comments outside tab blocks", () => {
    const song = parseChordPro("# production note\nlyrics");
    assert.equal(song.sections.length, 1);
    assert.equal(song.sections[0].type, "verse");
  });

  it("preserves blank lines inside a section and ignores them outside", () => {
    const song = parseChordPro("\n\n{start_of_verse}\nA\n\nB\n{end_of_verse}\n\n");
    assert.deepEqual(
      song.sections[0].lines.map((line) => line.type),
      ["lyrics", "empty", "lyrics"],
    );
  });

  it("parses a shorthand {verse} as a section start", () => {
    const song = parseChordPro("{verse: Custom}\ntext\n{end_of_verse}");
    assert.equal(song.sections[0].type, "verse");
    assert.equal(song.sections[0].label, "Custom");
  });

  it("parses a shorthand {bridge}", () => {
    const song = parseChordPro("{bridge: B}\ntext\n{end_of_bridge}");
    assert.equal(song.sections[0].type, "bridge");
    assert.equal(song.sections[0].label, "B");
  });

  it("keeps chord-only lines as lyrics with empty text", () => {
    const song = parseChordPro("[C][G][Am][F]");
    const segments = song.sections[0].lines[0].segments ?? [];
    assert.deepEqual(
      segments.filter((segment) => segment.chord).map((segment) => segment.chord),
      ["C", "G", "Am", "F"],
    );
  });

  it("preserves bracketed non-chord text", () => {
    const song = parseChordPro("[Chorus] la la");
    assert.equal(song.sections[0].lines[0].segments?.[0].chord, "Chorus");
  });

  it("keeps chord symbols with slash and extensions intact", () => {
    const song = parseChordPro("[D/F#]a [Cmaj7]b [Gadd9]c [Bbsus4]d");
    const chords = (song.sections[0].lines[0].segments ?? [])
      .filter((segment) => segment.chord)
      .map((segment) => segment.chord);
    assert.deepEqual(chords, ["D/F#", "Cmaj7", "Gadd9", "Bbsus4"]);
  });

  it("does not mistake a lyric line containing pipes for a grid", () => {
    const song = parseChordPro("{start_of_verse}\n[C]love | [G]peace\n{end_of_verse}");
    assert.equal(song.sections[0].lines[0].type, "lyrics");
  });

  it("treats a bar-only line as a chord grid even without a grid block", () => {
    const song = parseChordPro("| [C] | [G] |");
    assert.equal(song.sections[0].lines[0].type, "chord-section");
  });

  it("keeps text inside a tab block untouched", () => {
    const song = parseChordPro("{start_of_tab}\n{not a directive}\n# hashes\n{end_of_tab}");
    const tabLines = song.sections[0].lines.map((line) => (line.type === "tab" ? line.text : null));
    assert.deepEqual(tabLines, ["{not a directive}", "# hashes"]);
  });

  it("turns repeat outside a section into a readable comment box", () => {
    const song = parseChordPro("{repeat: 4x}");
    assert.equal(song.sections[0].type, "comment");
    assert.equal(song.sections[0].lines[0].type, "comment_box");
  });

  it("handles multiple songs separated by new_song", () => {
    const song = parseChordPro("one\n{new_song}\ntwo");
    assert.deepEqual(
      song.sections.map((section) => section.type),
      ["verse", "new_song", "verse"],
    );
  });

  it("parses CRLF documents", () => {
    const song = parseChordPro("{title: A}\r\n{start_of_verse}\r\n[C]x\r\n{end_of_verse}\r\n");
    assert.equal(song.metadata.title, "A");
    assert.equal(song.sections[0].type, "verse");
    assert.equal(song.sections[0].lines.length, 1);
  });

  it("keeps accented lyric text intact", () => {
    const song = parseChordPro("{start_of_verse}\nCoração, ação, órgão\n{end_of_verse}");
    assert.equal(song.sections[0].lines[0].segments?.[0].text, "Coração, ação, órgão");
  });

  it("accumulates unknown metadata and serializes it back", () => {
    const song = parseChordPro("{liturgical_season: Advento}");
    assert.equal(song.metadata.liturgicalSeason, "Advento");
    const rebuilt = buildChordProText(song.metadata as Record<string, string>, "body");
    assert.match(rebuilt, /\{liturgical_season: Advento\}/);
  });

  it("parses a metadata directive whose value contains a colon", () => {
    const song = parseChordPro("{comment: Chave: G}\n{title: A: B}");
    assert.equal(song.metadata.title, "A: B");
    assert.equal(song.sections[0].lines[0].type, "comment");
  });
});

describe("authoring — transpose alias", () => {
  it("maps {transpose} to the keyShift metadata", () => {
    assert.equal(parseChordPro("{transpose: 2}").metadata.keyShift, "2");
    assert.equal(parseChordPro("{transpose: -3}").metadata.keyShift, "-3");
  });

  it("is case-insensitive", () => {
    assert.equal(parseChordPro("{Transpose: 4}").metadata.keyShift, "4");
  });

  it("keeps the last value when mixed with key_shift", () => {
    assert.equal(parseChordPro("{transpose: 2}\n{key_shift: -1}").metadata.keyShift, "-1");
    assert.equal(parseChordPro("{key_shift: -1}\n{transpose: 3}").metadata.keyShift, "3");
  });

  it("applies inside a version", () => {
    const variant = parseChordProDocument(
      "{transpose: 1}\n{start_of_version: Alt}\n{transpose: 5}\nx\n{end_of_version}",
    ).variants[0];
    assert.equal(variant.metadata.keyShift, "5");
  });

  it("ignores an empty transpose directive", () => {
    assert.equal(parseChordPro("{transpose: }\nlyrics").metadata.keyShift, undefined);
  });
});

describe("authoring — document parsing edge cases", () => {
  it("handles a document that is only whitespace", () => {
    const document = parseChordProDocument("   \n\t\n");
    assert.deepEqual(document.default.body, []);
    assert.equal(document.default.metadata.title, "Sem Título");
  });

  it("does not merge distinct comment sections", () => {
    const document = parseChordProDocument(
      "{comment: one}\n{start_of_verse}\ntext\n{end_of_verse}\n{comment: two}",
    );
    assert.deepEqual(
      document.default.body.map((section) => section.type),
      ["comment", "verse", "comment"],
    );
  });

  it("keeps an in-section comment inside the open section", () => {
    const document = parseChordProDocument("{start_of_verse}\ntext\n{comment: mid}");
    assert.equal(document.default.body.length, 1);
    assert.deepEqual(
      document.default.body[0].lines.map((line) => line.type),
      ["lyrics", "comment"],
    );
  });

  it("keeps the last value for repeated metadata keys", () => {
    const document = parseChordProDocument("{key: G}\n{key: A}");
    assert.equal(document.default.metadata.key, "A");
  });

  it("normalizes duration mm:ss to seconds", () => {
    assert.equal(parseChordPro("{duration: 1:05}").metadata.duration, "65");
    assert.equal(parseChordPro("{duration: 10:00}").metadata.duration, "600");
  });

  it("keeps a non mm:ss duration as authored", () => {
    assert.equal(parseChordPro("{duration: 3:99}").metadata.duration, "3:99");
    assert.equal(parseChordPro("{duration: soon}").metadata.duration, "soon");
  });

  it("parses tags before and after sections", () => {
    const song = parseChordPro(
      "{tags: adoração, louvor}\n{start_of_verse}\nx\n{end_of_verse}\n{tags: rápida}",
    );
    assert.deepEqual(song.metadata.tags, ["rápida", "adoração", "louvor"]);
  });

  it("keeps the metadata directive order stable through rebuild", () => {
    const source = "{title: T}\n{artist: A}\n{key: G}\n{tempo: 80}\n[x]body";
    const song = parseChordPro(source);
    const rebuilt = buildChordProText(song.metadata as Record<string, string>, "[x]body");
    assert.ok(rebuilt.indexOf("{title: T}") < rebuilt.indexOf("{artist: A}"));
    assert.ok(rebuilt.indexOf("{artist: A}") < rebuilt.indexOf("{key: G}"));
    assert.ok(rebuilt.indexOf("{key: G}") < rebuilt.indexOf("{tempo: 80}"));
  });
});
