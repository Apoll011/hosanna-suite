// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { lintChordPro } from "../src/parser/linter";

const codes = (content: string, language?: string) =>
  lintChordPro(content, language ? { language } : undefined).map((item) => item.code);

describe("linter — version blocks are transparent containers", () => {
  it("does not report a section opened directly inside a version", () => {
    const content = [
      "{title: Song}",
      "{start_of_version: Acústico}",
      "{start_of_part: Intro}",
      "[C]x",
      "{end_of_part}",
      "{end_of_version}",
    ].join("\n");
    assert.deepEqual(codes(content), []);
  });

  it("accepts any chordpro text directly inside a version", () => {
    const content = [
      "{start_of_version: Alt}",
      "{start_of_verse: Verso 1}",
      "[C]a",
      "{end_of_verse}",
      "{start_of_chorus}",
      "[G]b",
      "{end_of_chorus}",
      "{comment: transition}",
      "| [D] | [A] |",
      "{end_of_version}",
    ].join("\n");
    assert.deepEqual(codes(content), []);
  });

  it("does not warn about nested sections while a version is open", () => {
    const content = [
      "{start_of_version: Alt}",
      "{start_of_verse: V1}",
      "loose verse",
      "{start_of_verse: V2}",
      "second verse",
      "{end_of_version}",
    ].join("\n");
    assert.ok(!codes(content).includes("nested-section"));
    assert.ok(!codes(content).includes("unclosed-block"));
  });

  it("still warns about real nesting outside any version", () => {
    const content =
      "{start_of_verse}\nlyrics\n{start_of_chorus}\nchorus\n{end_of_chorus}\n{end_of_verse}";
    assert.ok(codes(content).includes("nested-section"));
  });

  it("closes inner sections when the version ends", () => {
    const content = "{start_of_version: Alt}\n{start_of_verse: V1}\ntext\n{end_of_version}";
    const found = codes(content);
    assert.ok(!found.includes("interlocked-blocks"));
    assert.ok(!found.includes("unclosed-block"));
    assert.ok(!found.includes("mismatched-block-end"));
  });

  it("keeps an outer section open when a version closes", () => {
    const content = [
      "{start_of_verse: Main}",
      "before",
      "{start_of_version: Alt}",
      "alt",
      "{end_of_version}",
      "after",
      "{end_of_verse}",
    ].join("\n");
    assert.deepEqual(codes(content), []);
  });

  it("still reports end_of_version without an open version", () => {
    assert.ok(codes("{end_of_version}\ntext").includes("unmatched-block-end"));
  });

  it("reports an unclosed version at end of file", () => {
    const found = lintChordPro("{start_of_version: Alt}\ntext");
    const unclosed = found.find((item) => item.code === "unclosed-block");
    assert.ok(unclosed);
    assert.equal(unclosed.line, 0);
  });

  it("reports nested version blocks", () => {
    const found = codes("{start_of_version: A}\n{start_of_version: B}\nx\n{end_of_version}");
    assert.ok(found.includes("nested-version-block"));
  });

  it("localizes the nested version message", () => {
    const pt = lintChordPro("{start_of_version: A}\n{start_of_version: B}\nx", { language: "pt" });
    assert.ok(pt.some((item) => item.message.includes("aninhados")));
    const en = lintChordPro("{start_of_version: A}\n{start_of_version: B}\nx", { language: "en" });
    assert.ok(en.some((item) => item.message.includes("Nested")));
    const es = lintChordPro("{start_of_version: A}\n{start_of_version: B}\nx", { language: "es" });
    assert.ok(es.some((item) => item.message.includes("anidados")));
  });

  it("accepts the sov_ver / eov_ver aliases as a version boundary", () => {
    const content = "{sov_ver: Alt}\n{start_of_part: Intro}\nx\n{eov_ver}";
    assert.deepEqual(codes(content), []);
  });

  it("does not flag a part inside a version as nested", () => {
    const content = "{start_of_version: Alt}\n{sop: Intro}\nx\n{eop}\n{eov_ver}";
    assert.ok(!codes(content).includes("nested-section"));
  });
});

describe("linter — chorus recall is scoped per version", () => {
  it("warns when a version recalls a chorus defined only outside it", () => {
    const content = [
      "{start_of_chorus}",
      "[C]chorus",
      "{end_of_chorus}",
      "{start_of_version: Alt}",
      "{chorus}",
      "{end_of_version}",
    ].join("\n");
    assert.ok(codes(content).includes("chorus-recall-without-chorus"));
  });

  it("accepts a recall after a chorus inside the same version", () => {
    const content = [
      "{start_of_version: Alt}",
      "{start_of_chorus}",
      "[C]chorus",
      "{end_of_chorus}",
      "{chorus}",
      "{end_of_version}",
    ].join("\n");
    assert.ok(!codes(content).includes("chorus-recall-without-chorus"));
  });

  it("does not carry a version chorus into a later version", () => {
    const content = [
      "{start_of_version: One}",
      "{start_of_chorus}",
      "[C]chorus",
      "{end_of_chorus}",
      "{end_of_version}",
      "{start_of_version: Two}",
      "{chorus}",
      "{end_of_version}",
    ].join("\n");
    assert.ok(codes(content).includes("chorus-recall-without-chorus"));
  });

  it("does not carry a version chorus back to the default body", () => {
    const content = [
      "{start_of_version: One}",
      "{start_of_chorus}",
      "[C]chorus",
      "{end_of_chorus}",
      "{end_of_version}",
      "{chorus}",
    ].join("\n");
    assert.ok(codes(content).includes("chorus-recall-without-chorus"));
  });

  it("keeps accepting a default-body recall after the version closes", () => {
    const content = [
      "{start_of_chorus}",
      "[C]chorus",
      "{end_of_chorus}",
      "{start_of_version: One}",
      "alt",
      "{end_of_version}",
      "{chorus}",
    ].join("\n");
    assert.ok(!codes(content).includes("chorus-recall-without-chorus"));
  });
});

describe("linter — valid songs stay clean", () => {
  it("accepts a realistic multi-version song", () => {
    const content = [
      "{title: Grande é o Senhor}",
      "{artist: Example}",
      "{key: G}",
      "{tempo: 72}",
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
      "{start_of_chorus: Refrão}",
      "[C]Cantamos [G]aleluia",
      "{end_of_chorus}",
      "",
      "{start_of_version: Acústico}",
      "{start_of_part: Intro}",
      "| [G] | [C] |",
      "{end_of_part}",
      "{start_of_verse: Verso 1}",
      "[G]Suave e [C]calmo",
      "{end_of_verse}",
      "{start_of_chorus: Refrão}",
      "[C]Cantamos [G]aleluia",
      "{end_of_chorus}",
      "{chorus}",
      "{end_of_version}",
    ].join("\n");
    assert.deepEqual(codes(content), []);
  });

  it("stops treating lines as tab text after the version closes", () => {
    const content = [
      "{start_of_version: Studio}",
      "{start_of_tab}",
      "e|--0--|",
      "{end_of_tab}",
      "{end_of_version}",
      "[C lyrics after the version",
    ].join("\n");
    const found = codes(content);
    assert.ok(!found.includes("unclosed-block"));
    assert.ok(found.includes("unclosed-bracket"));
  });

  it("accepts tabs and grids inside a version", () => {
    const content = [
      "{start_of_version: Studio}",
      "{start_of_grid}",
      "| [C] | [G] |",
      "{end_of_grid}",
      "{start_of_tab}",
      "e|--0--|",
      "{end_of_tab}",
      "{end_of_version}",
    ].join("\n");
    assert.deepEqual(codes(content), []);
  });
});
