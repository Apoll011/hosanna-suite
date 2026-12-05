// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseChordPro, parseChordProDocument } from "../src/parser/parser";

describe("named part sections", () => {
  it("parses start_of_part as a first-class part with its label", () => {
    const song = parseChordPro("{start_of_part: Intro}\n[C] [G] [Am]\n{end_of_part}");
    assert.equal(song.sections.length, 1);
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[0].label, "Intro");
    assert.equal(song.sections[0].lines[0].type, "lyrics");
  });

  it("accepts the sop / eop aliases", () => {
    const song = parseChordPro("{sop: Coda}\n[G]la\n{eop}");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[0].label, "Coda");
  });

  it("falls back to a readable label for an unnamed part", () => {
    const song = parseChordPro("{start_of_part}\nx\n{end_of_part}");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[0].label, "Parte");
  });

  it("keeps a multi-word part label intact, including extra colons", () => {
    const song = parseChordPro("{start_of_part: Intro: slow build}\nx\n{end_of_part}");
    assert.equal(song.sections[0].label, "Intro: slow build");
  });

  it("commits a part when the end directive is missing", () => {
    const song = parseChordPro("{start_of_part: Intro}\n[C]hi");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[0].lines.length, 1);
  });

  it("supports repeat inside a part", () => {
    const song = parseChordPro("{start_of_part: Intro}\n[C]x\n{repeat: 3}\n{end_of_part}");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[0].repeat, "3");
  });

  it("supports comments and grids inside a part", () => {
    const song = parseChordPro(
      "{start_of_part: Instrumental}\n{comment: calm}\n| [C] | [G] |\n{end_of_part}",
    );
    const part = song.sections[0];
    assert.equal(part.type, "part");
    assert.equal(part.lines[0].type, "comment");
    assert.equal(part.lines[1].type, "chord-section");
    assert.deepEqual(
      part.lines[1].measures?.map((measure) => measure.chords[0]?.chord),
      ["C", "G"],
    );
  });

  it("supports a tab block nested in a part", () => {
    const song = parseChordPro(
      "{start_of_part: Solo}\n{start_of_tab}\ne|--0--|\n{end_of_tab}\n{end_of_part}",
    );
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[1].type, "tab");
    assert.equal(song.sections[1].lines[0].type, "tab");
  });

  it("separates a part from the implicit verse that follows it", () => {
    const song = parseChordPro("{start_of_part: Intro}\n[C]x\n{end_of_part}\nlyrics after");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.sections[1].type, "verse");
    assert.equal(song.sections[1].label, undefined);
  });

  it("does not leak the part label into metadata", () => {
    const song = parseChordPro("{start_of_part: Intro}\nx\n{end_of_part}");
    assert.equal(song.metadata.part, undefined);
    assert.equal(song.metadata.startOfPart, undefined);
    assert.equal(song.metadata.sop, undefined);
  });

  it("ignores end_of_part when no part is open", () => {
    const document = parseChordProDocument("{end_of_part}\nplain line");
    assert.ok(document.errors.length === 0);
    assert.equal(document.default.body[0].type, "verse");
  });
});

describe("other named structural sections", () => {
  const cases: Array<{
    directive: string;
    alias: string;
    end: string;
    type: string;
    label: string;
    fallback: string;
  }> = [
    {
      directive: "start_of_refrain",
      alias: "sor",
      end: "end_of_refrain",
      type: "refrain",
      label: "Refrain A",
      fallback: "Refrão",
    },
    {
      directive: "start_of_lead",
      alias: "sol",
      end: "end_of_lead",
      type: "lead",
      label: "Lead",
      fallback: "Lead",
    },
    {
      directive: "start_of_middle",
      alias: "som",
      end: "end_of_middle",
      type: "middle",
      label: "Middle 8",
      fallback: "Ponte",
    },
    {
      directive: "start_of_outro",
      alias: "soe",
      end: "end_of_outro",
      type: "outro",
      label: "Outro",
      fallback: "Final",
    },
  ];

  for (const entry of cases) {
    it(`parses ${entry.directive} with an explicit label`, () => {
      const song = parseChordPro(`{${entry.directive}: ${entry.label}}\nx\n{${entry.end}}`);
      assert.equal(song.sections[0].type, entry.type);
      assert.equal(song.sections[0].label, entry.label);
    });

    it(`parses the ${entry.alias} alias and defaultValue`, () => {
      const song = parseChordPro(`{${entry.alias}}\nx`);
      assert.equal(song.sections[0].type, entry.type);
      assert.equal(song.sections[0].label, entry.fallback);
    });
  }

  it("keeps named sections out of metadata", () => {
    const song = parseChordPro(
      "{start_of_refrain: R}\nx\n{end_of_refrain}\n{start_of_outro: O}\ny\n{end_of_outro}",
    );
    assert.deepEqual(
      song.sections.map((section) => section.type),
      ["refrain", "outro"],
    );
    assert.equal(song.metadata.startOfRefrain, undefined);
    assert.equal(song.metadata.startOfOutro, undefined);
  });
});

describe("part sections inside versions", () => {
  const content = [
    "{title: Song}",
    "{start_of_version: Acoustic}",
    "{start_of_part: Intro}",
    "[C]hello",
    "{end_of_part}",
    "{start_of_verse: Verso 1}",
    "[G]verse line",
    "{end_of_verse}",
    "{end_of_version}",
  ].join("\n");

  it("keeps the part inside the variant body", () => {
    const document = parseChordProDocument(content);
    assert.equal(document.default.body.length, 0);
    assert.equal(document.variants.length, 1);
    const body = document.variants[0].body;
    assert.deepEqual(
      body.map((section) => section.type),
      ["part", "verse"],
    );
    assert.equal(body[0].label, "Intro");
    assert.equal(body[1].label, "Verso 1");
  });

  it("does not count variant parts in the default body", () => {
    const song = parseChordPro(content);
    assert.equal(song.sections.length, 0);
    assert.equal(song.variants?.[0].body[0].type, "part");
  });

  it("selects a variant that starts with a part", () => {
    const selected = parseChordPro(content).selectVariant("acoustic");
    assert.equal(selected.sections[0].type, "part");
    assert.equal(selected.sections[0].label, "Intro");
  });
});
