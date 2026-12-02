// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractVerseText,
  normalizeBookName,
  parsePassageInput,
  sortTranslations,
} from "../src/workspace/services/service-modals/bibleLookup.js";

describe("bibleLookup", () => {
  it("normalizes accented and numbered book names", () => {
    assert.equal(normalizeBookName("Gênesis"), "genesis");
    assert.equal(normalizeBookName("1 Coríntios"), "1corintios");
    assert.equal(normalizeBookName("Segunda Pedro"), "2pedro");
    assert.equal(normalizeBookName("III João"), "3joao");
  });

  it("parses chapter, single verse, and verse range passages", () => {
    assert.deepEqual(parsePassageInput("Salmos 23"), {
      bookId: 19,
      chapter: 23,
      startVerse: undefined,
      endVerse: undefined,
      raw: "Salmos 23",
    });
    assert.deepEqual(parsePassageInput("João 3:16"), {
      bookId: 43,
      chapter: 3,
      startVerse: 16,
      endVerse: 16,
      raw: "João 3:16",
    });
    assert.deepEqual(parsePassageInput("Rm 8:1-4"), {
      bookId: 45,
      chapter: 8,
      startVerse: 1,
      endVerse: 4,
      raw: "Rm 8:1-4",
    });
    assert.equal(parsePassageInput("UnknownBook 1:1"), null);
    assert.equal(parsePassageInput("   "), null);
  });

  it("extracts and cleans verse HTML within the requested range", () => {
    const text = extractVerseText(
      [
        { verse: 1, text: "First&nbsp;verse" },
        { verse: 2, text: "<b>Second</b>   verse" },
        { verse: 3, text: "Third verse" },
      ],
      2,
      3,
    );
    assert.equal(text, "2 Second verse\n3 Third verse");
  });

  it("places priority translations first and sorts the rest alphabetically", () => {
    const sorted = sortTranslations([
      { short_name: "KJV", full_name: "King James Version" },
      { short_name: "NVI", full_name: "Nova Versão Internacional" },
      { short_name: "ARA", full_name: "Almeida Revista e Atualizada" },
      { short_name: "ASV", full_name: "American Standard Version" },
    ]);
    assert.deepEqual(
      sorted.map((t) => t.short_name),
      ["ARA", "NVI", "ASV", "KJV"],
    );
  });
});
