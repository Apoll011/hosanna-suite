// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { explainChordProDirective, getChordProCapabilities } from "../src/parser/capabilities";
import {
  chordProEn,
  chordProEs,
  chordProMessages,
  chordProPt,
  getChordProMessages,
} from "../src/i18n";

describe("ChordPro capability manifest", () => {
  const manifest = getChordProCapabilities();

  it("reports a version, directive list, and feature list", () => {
    assert.equal(manifest.version, "1.7.0");
    assert.equal(manifest.directives.length, 46);
    assert.equal(manifest.features.length, 15);
  });

  it("keeps directive names and feature ids unique", () => {
    assert.equal(
      manifest.directives.length,
      new Set(manifest.directives.map((directive) => directive.name)).size,
    );
    assert.equal(
      manifest.features.length,
      new Set(manifest.features.map((feature) => feature.id)).size,
    );
  });

  it("uses the documented support levels", () => {
    assert.deepEqual(
      [...new Set(manifest.directives.map((directive) => directive.support))].sort(),
      ["formatter-only", "parsed"],
    );
    assert.deepEqual([...new Set(manifest.features.map((feature) => feature.support))].sort(), [
      "implemented",
      "not_implemented",
      "partial",
    ]);
  });

  it("marks Hosanna-specific metadata directives", () => {
    const specific = manifest.directives
      .filter((directive) => directive.hosannaSpecific)
      .map((directive) => directive.name)
      .sort();
    assert.deepEqual(specific, ["duration", "key_note", "song_number", "tags", "youtube"]);
  });

  it("explains directives by canonical name and alias, case-insensitively", () => {
    assert.equal(explainChordProDirective("title")?.name, "title");
    assert.equal(explainChordProDirective("TITLE")?.name, "title");
    assert.equal(explainChordProDirective("t")?.name, "title");
    assert.equal(explainChordProDirective(" k ")?.name, "key");
    assert.equal(explainChordProDirective("time_signature")?.name, "time");
    assert.equal(explainChordProDirective("timesignature")?.name, "time");
    assert.equal(explainChordProDirective("sov_ver")?.name, "start_of_version");
  });

  it("returns undefined for unknown names and empty input", () => {
    assert.equal(explainChordProDirective("nope"), undefined);
    assert.equal(explainChordProDirective(""), undefined);
    assert.equal(explainChordProDirective("x_custom"), undefined);
  });
});

describe("ChordPro i18n messages", () => {
  it("exposes the three supported languages in a keyed map", () => {
    assert.deepEqual(Object.keys(chordProMessages), ["pt", "en", "es"]);
    assert.equal(chordProMessages.pt, chordProPt);
    assert.equal(chordProMessages.en, chordProEn);
    assert.equal(chordProMessages.es, chordProEs);
  });

  it("selects a language by prefix and falls back to Portuguese", () => {
    assert.equal(getChordProMessages(undefined), chordProPt);
    assert.equal(getChordProMessages(""), chordProPt);
    assert.equal(getChordProMessages("pt-BR"), chordProPt);
    assert.equal(getChordProMessages("en-US"), chordProEn);
    assert.equal(getChordProMessages("EN"), chordProEn);
    assert.equal(getChordProMessages("es-ES"), chordProEs);
    assert.equal(getChordProMessages("fr"), chordProPt);
  });

  it("keeps the same keys and value types in every language", () => {
    const ptKeys = Object.keys(chordProPt);
    assert.deepEqual(Object.keys(chordProEn), ptKeys);
    assert.deepEqual(Object.keys(chordProEs), ptKeys);

    for (const key of ptKeys) {
      assert.equal(
        typeof chordProEn[key as keyof typeof chordProEn],
        typeof chordProPt[key as keyof typeof chordProPt],
      );
      assert.equal(
        typeof chordProEs[key as keyof typeof chordProEs],
        typeof chordProPt[key as keyof typeof chordProPt],
      );
    }
  });

  it("produces localized, non-empty strings with interpolated values", () => {
    assert.equal(chordProPt.emptyChord, "Acorde vazio: '[]'.");
    assert.equal(chordProEn.emptyChord, "Empty chord: '[]'.");
    assert.equal(chordProEs.emptyChord, "Acorde vacío: '[]'.");

    assert.equal(chordProEn.unknownChordRoot("H7"), 'Unrecognized chord: "H7".');
    assert.equal(chordProEn.emptyDirectiveValue("title"), "'{title}' requires a non-empty value.");
    assert.equal(
      chordProEs.invalidTempoRange("999"),
      'El valor de tempo debe estar entre 20 y 400 BPM, encontrado "999".',
    );
    assert.equal(
      chordProPt.nestedSection("chorus", "verse", 3),
      "A secção 'chorus' foi aberta dentro de 'verse' (aberta na linha 3) sem fechar a secção anterior.",
    );
  });

  it("does not leak undefined placeholders", () => {
    const visit = (node: unknown) => {
      if (node && typeof node === "object") {
        for (const value of Object.values(node)) visit(value);
        return;
      }
      const text =
        typeof node === "function"
          ? (node as (...args: string[]) => string)(
              ...Array.from({ length: node.length }, (_, index) => String(index + 1)),
            )
          : node;
      assert.equal(typeof text, "string");
      if (typeof text === "string") {
        assert.ok(text.length > 0);
        assert.equal(text.includes("undefined"), false, text);
      }
    };
    for (const messages of [chordProPt, chordProEn, chordProEs]) {
      visit(messages);
    }
  });
});
