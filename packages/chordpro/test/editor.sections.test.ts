// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildSectionWrap,
  countVersesInScope,
  findVersionScopeAt,
  nextVerseLabel,
  offsetFromRowColumn,
  SECTION_LABELS,
} from "../src/editor/sections";

describe("offsetFromRowColumn", () => {
  const text = "one\ntwo\nthree";

  it("returns zero for the document start", () => {
    assert.equal(offsetFromRowColumn(text, 0, 0), 0);
  });

  it("counts newline characters between rows", () => {
    assert.equal(offsetFromRowColumn(text, 0, 2), 2);
    assert.equal(offsetFromRowColumn(text, 1, 0), 4);
    assert.equal(offsetFromRowColumn(text, 2, 3), 11);
  });

  it("clamps negative and oversized positions", () => {
    assert.equal(offsetFromRowColumn(text, -2, -5), 0);
    assert.equal(offsetFromRowColumn(text, 99, 0), 8);
    assert.equal(offsetFromRowColumn(text, 0, 99), 99);
  });

  it("treats CRLF input by the newline split", () => {
    assert.equal(offsetFromRowColumn("a\r\nb", 1, 1), 4);
  });
});

describe("findVersionScopeAt", () => {
  const content = [
    "{title: Song}", // line 0
    "outside", // line 1
    "{start_of_version: One}", // line 2
    "one body", // line 3
    "{end_of_version}", // line 4
    "between", // line 5
    "{start_of_version: Two}", // line 6
    "two body", // line 7
  ].join("\n");

  const oneStart = content.indexOf("one body");
  const between = content.indexOf("between");
  const twoBody = content.indexOf("two body");

  it("returns null before the first version", () => {
    assert.equal(findVersionScopeAt(content, 0), null);
  });

  it("returns the body range of the containing version", () => {
    const scope = findVersionScopeAt(content, oneStart);
    assert.ok(scope);
    assert.equal(content.slice(scope.start, scope.end).trim(), "one body");
  });

  it("returns null between two closed versions", () => {
    assert.equal(findVersionScopeAt(content, between), null);
  });

  it("returns the open-ended range for a version that never closes", () => {
    const scope = findVersionScopeAt(content, twoBody);
    assert.ok(scope);
    assert.equal(content.slice(scope.start, scope.end).trim(), "two body");
  });

  it("supports the sov_ver / eov_ver aliases", () => {
    const aliased = "{sov_ver: One}\nbody\n{eov_ver}";
    const scope = findVersionScopeAt(aliased, aliased.indexOf("body"));
    assert.ok(scope);
    assert.equal(aliased.slice(scope.start, scope.end).trim(), "body");
  });
});

describe("countVersesInScope", () => {
  it("counts every verse when there is no version", () => {
    const content = "{start_of_verse}\na\n{end_of_verse}\n{start_of_verse}\nb\n{end_of_verse}";
    assert.equal(countVersesInScope(content, 0), 2);
  });

  it("counts sov aliases", () => {
    assert.equal(countVersesInScope("{sov}\na\n{eov}\n{sov}\nb\n{eov}", 0), 2);
  });

  it("does not count start_of_version as a verse", () => {
    assert.equal(countVersesInScope("{start_of_version: One}\n{start_of_verse}\nx", 0), 1);
  });

  it("does not count verses that live outside the version", () => {
    const content = [
      "{start_of_verse: V1}",
      "default one",
      "{end_of_verse}",
      "{start_of_verse: V2}",
      "default two",
      "{end_of_verse}",
      "{start_of_version: Alt}",
      "alt body",
    ].join("\n");
    assert.equal(countVersesInScope(content, content.indexOf("alt body")), 0);
    assert.equal(countVersesInScope(content, 0), 2);
  });

  it("numbers the first verse inside a version as 1 even after default verses", () => {
    const content = [
      "{start_of_verse}",
      "a",
      "{end_of_verse}",
      "{start_of_verse}",
      "b",
      "{end_of_verse}",
      "{start_of_version: Alt}",
      "alt body",
    ].join("\n");
    assert.equal(nextVerseLabel(content, content.indexOf("alt body")), "Verso 1");
  });

  it("numbers later verses inside the same version sequentially", () => {
    const content = [
      "{start_of_version: Alt}",
      "{start_of_verse: Verso 1}",
      "a",
      "{end_of_verse}",
      "cursor",
    ].join("\n");
    assert.equal(nextVerseLabel(content, content.indexOf("cursor")), "Verso 2");
  });

  it("starts each version at 1", () => {
    const content = [
      "{start_of_version: One}",
      "{start_of_verse}",
      "a",
      "{end_of_verse}",
      "{end_of_version}",
      "{start_of_version: Two}",
      "cursor",
    ].join("\n");
    assert.equal(nextVerseLabel(content, content.indexOf("cursor")), "Verso 1");
  });

  it("returns after the document when the offset is out of range", () => {
    assert.equal(countVersesInScope("{start_of_version: Alt}\n{start_of_verse}\nx", 9999), 1);
  });
});

describe("buildSectionWrap", () => {
  it("wraps a verse with start and end directives", () => {
    assert.equal(
      buildSectionWrap("line", "verse", "Verso 3"),
      "{start_of_verse: Verso 3}\nline\n{end_of_verse}",
    );
  });

  it("wraps a chorus with its default label", () => {
    assert.equal(
      buildSectionWrap("line", "chorus"),
      `{start_of_chorus: ${SECTION_LABELS.chorus.defaultLabel}}\nline\n{end_of_chorus}`,
    );
  });

  it("wraps a bridge with a custom label", () => {
    assert.equal(
      buildSectionWrap("line", "bridge", "Ponte final"),
      "{start_of_bridge: Ponte final}\nline\n{end_of_bridge}",
    );
  });

  it("preserves selected multi-line text verbatim", () => {
    assert.equal(
      buildSectionWrap("a\nb\nc", "verse", "Verso 1"),
      "{start_of_verse: Verso 1}\na\nb\nc\n{end_of_verse}",
    );
  });
});
