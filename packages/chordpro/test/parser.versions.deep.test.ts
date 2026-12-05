// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseChordPro, parseChordProDocument, selectVersion } from "../src/parser/parser";

describe("version blocks — parsing scope", () => {
  it("keeps default content before and after a version out of the variant", () => {
    const song = parseChordPro(
      [
        "{title: Song}",
        "opening line",
        "{start_of_version: Acoustic}",
        "acoustic line",
        "{end_of_version}",
        "closing line",
      ].join("\n"),
    );

    assert.equal(song.sections.length, 2);
    assert.equal(song.variants?.length, 1);
    assert.equal(song.variants?.[0].body.length, 1);
    assert.equal(song.variants?.[0].body[0].lines[0].type, "lyrics");
  });

  it("closes an open default section when a version starts", () => {
    const document = parseChordProDocument(
      "{start_of_verse: Main}\nbefore\n{start_of_version: Alt}\nalt\n{end_of_version}",
    );

    assert.equal(document.default.body.length, 1);
    assert.equal(document.default.body[0].type, "verse");
    assert.equal(document.default.body[0].label, "Main");
    assert.equal(document.variants[0].body.length, 1);
  });

  it("accepts every section kind inside a version", () => {
    const document = parseChordProDocument(
      [
        "{start_of_version: Full}",
        "{start_of_part: Intro}",
        "| [C] |",
        "{end_of_part}",
        "{start_of_verse: V1}",
        "[C]one",
        "{end_of_verse}",
        "{start_of_chorus: C}",
        "[G]two",
        "{end_of_chorus}",
        "{start_of_bridge: B}",
        "[Am]three",
        "{end_of_bridge}",
        "{start_of_tab}",
        "e|--|",
        "{end_of_tab}",
        "{start_of_grid: G}",
        "| [D] | [A] |",
        "{end_of_grid}",
        "{comment: note}",
        "{end_of_version}",
      ].join("\n"),
    );

    assert.deepEqual(
      document.variants[0].body.map((section) => section.type),
      ["part", "verse", "chorus", "bridge", "tab", "grid", "comment"],
    );
    assert.equal(document.errors.length, 0);
  });

  it("commits a section left open at end_of_version", () => {
    const document = parseChordProDocument(
      "{start_of_version: Alt}\n{start_of_verse: V1}\nline\n{end_of_version}",
    );
    assert.equal(document.variants[0].body.length, 1);
    assert.equal(document.variants[0].body[0].label, "V1");
    assert.equal(document.variants[0].body[0].lines.length, 1);
  });

  it("supports the sov_ver / eov_ver aliases", () => {
    const document = parseChordProDocument("{sov_ver: Alt}\nx\n{eov_ver}");
    assert.equal(document.variants.length, 1);
    assert.equal(document.variants[0].id, "alt");
    assert.equal(document.errors.length, 0);
  });

  it("keeps multiple variants independent and ordered", () => {
    const document = parseChordProDocument(
      [
        "{start_of_version: One}",
        "one",
        "{end_of_version}",
        "{start_of_version: Two}",
        "two",
        "{end_of_version}",
        "{start_of_version: Three}",
        "three",
        "{end_of_version}",
      ].join("\n"),
    );
    assert.deepEqual(
      document.variants.map((variant) => variant.id),
      ["one", "two", "three"],
    );
    assert.deepEqual(
      document.variants.map((variant) => variant.body[0].lines[0].segments?.[0].text),
      ["one", "two", "three"],
    );
  });

  it("does not let a later variant body replace an earlier one", () => {
    const document = parseChordProDocument(
      "{start_of_version: A}\na\n{end_of_version}\n{start_of_version: B}\nb\n{end_of_version}",
    );
    assert.notEqual(document.variants[0].body, document.variants[1].body);
    assert.notEqual(document.variants[0].metadata, document.variants[1].metadata);
  });

  it("keeps comment sections created outside a version out of the variant", () => {
    const document = parseChordProDocument(
      "{start_of_version: A}\nx\n{end_of_version}\n{comment: after}",
    );
    assert.equal(document.variants[0].body.length, 1);
    assert.equal(document.default.body.length, 1);
    assert.equal(document.default.body[0].type, "comment");
  });

  it("treats a new_song marker inside a version as variant content", () => {
    const document = parseChordProDocument(
      "{start_of_version: A}\none\n{new_song}\ntwo\n{end_of_version}",
    );
    assert.deepEqual(
      document.variants[0].body.map((section) => section.type),
      ["verse", "new_song", "verse"],
    );
  });

  it("does not inherit a chorus recall from the default body", () => {
    const song = parseChordPro(
      [
        "{start_of_chorus: Default}",
        "[C]chorus",
        "{end_of_chorus}",
        "{start_of_version: Alt}",
        "{chorus}",
        "{end_of_version}",
      ].join("\n"),
    );
    const variant = song.variants?.[0];
    assert.equal(variant?.body[0].type, "chorus");
    assert.equal(variant?.body[0].lines.length, 0);
  });

  it("recalls the previous chorus within the same version", () => {
    const song = parseChordPro(
      [
        "{start_of_version: Alt}",
        "{start_of_chorus: C}",
        "[C]chorus",
        "{end_of_chorus}",
        "{chorus}",
        "{end_of_version}",
      ].join("\n"),
    );
    const body = song.variants?.[0].body ?? [];
    assert.equal(body.length, 2);
    assert.equal(body[1].type, "chorus");
    assert.equal(body[1].lines[0].segments?.[0].text, "chorus");
  });
});

