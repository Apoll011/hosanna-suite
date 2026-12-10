/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { songRowMetadataFromContent } from "../../src/lib/songRowMetadata";

describe("songRowMetadataFromContent", () => {
  it("persists a CCLI directive on the song row", () => {
    const meta = songRowMetadataFromContent("{title: Santo}\n{ccli: 1234567}\n");
    assert.equal(meta.ccliSongNumber, "1234567");
  });

  it("updates the CCLI number when the directive changes", () => {
    const meta = songRowMetadataFromContent("{title: Santo}\n{ccli: 7654321}\n");
    assert.equal(meta.ccliSongNumber, "7654321");
  });

  it("clears the CCLI number when the directive is removed", () => {
    const meta = songRowMetadataFromContent("{title: Santo}\n");
    assert.equal(meta.ccliSongNumber, null);
  });

  it("clears the CCLI number when the directive is empty or invalid", () => {
    assert.equal(songRowMetadataFromContent("{ccli: }\n").ccliSongNumber, null);
    assert.equal(songRowMetadataFromContent("{ccli: abc}\n").ccliSongNumber, null);
  });

  it("preserves title, artist, song number, CCLI and tags", () => {
    const meta = songRowMetadataFromContent(
      "{title: Santo}\n{artist: Hillsong}\n{song_number: 3}\n{ccli: 1234567}\n{tags: adoração, lenta}\n",
    );
    assert.equal(meta.title, "Santo");
    assert.equal(meta.artist, "Hillsong");
    assert.equal(meta.song_number, 3);
    assert.equal(meta.ccliSongNumber, "1234567");
    assert.deepEqual(meta.tags, ["adoração", "lenta"]);
  });

  it("clears tags when the directive is removed", () => {
    const meta = songRowMetadataFromContent("{title: Santo}\n");
    assert.deepEqual(meta.tags, []);
  });

  it("clears tags when the directive is present but empty", () => {
    const meta = songRowMetadataFromContent("{title: Santo}\n{tags: }\n");
    assert.deepEqual(meta.tags, []);
  });

  it("synchronizes fewer tags", () => {
    const meta = songRowMetadataFromContent("{title: Santo}\n{tags: adoração}\n");
    assert.deepEqual(meta.tags, ["adoração"]);
  });
});
