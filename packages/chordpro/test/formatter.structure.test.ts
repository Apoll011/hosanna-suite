// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { formatChordPro } from "../src/formatter";
import { parseChordPro } from "../src/parser/parser";

describe("formatter — named structural directives", () => {
  it("expands the part aliases", () => {
    const result = formatChordPro("{sop: Intro}\n[C]x\n{eop}");
    assert.match(result.content, /\{start_of_part: Intro\}/);
    assert.match(result.content, /\{end_of_part\}/);
    assert.deepEqual(result.warnings, []);
  });

  it("keeps canonical part directives untouched", () => {
    const result = formatChordPro("{start_of_part: Intro}\n[C]x\n{end_of_part}");
    assert.equal(result.changed, false);
    assert.deepEqual(result.warnings, []);
  });

  it("recognizes refrain, lead, middle, and outro blocks without warnings", () => {
    const content = [
      "{start_of_refrain: R}",
      "x",
      "{end_of_refrain}",
      "{start_of_lead: L}",
      "x",
      "{end_of_lead}",
      "{start_of_middle: M}",
      "x",
      "{end_of_middle}",
      "{start_of_outro: O}",
      "x",
      "{end_of_outro}",
    ].join("\n");
    const result = formatChordPro(content);
    assert.deepEqual(result.warnings, []);
    assert.equal(result.changed, false);
  });

  it("expands the refrain, lead, middle, and outro aliases", () => {
    const result = formatChordPro(
      [
        "{sor: R}",
        "x",
        "{eor}",
        "{sol: L}",
        "x",
        "{eol}",
        "{som: M}",
        "x",
        "{eom}",
        "{soe: O}",
        "x",
        "{eoe}",
      ].join("\n"),
    );
    assert.match(result.content, /\{start_of_refrain: R\}/);
    assert.match(result.content, /\{end_of_refrain\}/);
    assert.match(result.content, /\{start_of_lead: L\}/);
    assert.match(result.content, /\{end_of_lead\}/);
    assert.match(result.content, /\{start_of_middle: M\}/);
    assert.match(result.content, /\{end_of_middle\}/);
    assert.match(result.content, /\{start_of_outro: O\}/);
    assert.match(result.content, /\{end_of_outro\}/);
    assert.deepEqual(result.warnings, []);
  });

  it("keeps formatting a song with parts valid for the parser", () => {
    const source = [
      "{t: Song}",
      "",
      "",
      "{sop: Intro}",
      "[C]   [G]",
      "{eop}",
      "",
      "{start_of_version: Alt}",
      "{sov: Verso 1}",
      "[C]text",
      "{eov}",
      "{eov_ver}",
    ].join("\n");
    const formatted = formatChordPro(source);
    const song = parseChordPro(formatted.content);
    assert.equal(song.metadata.title, "Song");
    assert.equal(song.sections[0].type, "part");
    assert.equal(song.variants?.[0].body[0].type, "verse");
    assert.match(formatted.content, /\{start_of_version: Alt\}/);
    assert.match(formatted.content, /\{end_of_version\}/);
  });

  it("does not warn about unknown directives for the new blocks", () => {
    const result = formatChordPro("{sop}\n{start_of_refrain}\n{soe}\n");
    assert.ok(!result.warnings.some((warning) => warning.type === "unknown_directive"));
  });
});
