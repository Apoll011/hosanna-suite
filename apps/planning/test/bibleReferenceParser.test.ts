import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CANONICAL_BOOKS,
  buildBibleCatalog,
  getBookSuggestions,
} from "../src/lib/bible/bookCatalog";
import {
  formatBibleReference,
  formatVerseRanges,
  parseBibleQuery,
  parseBibleReference,
} from "../src/lib/bible/referenceParser";
import {
  buildPassageContent,
  formatPassageLabel,
  resolveReferenceVerses,
  splitSelectionRuns,
  uniqueChapters,
} from "../src/lib/bible/passageModel";
import type { BibleBook, ParsedBibleReference } from "../src/lib/bible/types";

const CHAPTER_COUNTS = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5,
  48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6,
  4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22,
];

const TEST_BOOKS: BibleBook[] = CANONICAL_BOOKS.map((book, index) => ({
  name: book.pt,
  chapters: CHAPTER_COUNTS[index],
  verses: 100,
}));

function refs(input: string): ParsedBibleReference[] {
  return parseBibleReference(input, TEST_BOOKS).references;
}

describe("Bible reference parser", () => {
  it("parses a single verse", () => {
    assert.deepEqual(refs("Salmos 34:1"), [{ book: "Salmos", chapter: 34, verses: [1] }]);
  });

  it("parses an entire chapter", () => {
    assert.deepEqual(refs("Salmos 34"), [{ book: "Salmos", chapter: 34, verses: null }]);
  });

  it("parses a verse range", () => {
    assert.deepEqual(refs("Salmos 34:4-8"), [
      { book: "Salmos", chapter: 34, verses: [4, 5, 6, 7, 8] },
    ]);
  });

  it("parses non-consecutive verses with conjunction", () => {
    assert.deepEqual(refs("Salmos 34:4 e 6"), [{ book: "Salmos", chapter: 34, verses: [4, 6] }]);
  });

  it("parses multiple ranges", () => {
    assert.deepEqual(refs("Salmos 34:4,6,13-15"), [
      { book: "Salmos", chapter: 34, verses: [4, 6, 13, 14, 15] },
    ]);
  });

  it("parses shorthand notation", () => {
    assert.deepEqual(refs("Salmos 34 4 5 6 13 14 15"), [
      { book: "Salmos", chapter: 34, verses: [4, 5, 6, 13, 14, 15] },
    ]);
  });

  it("parses multiple chapters of the same book", () => {
    assert.deepEqual(refs("Salmos 34:4-6 e 119:5"), [
      { book: "Salmos", chapter: 34, verses: [4, 5, 6] },
      { book: "Salmos", chapter: 119, verses: [5] },
    ]);
  });

  it("parses combined shorthand with a second chapter", () => {
    assert.deepEqual(refs("Salmos 34 4 5 6 13 14 15 e 119:5"), [
      { book: "Salmos", chapter: 34, verses: [4, 5, 6, 13, 14, 15] },
      { book: "Salmos", chapter: 119, verses: [5] },
    ]);
  });

  it("parses the additional required examples", () => {
    assert.deepEqual(refs("João 3:16-17,21"), [{ book: "João", chapter: 3, verses: [16, 17, 21] }]);
    assert.deepEqual(refs("Romanos 8:28 e 30"), [
      { book: "Romanos", chapter: 8, verses: [28, 30] },
    ]);
    assert.deepEqual(refs("1 Coríntios 13"), [{ book: "1 Coríntios", chapter: 13, verses: null }]);
    assert.deepEqual(refs("1 João 4:7-12"), [
      { book: "1 João", chapter: 4, verses: [7, 8, 9, 10, 11, 12] },
    ]);
  });

  it("supports English names, abbreviations, and accented or unaccented text", () => {
    assert.deepEqual(refs("Psalm 34:4-8"), [
      { book: "Salmos", chapter: 34, verses: [4, 5, 6, 7, 8] },
    ]);
    assert.deepEqual(refs("John 3:16"), [{ book: "João", chapter: 3, verses: [16] }]);
    assert.deepEqual(refs("Romans 8:28 and 30"), [
      { book: "Romanos", chapter: 8, verses: [28, 30] },
    ]);
    assert.deepEqual(refs("1 Corinthians 13"), [
      { book: "1 Coríntios", chapter: 13, verses: null },
    ]);
    assert.deepEqual(refs("Joao 3:16"), [{ book: "João", chapter: 3, verses: [16] }]);
    assert.deepEqual(refs("Gen 1:1"), [{ book: "Gênesis", chapter: 1, verses: [1] }]);
    assert.deepEqual(refs("Second Samuel 7:1"), [{ book: "2 Samuel", chapter: 7, verses: [1] }]);
    assert.deepEqual(refs("Song of Solomon 2"), [{ book: "Cantares", chapter: 2, verses: null }]);
  });

  it("parses multiple books with conjunctions and semicolons", () => {
    assert.deepEqual(refs("Salmos 34:1 e João 3:16"), [
      { book: "Salmos", chapter: 34, verses: [1] },
      { book: "João", chapter: 3, verses: [16] },
    ]);
    assert.deepEqual(refs("Salmos 34:4-6; 119:5"), [
      { book: "Salmos", chapter: 34, verses: [4, 5, 6] },
      { book: "Salmos", chapter: 119, verses: [5] },
    ]);
    assert.deepEqual(refs("Salmos 34, João 3:16"), [
      { book: "Salmos", chapter: 34, verses: null },
      { book: "João", chapter: 3, verses: [16] },
    ]);
  });

  it("distinguishes whole chapters from verse references", () => {
    assert.deepEqual(refs("Salmos 34"), [{ book: "Salmos", chapter: 34, verses: null }]);
    assert.deepEqual(refs("Salmos 34:4"), [{ book: "Salmos", chapter: 34, verses: [4] }]);
  });

  it("uses the canonical API catalogue by index even when API names differ", () => {
    const apiBooks = TEST_BOOKS.map((book, index) =>
      index === 1 ? { ...book, name: "ÊX" } : index === 17 ? { ...book, name: "JÓ" } : book,
    );
    const result = parseBibleReference("Êxodo 2:1 e Jó 1:2", apiBooks);
    assert.deepEqual(result.references, [
      { book: "ÊX", chapter: 2, verses: [1] },
      { book: "JÓ", chapter: 1, verses: [2] },
    ]);
  });

  it("reports invalid, malformed, and out-of-bound references", () => {
    const cases: Array<[string, string]> = [
      ["", "empty"],
      ["   ", "empty"],
      ["Livro Desconhecido 1:1", "unknown_book"],
      ["Salmos", "invalid_syntax"],
      ["Salmos 0", "invalid_chapter"],
      ["Salmos 151", "invalid_chapter"],
      ["Salmos 34:0", "invalid_verse"],
      ["Salmos 34:8-4", "invalid_range"],
      ["Salmos 34:", "invalid_syntax"],
      ["Salmos 34:4-", "invalid_syntax"],
      ["Salmos 34:4 6", "invalid_syntax"],
      ["Salmos 34 @", "invalid_syntax"],
      ["Salmos 34,", "invalid_syntax"],
    ];

    for (const [input, expectedCode] of cases) {
      const result = parseBibleQuery(input, TEST_BOOKS);
      assert.equal(result.ok, false, `expected ${JSON.stringify(input)} to fail`);
      if (!result.ok) assert.equal(result.error.code, expectedCode, input);
    }
  });

  it("formats verse ranges and references", () => {
    assert.equal(formatVerseRanges([4, 5, 6, 13, 14, 15]), "4-6,13-15");
    assert.equal(formatVerseRanges([1]), "1");
    assert.equal(
      formatBibleReference({ book: "Salmos", chapter: 34, verses: [4, 5, 6] }),
      "Salmos 34:4-6",
    );
    assert.equal(formatBibleReference({ book: "Salmos", chapter: 34, verses: null }), "Salmos 34");
  });

  it("suggests books from canonical names and aliases", () => {
    const catalog = buildBibleCatalog(TEST_BOOKS);
    assert.deepEqual(
      getBookSuggestions("Sal", catalog).map((book) => book.name),
      ["Salmos"],
    );
    assert.ok(getBookSuggestions("1 Cor", catalog).some((book) => book.name === "1 Coríntios"));
    assert.deepEqual(getBookSuggestions("Salmos 34", catalog), []);
  });
});

