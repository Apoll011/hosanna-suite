// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  isValidCcli,
  isValidDuration,
  isValidKey,
  isValidRepeat,
  isValidTimeSignature,
  isValidYear,
  isValidYouTube,
  lintChordPro,
  type ChordProDiagnostic,
} from "../src/parser/linter";

function codes(content: string): string[] {
  return lintChordPro(content).map(
    (diagnostic) => `${diagnostic.code}@${diagnostic.line}:${diagnostic.column}-${diagnostic.endColumn}`,
  );
}

function assertTable(
  label: string,
  validate: (value: string) => boolean,
  cases: Array<[string, boolean]>,
) {
  for (const [value, expected] of cases) {
    assert.equal(validate(value), expected, `${label}: ${JSON.stringify(value)}`);
  }
}

describe("metadata validators", () => {
  it("validates musical keys", () => {
    assertTable("key", isValidKey, [
      ["C major", true],
      ["Dó menor", true],
      ["RÉ", true],
      ["Sol", true],
      ["Bb", true],
      ["F#m", true],
      ["A minor", true],
      ["Do#", true],
      ["C##", false],
      ["C minor7", false],
      ["H", false],
      ["R", false],
      [" ", false],
    ]);
  });

  it("validates time signatures", () => {
    assertTable("time", isValidTimeSignature, [
      ["4/4", true],
      ["4 / 4", true],
      ["64/64", true],
      ["4/64", true],
      ["C", true],
      ["C|", true],
      ["65/64", false],
      ["4/128", false],
      ["c", false],
      ["0/4", false],
      ["4/0", false],
    ]);
  });

  it("validates years", () => {
    assertTable("year", isValidYear, [
      ["1000", true],
      ["2099", true],
      [" 2024 ", true],
      ["2100", false],
      ["0999", false],
      ["2024.0", false],
    ]);
  });

  it("validates durations in m:ss, h:mm:ss, and seconds", () => {
    assertTable("duration", isValidDuration, [
      ["0:00", true],
      ["59:59", true],
      ["60:00", true],
      ["0", false],
      ["86400", true],
      ["86401", false],
      ["-5", false],
      ["1:60", false],
      ["1:2:3", false],
      ["1:02:60", false],
      ["1:02:03", true],
    ]);
  });

  it("validates YouTube ids and URLs", () => {
    assertTable("youtube", isValidYouTube, [
      ["dQw4w9WgXcQ", true],
      ["http://youtu.be/dQw4w9WgXcQ", true],
      ["www.youtube.com/watch?v=dQw4w9WgXcQ", true],
      ["https://WWW.YouTube.com/watch?v=dQw4w9WgXcQ", true],
      ["https://youtube.com/embed/dQw4w9WgXcQ", true],
      ["https://youtube.com/v/dQw4w9WgXcQ", true],
      ["https://youtube.com/watch?v=bad", false],
      ["dQw4w9WgXc", false],
      ["not a url", false],
      ["https://youtu.be/dQw4w9WgXcQ/extra", false],
    ]);
  });

  it("validates CCLI numbers and repeat counts", () => {
    assertTable("ccli", isValidCcli, [
      ["007", true],
      ["0", false],
      ["1 2", false],
      ["-1", false],
      ["abc", false],
    ]);
    assertTable("repeat", isValidRepeat, [
      ["", true],
      ["1", true],
      ["5x", true],
      ["3 vezes", true],
      ["0", false],
      ["x2", false],
      ["2.5", false],
      ["two", false],
    ]);
  });
});

describe("lintChordPro: empty and malformed brackets", () => {
  it("returns no diagnostics for blank input", () => {
    assert.deepEqual(lintChordPro(""), []);
    assert.deepEqual(lintChordPro("   \n\n"), []);
  });

  it("flags empty chords and annotations are ignored", () => {
    assert.deepEqual(codes("[]"), ["empty-chord@0:0-2"]);
    assert.deepEqual(codes("[   ]"), ["empty-chord@0:0-5"]);
    assert.deepEqual(codes("[*note]"), []);
  });

  it("flags unmatched closing and unclosed opening brackets", () => {
    assert.deepEqual(codes("] text"), ["unmatched-bracket-close@0:0-1"]);
    assert.deepEqual(codes("[C"), ["unclosed-bracket@0:0-2"]);
  });

  it("flags nested brackets as an unknown quality", () => {
    assert.deepEqual(codes("[C[G]]"), ["unknown-chord-quality@0:0-6"]);
  });

  it("ignores bracket content inside comments and tab blocks", () => {
    assert.deepEqual(codes("# [bad"), []);
    assert.deepEqual(
      codes("{start_of_tab}\n[bad\n{end_of_tab}\n[bad"),
      ["unclosed-bracket@3:0-4"],
    );
  });
});

describe("lintChordPro: chord vocabulary", () => {
  it("accepts English and solfege chords", () => {
    for (const chord of ["[C][G]", "[c]", "[Do7]", "[Ré]", "[Sol]", "[Lá7]", "[Si]"]) {
      assert.deepEqual(codes(chord), [], chord);
    }
  });

  it("flags unknown roots and qualities", () => {
    assert.deepEqual(codes("[H]"), ["unknown-chord-root@0:0-3"]);
    assert.deepEqual(codes("[Cqq]"), ["unknown-chord-quality@0:0-5"]);
  });
});