describe("version blocks — metadata", () => {
  const content = [
    "{title: Song}",
    "{artist: Artist}",
    "{key: G}",
    "{capo: 3}",
    "{key_shift: 2}",
    "{tempo: 90}",
    "{start_of_version: Acoustic}",
    "acoustic text",
    "{end_of_version}",
  ].join("\n");

  it("inherits textual metadata from the default version", () => {
    const variant = parseChordProDocument(content).variants[0];
    assert.equal(variant.metadata.title, "Song");
    assert.equal(variant.metadata.artist, "Artist");
    assert.equal(variant.metadata.tempo, "90");
  });

  it("resolves key from the main chart and drops capo / key_shift", () => {
    const variant = parseChordProDocument(content).variants[0];
    assert.equal(variant.metadata.key, "G");
    assert.equal(variant.metadata.capo, undefined);
    assert.equal(variant.metadata.keyShift, undefined);
  });

  it("lets a variant override its own key", () => {
    const variant = parseChordProDocument(
      "{title: Song}\n{key: G}\n{start_of_version: Alt}\n{key: D}\nx\n{end_of_version}",
    ).variants[0];
    assert.equal(variant.metadata.key, "D");
  });

  it("inherits metadata from the previous variant, not from the default", () => {
    const document = parseChordProDocument(
      [
        "{title: Song}",
        "{tempo: 80}",
        "{start_of_version: One}",
        "{artist: One Artist}",
        "one",
        "{end_of_version}",
        "{start_of_version: Two}",
        "two",
        "{end_of_version}",
      ].join("\n"),
    );
    assert.equal(document.variants[1].metadata.artist, "One Artist");
    assert.equal(document.variants[1].metadata.tempo, "80");
  });

  it("does not mutate the default metadata when a variant overrides it", () => {
    const song = parseChordPro(
      [
        "{title: Song}",
        "{artist: Main}",
        "{start_of_version: Alt}",
        "{artist: Alt Artist}",
        "alt",
        "{end_of_version}",
      ].join("\n"),
    );
    assert.equal(song.metadata.artist, "Main");
    assert.equal(song.variants?.[0].metadata.artist, "Alt Artist");
  });

  it("fills a missing title on the variant from the default", () => {
    const variant = parseChordProDocument(
      "{title: Song}\n{start_of_version: Alt}\nx\n{end_of_version}",
    ).variants[0];
    assert.equal(variant.metadata.title, "Song");
  });

  it("falls back to Sem Título when no metadata exists at all", () => {
    const variant = parseChordProDocument("{start_of_version: Alt}\nx\n{end_of_version}")
      .variants[0];
    assert.equal(variant.metadata.title, "Sem Título");
  });

  it("does not leak a later default directive into an earlier variant", () => {
    const document = parseChordProDocument(
      "{start_of_version: Alt}\nx\n{end_of_version}\n{composer: After}",
    );
    assert.equal(document.variants[0].metadata.composer, undefined);
    assert.equal(document.default.metadata.composer, "After");
  });
});

describe("version blocks — errors and selection", () => {
  it("reports a nested version without creating a partial variant", () => {
    const document = parseChordProDocument(
      "{start_of_version: A}\n{start_of_version: B}\nx\n{end_of_version}",
    );
    assert.ok(document.errors.some((error) => error.includes("Nested version")));
    assert.equal(document.variants.length, 1);
  });

  it("reports an empty version name", () => {
    const document = parseChordProDocument("{start_of_version: }\nx\n{end_of_version}");
    assert.ok(document.errors.some((error) => error.includes("Empty version name")));
  });

  it("reports a duplicate slug", () => {
    const document = parseChordProDocument(
      "{start_of_version: Ao Vivo}\nx\n{end_of_version}\n{start_of_version: ao-vivo}\ny\n{end_of_version}",
    );
    assert.ok(document.errors.some((error) => error.includes("Duplicate or invalid")));
    assert.equal(document.variants.length, 1);
  });

  it("rejects the reserved default id", () => {
    const document = parseChordProDocument("{start_of_version: Default}\nx\n{end_of_version}");
    assert.ok(document.errors.some((error) => error.includes("Duplicate or invalid")));
  });

  it("reports an unclosed version at EOF and still returns its body", () => {
    const document = parseChordProDocument("{start_of_version: Alt}\nx");
    assert.ok(document.errors.some((error) => error.includes("File ended while variant")));
    assert.equal(document.variants.length, 1);
    assert.equal(document.variants[0].body.length, 1);
  });

  it("reports end_of_version without a start", () => {
    const document = parseChordProDocument("{end_of_version}\nx");
    assert.ok(document.errors.some((error) => error.includes("without an active version")));
  });

  it("selects the default when the id is unknown or reserved", () => {
    const document = parseChordProDocument("{start_of_version: Alt}\nx\n{end_of_version}");
    assert.equal(selectVersion(document, "nope").id, "default");
    assert.equal(selectVersion(document, "default").id, "default");
    assert.equal(selectVersion(document, "alt").id, "alt");
  });

  it("keeps variant ids stable across accented names", () => {
    const document = parseChordProDocument(
      "{start_of_version: Versão Acústica}\nx\n{end_of_version}",
    );
    assert.equal(document.variants[0].id, "versao-acustica");
  });
});