describe("Bible passage model", () => {
  const chapter = {
    book: "Salmos",
    chapter: 34,
    verses: [
      { verse: 1, text: "Um", index: 1 },
      { verse: 2, text: "Dois", index: 2 },
      { verse: 3, text: "Três", index: 3 },
    ],
    totalVerses: 3,
    reference: "Salmos 34",
    version: "ara",
  };

  it("deduplicates chapter fetches in original reference order", () => {
    const chapters = uniqueChapters([
      { book: "Salmos", chapter: 34, verses: [4] },
      { book: "João", chapter: 3, verses: [16] },
      { book: "Salmos", chapter: 34, verses: [6] },
    ]);
    assert.deepEqual(chapters, [
      { book: "Salmos", chapter: 34 },
      { book: "João", chapter: 3 },
    ]);
  });

  it("resolves whole chapters and requested verses and reports missing verses", () => {
    const whole = resolveReferenceVerses({ verses: null }, chapter);
    assert.equal(whole.ok, true);
    if (whole.ok) assert.equal(whole.verses.length, 3);

    const subset = resolveReferenceVerses({ verses: [1, 3] }, chapter);
    assert.equal(subset.ok, true);
    if (subset.ok)
      assert.deepEqual(
        subset.verses.map((verse) => verse.verse),
        [1, 3],
      );

    const missing = resolveReferenceVerses({ verses: [1, 9] }, chapter);
    assert.deepEqual(missing, { ok: false, missingVerses: [9] });
  });

  it("splits selections into contiguous runs and formats labels", () => {
    assert.deepEqual(splitSelectionRuns([4, 5, 6, 13, 14, 15]), [
      [4, 5, 6],
      [13, 14, 15],
    ]);
    assert.equal(
      formatPassageLabel(
        [
          { book: "Salmos", chapter: 34, verses: [4, 5, 6] },
          { book: "Salmos", chapter: 34, verses: [13, 14, 15] },
          { book: "Salmos", chapter: 119, verses: [5] },
        ],
        "ara",
      ),
      "Salmos 34:4-6; Salmos 34:13-15; Salmos 119:5 (ARA)",
    );
  });

  it("builds ordered plain-text content with verse numbers", () => {
    const content = buildPassageContent([
      { verses: [chapter.verses[0], chapter.verses[1]] },
      { verses: [chapter.verses[2]] },
    ]);
    assert.equal(content, "1 Um\n2 Dois\n\n3 Três");
  });
});