describe("lintChordPro: directives", () => {
  it("flags unclosed and empty directives", () => {
    assert.deepEqual(codes("{title: X"), ["unclosed-directive@0:0-9"]);
    assert.deepEqual(codes("{}"), ["empty-directive@0:0-2"]);
    assert.deepEqual(codes("{  }"), ["empty-directive@0:0-4"]);
  });

  it("accepts uppercase names and unknown directives", () => {
    assert.deepEqual(codes("{TITLE: X}"), []);
    assert.deepEqual(codes("{foobar: x}"), []);
  });

  it("requires values for text, comment, define, and styling directives", () => {
    for (const directive of [
      "{title }",
      "{title: }",
      "{comment: }",
      "{comment: |warning}",
      "{define}",
      "{chord}",
    ]) {
      assert.equal(lintChordPro(directive)[0]?.code, "empty-directive-value", directive);
    }
  });

  it("accepts styled comments and valid define directives", () => {
    assert.deepEqual(codes("{comment: hi|warning}"), []);
    assert.deepEqual(codes("{define: x}"), []);
  });

  it("validates sizes and colors", () => {
    assert.deepEqual(codes("{textsize: 0}"), ["invalid-size-value@0:11-12"]);
    assert.deepEqual(codes("{textsize: 12PT}"), []);
    assert.deepEqual(codes("{textsize: 12.5px}"), []);
    assert.deepEqual(codes("{textcolor: #fffffffff}"), ["invalid-color-value@0:12-22"]);
    assert.deepEqual(codes("{textcolor: rgb(1,2,3)}"), []);
    assert.deepEqual(codes("{textcolor: red}"), []);
  });

  it("validates key, tempo, time, capo, and keyshift values", () => {
    assert.deepEqual(codes("{key: H}"), ["invalid-key@0:6-7"]);
    assert.deepEqual(codes("{key: Bb}"), []);
    assert.deepEqual(codes("{tempo: 19}"), ["invalid-tempo-range@0:8-10"]);
    assert.deepEqual(codes("{tempo: 20}"), []);
    assert.deepEqual(codes("{tempo: 400}"), []);
    assert.deepEqual(codes("{tempo: 120.5}"), []);
    assert.deepEqual(codes("{tempo: 401}"), ["invalid-tempo-range@0:8-11"]);
    assert.deepEqual(codes("{time: 4 / 4}"), []);
    assert.deepEqual(codes("{capo: 12}"), ["invalid-capo-range@0:7-9"]);
    assert.deepEqual(codes("{capo: 11}"), []);
    assert.deepEqual(codes("{keyshift: +2}"), ["invalid-keyshift-value@0:11-13"]);
    assert.deepEqual(codes("{keyshift: -2}"), []);
  });

  it("validates year, duration, youtube, ccli, and repeat directives", () => {
    assert.deepEqual(codes("{year: 0999}"), ["invalid-year@0:7-11"]);
    assert.deepEqual(codes("{year: 2024}"), []);
    assert.deepEqual(codes("{duration: 1:2:3}"), ["invalid-duration@0:11-16"]);
    assert.deepEqual(codes("{duration: 1:02:03}"), []);
    assert.deepEqual(codes("{youtube: dQw4w9WgXcQ}"), []);
    assert.deepEqual(codes("{ccli: 0}"), ["invalid-ccli-number@0:7-8"]);
    assert.deepEqual(codes("{ccli: 123}"), []);
    assert.deepEqual(codes("{repeat: 0}"), ["invalid-repeat-value@0:9-10"]);
    assert.deepEqual(codes("{repeat: 2}"), []);
  });

  it("flags a known metadata directive missing its colon", () => {
    const diagnostics: ChordProDiagnostic[] = lintChordPro("{title Amazing Grace}");
    assert.equal(diagnostics[0]?.code, "missing-colon-separator");
  });
});

describe("lintChordPro: block structure and localization", () => {
  it("reports mismatched, nested, unclosed, and unmatched blocks", () => {
    assert.deepEqual(codes("{sov}\n{eoc}"), [
      "mismatched-block-end@1:0-5",
      "unclosed-block@0:0-undefined",
    ]);
    assert.deepEqual(codes("{start_of_foo}\nx"), ["unclosed-block@0:0-undefined"]);
    assert.deepEqual(codes("{end_of_foo}"), ["unmatched-block-end@0:0-12"]);
  });

  it("accepts matching custom section aliases", () => {
    for (const block of [
      "{sop}\nx\n{eop}",
      "{sor}\nx\n{eor}",
      "{som}\nx\n{eom}",
      "{soe}\nx\n{eoe}",
    ]) {
      assert.deepEqual(codes(block), [], block);
    }
  });

  it("flags chorus recall before any chorus", () => {
    assert.deepEqual(codes("{soc}\nx\n{eoc}\n{sov_ver: v}\nargh\n{chorus}"), [
      "chorus-recall-without-chorus@5:0-8",
      "unclosed-block@3:0-undefined",
    ]);
  });

  it("handles CRLF input", () => {
    assert.deepEqual(codes("[H]\r\n[C]"), ["unknown-chord-root@0:0-3"]);
  });

  it("localizes messages and falls back to Portuguese", () => {
    assert.equal(lintChordPro("[H]", { language: "en" })[0]?.message, 'Unrecognized chord: "H".');
    assert.equal(lintChordPro("[H]", { language: "es" })[0]?.message, 'Acorde no reconocido: "H".');
    assert.equal(
      lintChordPro("[H]", { language: "fr" })[0]?.message,
      'Acorde não reconhecido: "H".',
    );
    assert.equal(lintChordPro("[H]", { language: "" })[0]?.message, 'Acorde não reconhecido: "H".');
  });
});
