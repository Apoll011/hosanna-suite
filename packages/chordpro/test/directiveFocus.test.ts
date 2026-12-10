// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeDirectiveInsertion, findDirectiveValueRange } from "../src/editor/directiveFocus";

describe("findDirectiveValueRange", () => {
  it("finds and trims an existing directive value", () => {
    const content = "{title: Song}\n{artist:   Ada Lovelace   }\n";
    const range = findDirectiveValueRange(content, "artist");

    assert.ok(range);
    assert.equal(content.slice(range.start, range.end), "Ada Lovelace");
  });

  it("matches directive names case-insensitively", () => {
    const content = "{Song_Number:   42}\n";
    const range = findDirectiveValueRange(content, "song_number");

    assert.ok(range);
    assert.equal(content.slice(range.start, range.end), "42");
  });

  it("returns a collapsed range for an empty value", () => {
    const content = "{artist:   }\n";
    const range = findDirectiveValueRange(content, "artist");

    assert.ok(range);
    assert.equal(range.start, range.end);
  });

  it("returns null when the directive is missing", () => {
    assert.equal(findDirectiveValueRange("{title: Song}\n", "artist"), null);
  });
});

describe("computeDirectiveInsertion", () => {
  it("inserts at the top when the document has no directives", () => {
    const content = "Verse one\nVerse two\n";
    const insertion = computeDirectiveInsertion(content, "artist");

    assert.equal(insertion.offset, 0);
    assert.equal(insertion.text, "{artist: }\n");
    assert.equal(insertion.cursorOffset, "{artist: ".length);
  });

  it("inserts after the leading metadata directives", () => {
    const content = "{title: Song}\n{key: C}\n\n[G]Verse\n";
    const insertion = computeDirectiveInsertion(content, "artist");

    assert.equal(content.slice(0, insertion.offset), "{title: Song}\n{key: C}\n");
    assert.equal(insertion.text, "{artist: }\n");
  });

  it("handles an empty document", () => {
    const insertion = computeDirectiveInsertion("", "tempo");

    assert.equal(insertion.offset, 0);
    assert.equal(insertion.text, "{tempo: }\n");
    assert.equal(insertion.cursorOffset, "{tempo: ".length);
  });
});
