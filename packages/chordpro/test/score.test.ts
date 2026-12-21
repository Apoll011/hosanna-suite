// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseChordPro } from "../src/parser/parser";
import { SCORE_CRITERION_POINTS, scoreSong } from "../src/parser/score";

describe("song scoring", () => {
  it("uses a 100-point weighted scale", () => {
    assert.equal(
      Object.values(SCORE_CRITERION_POINTS).reduce((total, points) => total + points, 0),
      100,
    );
  });

  it("awards all points for a complete song", () => {
    const song = parseChordPro(`{title: Amazing Grace}
{artist: John Newton}
{key: G}
{tempo: 90}
{song_number: 123}
{ccli: 1234567}
{youtube: https://youtube.com/watch?v=example}
{duration: 4:30}
{start_of_verse}
[G]Amazing [C]grace
{end_of_verse}`);

    assert.deepEqual(scoreSong(song), { score: 100, missing: [] });
  });

  it("only requires a verse section", () => {
    const song = parseChordPro(`{title: Simple Song}
{start_of_verse}
[C]Sing along
{end_of_verse}`);

    assert.deepEqual(scoreSong(song), {
      score: 50,
      missing: ["artist", "tempo", "songNumber", "ccli", "youtube", "duration"],
    });
  });

  it("awards 10 points for YouTube and 5 points for a valid CCLI number", () => {
    assert.equal(SCORE_CRITERION_POINTS.youtube, 10);
    assert.equal(SCORE_CRITERION_POINTS.ccli, 5);

    const base = `{title: Song}
{artist: Artist}
{key: G}
{tempo: 90}
{song_number: 1}
{duration: 4:30}
{start_of_verse}
[G]Verse
{end_of_verse}`;
    const withYoutube = parseChordPro(`${base}\n{youtube: https://youtube.com/watch?v=example}`);
    assert.equal(scoreSong(withYoutube).score, 95);

    const withCcli = parseChordPro(`${base}\n{ccli: 1234567}`);
    assert.equal(scoreSong(withCcli).score, 90);

    const withoutCcli = scoreSong(parseChordPro(base));
    assert.ok(withoutCcli.missing.includes("ccli"));
  });

  it("does not award CCLI points for invalid CCLI numbers", () => {
    const base = `{title: Song}
{artist: Artist}
{key: G}
{tempo: 90}
{song_number: 1}
{youtube: https://youtube.com/watch?v=example}
{duration: 4:30}
{start_of_verse}
[G]Verse
{end_of_verse}`;
    assert.equal(scoreSong(parseChordPro(base)).score, 95);

    for (const value of ["abc", "0", "", "12 34"]) {
      const song = parseChordPro(`${base}\n{ccli: ${value}}`);
      const result = scoreSong(song);
      assert.equal(result.score, 95);
      assert.ok(result.missing.includes("ccli"));
    }
  });
});
