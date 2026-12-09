import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SearchableSong } from "../src/types";
import { searchSearchableSongs } from "../src/search";

function makeSong(
  overrides: Partial<SearchableSong> & { id: string; title: string },
): SearchableSong {
  return {
    artist: "",
    content: "",
    path: "",
    tags: [],
    folder: "",
    ...overrides,
  };
}

function ids(result: ReturnType<typeof searchSearchableSongs>) {
  return result.matches.map((match) => match.song.id);
}

describe("searchSearchableSongs relevance", () => {
  it("ranks an exact title above a lyric-only match", () => {
    const result = searchSearchableSongs(
      [
        makeSong({
          id: "lyrics",
          title: "How Sweet the Sound",
          artist: "Traditional",
          content: "Amazing grace, how sweet the sound\nThat saved a wretch like me",
        }),
        makeSong({ id: "title", title: "Amazing Grace", artist: "John Newton" }),
      ],
      "Amazing Grace",
    );

    assert.deepEqual(ids(result), ["title", "lyrics"]);
    assert.equal(result.matches[0]?.matchedFields[0], "title");
    assert.ok(result.matches[0]!.score > result.matches[1]!.score);
  });

  it("ranks an artist match above a lyric match", () => {
    const result = searchSearchableSongs(
      [
        makeSong({
          id: "lyrics",
          title: "Wretch Like Me",
          content: "John Newton wrote this hymn about grace",
        }),
        makeSong({ id: "artist", title: "Amazing Grace", artist: "John Newton" }),
      ],
      "John Newton",
    );

    assert.deepEqual(ids(result), ["artist", "lyrics"]);
    assert.ok(result.matches[0]!.matchedFields.includes("artist"));
  });

  it("ranks a title prefix above a later title substring", () => {
    const result = searchSearchableSongs(
      [
        makeSong({ id: "substring", title: "My Amazing Grace" }),
        makeSong({ id: "prefix", title: "Amazing Grace" }),
      ],
      "Amaz",
    );

    assert.deepEqual(ids(result), ["prefix", "substring"]);
  });

  it("matches common typing variations without dropping the title result", () => {
    const result = searchSearchableSongs(
      [makeSong({ id: "title", title: "Amazing Grace" })],
      "Amazin Grace",
    );

    assert.deepEqual(ids(result), ["title"]);
  });

  it("ignores accents, punctuation and casing", () => {
    const result = searchSearchableSongs(
      [makeSong({ id: "accent", title: "Canção Nova", artist: "Padre Jonas" })],
      "cancao, nova",
    );

    assert.deepEqual(ids(result), ["accent"]);
  });

  it("matches title tokens regardless of word order", () => {
    const result = searchSearchableSongs(
      [makeSong({ id: "title", title: "Amazing Grace" })],
      "grace amazing",
    );

    assert.deepEqual(ids(result), ["title"]);
  });

  it("forgives extra stop words and punctuation in the query", () => {
    const result = searchSearchableSongs(
      [makeSong({ id: "title", title: "Até Quando, Oh Senhor" })],
      "Ate quando Senhor",
    );

    assert.deepEqual(ids(result), ["title"]);
  });

  it("forgives one missing word in longer queries but ranks full coverage first", () => {
    const result = searchSearchableSongs(
      [
        makeSong({ id: "partial", title: "Até Quando" }),
        makeSong({ id: "full", title: "Até Quando, Oh Senhor" }),
      ],
      "Ate quando Senhor",
    );

    assert.deepEqual(ids(result), ["full", "partial"]);
  });

  it("does not match when most query words are absent", () => {
    const result = searchSearchableSongs(
      [makeSong({ id: "title", title: "Amazing Grace" })],
      "Grace morning light",
    );

    assert.deepEqual(result.matches, []);
  });

  it("matches CCLI metadata above lyric content", () => {
    const result = searchSearchableSongs(
      [
        makeSong({ id: "lyrics", title: "Number Song", content: "We sing 12345 together" }),
        makeSong({ id: "ccli", title: "Grace Alone", ccli: "12345" }),
      ],
      "12345",
    );

    assert.deepEqual(ids(result), ["ccli", "lyrics"]);
    assert.ok(result.matches[0]!.matchedFields.includes("ccli"));
  });

  it("returns no matches for an unrelated query", () => {
    const result = searchSearchableSongs(
      [makeSong({ id: "title", title: "Amazing Grace" })],
      "zzzz",
    );

    assert.deepEqual(result.matches, []);
  });

  it("is deterministic when candidates have identical relevance", () => {
    const songs = [makeSong({ id: "b", title: "Grace" }), makeSong({ id: "a", title: "Grace" })];

    const first = ids(searchSearchableSongs(songs, "Grace"));
    const second = ids(searchSearchableSongs(songs, "Grace"));

    assert.deepEqual(first, ["a", "b"]);
    assert.deepEqual(second, first);
  });

  it("keeps explicit field filters while scoring the free text", () => {
    const result = searchSearchableSongs(
      [
        makeSong({ id: "title", title: "Grace", key: "G" }),
        makeSong({ id: "other", title: "Holy", key: "G" }),
      ],
      "title:Grace key:G",
    );

    assert.deepEqual(ids(result), ["title"]);
    assert.equal(result.hasFreeText, true);
  });

  it("does not treat filter-only queries as free text", () => {
    const result = searchSearchableSongs(
      [
        makeSong({ id: "g", title: "Holy", key: "G" }),
        makeSong({ id: "d", title: "Grace", key: "D" }),
      ],
      "key:G",
    );

    assert.deepEqual(ids(result), ["g"]);
    assert.equal(result.hasFreeText, false);
  });

  it("returns a lyric snippet for content-only matches", () => {
    const result = searchSearchableSongs(
      [
        makeSong({
          id: "lyrics",
          title: "How Sweet the Sound",
          content: "Twas grace that taught my heart to fear\nAnd grace my fears relieved",
        }),
      ],
      "fears relieved",
    );

    assert.equal(result.matches[0]?.snippet, "And grace my fears relieved");
    assert.ok(result.matches[0]!.matchedFields.includes("content"));
  });
});
