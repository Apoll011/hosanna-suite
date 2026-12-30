/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  buildBibleCatalog,
  normalizeBibleText,
  normalizeBookKey,
  type BibleCatalog,
} from "./bookCatalog";
import type { BibleBook, ParsedBibleQuery, ParsedBibleReference } from "./types";

export type BibleParseErrorCode =
  | "empty"
  | "unknown_book"
  | "invalid_chapter"
  | "invalid_verse"
  | "invalid_range"
  | "invalid_syntax";

export interface BibleParseError {
  code: BibleParseErrorCode;
  message: string;
  details?: Record<string, string | number>;
}

export type BibleParseResult =
  { ok: true; query: ParsedBibleQuery } | { ok: false; error: BibleParseError };

type Token =
  | { type: "number"; value: number; raw: string }
  | { type: "word"; value: string; raw: string }
  | { type: "colon" | "dash" | "comma" | "semi" | "amp"; raw: string };

class ReferenceParseError extends Error {
  constructor(readonly error: BibleParseError) {
    super(error.message);
    this.name = "ReferenceParseError";
  }
}

function parseError(
  code: BibleParseErrorCode,
  message: string,
  details?: Record<string, string | number>,
): ReferenceParseError {
  return new ReferenceParseError({ code, message, details });
}

function tokenize(input: string): Token[] {
  const normalized = input.normalize("NFC").replace(/[–—−]/g, "-");
  const pattern = /\d+|[\p{L}]+|[:,-]|[;&]/gu;
  const tokens: Token[] = [];
  let lastIndex = 0;

  for (const match of normalized.matchAll(pattern)) {
    const gap = normalized.slice(lastIndex, match.index);
    if (gap.replace(/[\s.]/g, "")) {
      throw parseError("invalid_syntax", `Unexpected character near "${gap.trim()}".`);
    }
    const raw = match[0];
    if (/^\d+$/.test(raw)) {
      tokens.push({ type: "number", value: Number(raw), raw });
    } else if (/^[\p{L}]+$/u.test(raw)) {
      tokens.push({ type: "word", value: normalizeBibleText(raw), raw });
    } else if (raw === ":") {
      tokens.push({ type: "colon", raw });
    } else if (raw === "-") {
      tokens.push({ type: "dash", raw });
    } else if (raw === ",") {
      tokens.push({ type: "comma", raw });
    } else if (raw === ";") {
      tokens.push({ type: "semi", raw });
    } else if (raw === "&") {
      tokens.push({ type: "amp", raw });
    }
    lastIndex = match.index + raw.length;
  }

  const trailing = normalized.slice(lastIndex);
  if (trailing.replace(/[\s.]/g, "")) {
    throw parseError("invalid_syntax", `Unexpected character near "${trailing.trim()}".`);
  }

  return tokens;
}

function isSeparator(token: Token | undefined): boolean {
  if (!token) return false;
  if (token.type === "comma" || token.type === "semi" || token.type === "amp") return true;
  return token.type === "word" && (token.value === "e" || token.value === "and");
}

function sortUniqueVerses(verses: number[]): number[] {
  return [...new Set(verses)].sort((a, b) => a - b);
}

interface BookMatch {
  book: BibleBook;
  length: number;
}

function matchBookAt(tokens: Token[], start: number, catalog: BibleCatalog): BookMatch | null {
  const maxLength = Math.min(4, tokens.length - start);
  for (let length = maxLength; length >= 1; length -= 1) {
    let valid = true;
    const parts: string[] = [];
    for (let offset = 0; offset < length; offset += 1) {
      const token = tokens[start + offset];
      if (!token || (token.type !== "word" && token.type !== "number")) {
        valid = false;
        break;
      }
      parts.push(token.raw);
    }
    if (!valid) continue;
    const key = normalizeBookKey(parts.join(" "));
    const book = catalog.byKey.get(key);
    if (book) return { book, length };
  }
  return null;
}

class ReferenceParser {
  private readonly tokens: Token[];
  private pos = 0;
  private readonly catalog: BibleCatalog;
  private readonly references: ParsedBibleReference[] = [];

  constructor(tokens: Token[], catalog: BibleCatalog) {
    this.tokens = tokens;
    this.catalog = catalog;
  }

  get result(): ParsedBibleQuery {
    return { references: this.references };
  }

  private peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  private expectNumber(message: string): Token & { type: "number" } {
    const token = this.peek();
    if (!token || token.type !== "number") {
      throw parseError("invalid_syntax", message);
    }
    return token;
  }

  private parseVerseItem(book: BibleBook, chapter: number): number[] {
    const startToken = this.expectNumber("Expected a verse number.");
    const start = startToken.value;
    if (start < 1) {
      throw parseError("invalid_verse", "Verse numbers must be greater than zero.", {
        book: book.name,
        chapter,
        verse: start,
      });
    }
    if (start > 999) {
      throw parseError("invalid_verse", "Verse number is out of range.", {
        book: book.name,
        chapter,
        verse: start,
      });
    }
    this.pos += 1;

    let end = start;
    if (this.peek()?.type === "dash") {
      this.pos += 1;
      const endToken = this.expectNumber("Expected an end verse after the dash.");
      end = endToken.value;
      if (end < 1) {
        throw parseError("invalid_verse", "Verse numbers must be greater than zero.", {
          book: book.name,
          chapter,
          verse: end,
        });
      }
      if (end > 999) {
        throw parseError("invalid_verse", "Verse number is out of range.", {
          book: book.name,
          chapter,
          verse: end,
        });
      }
      if (end < start) {
        throw parseError(
          "invalid_range",
          "The end verse must be greater than or equal to the start verse.",
          { book: book.name, chapter, start, end },
        );
      }
      this.pos += 1;
    }

    const verses: number[] = [];
    for (let verse = start; verse <= end; verse += 1) verses.push(verse);
    return verses;
  }

  private lookaheadAfterSeparators() {
    let index = this.pos;
    while (index < this.tokens.length && isSeparator(this.tokens[index])) {
      index += 1;
    }
    if (index >= this.tokens.length) {
      return { atEnd: true, index, isBook: false, isNewChapter: false, isNumber: false };
    }
    const token = this.tokens[index];
    if (token?.type === "number") {
      return {
        atEnd: false,
        index,
        isBook: false,
        isNewChapter: this.tokens[index + 1]?.type === "colon",
        isNumber: true,
      };
    }
    const book = matchBookAt(this.tokens, index, this.catalog);
    return {
      atEnd: false,
      index,
      isBook: Boolean(book),
      isNewChapter: false,
      isNumber: false,
    };
  }

  private parseVerseList(book: BibleBook, chapter: number): number[] {
    const verses: number[] = [];
    const first = this.peek();
    if (!first || first.type !== "number") {
      throw parseError("invalid_syntax", "Expected a verse number after the colon.");
    }
    verses.push(...this.parseVerseItem(book, chapter));

    while (this.pos < this.tokens.length) {
      const token = this.peek();
      if (!isSeparator(token)) break;
      const look = this.lookaheadAfterSeparators();
      if (look.isBook || look.isNewChapter) break;
      if (!look.isNumber) {
        if (look.atEnd) {
          throw parseError("invalid_syntax", "Unexpected end of reference after separator.");
        }
        break;
      }
      while (isSeparator(this.peek())) this.pos += 1;
      verses.push(...this.parseVerseItem(book, chapter));
    }

    return verses;
  }

  private parseShorthandVerses(book: BibleBook, chapter: number): number[] {
    const verses: number[] = [];
    if (this.peek()?.type !== "number") {
      throw parseError("invalid_syntax", "Expected a verse number.");
    }
    verses.push(...this.parseVerseItem(book, chapter));

    while (this.pos < this.tokens.length) {
      const token = this.peek();
      if (!token) break;
      if (token.type === "number") {
        verses.push(...this.parseVerseItem(book, chapter));
        continue;
      }
      if (!isSeparator(token)) break;
      const look = this.lookaheadAfterSeparators();
      if (look.isBook || look.isNewChapter) break;
      if (!look.isNumber) break;
      while (isSeparator(this.peek())) this.pos += 1;
      verses.push(...this.parseVerseItem(book, chapter));
    }

    return verses;
  }

  private parseChapterSpec(book: BibleBook): ParsedBibleReference {
    const chapterToken = this.expectNumber("Expected a chapter number after the book name.");
    const chapter = chapterToken.value;
    if (chapter < 1 || chapter > book.chapters) {
      throw parseError("invalid_chapter", `${book.name} has ${book.chapters} chapters.`, {
        book: book.name,
        chapters: book.chapters,
        chapter,
      });
    }
    this.pos += 1;

    let verses: number[] | null = null;
    if (this.peek()?.type === "colon") {
      this.pos += 1;
      verses = sortUniqueVerses(this.parseVerseList(book, chapter));
    } else if (this.peek()?.type === "number") {
      verses = sortUniqueVerses(this.parseShorthandVerses(book, chapter));
    } else if (this.peek()?.type === "dash") {
      throw parseError("invalid_syntax", "Chapter ranges are not supported.");
    }

    const reference: ParsedBibleReference = {
      book: book.name,
      chapter,
      verses,
    };
    this.references.push(reference);
    return reference;
  }

  parse(): ParsedBibleQuery {
    const firstToken = this.peek();
    if (!firstToken) {
      throw parseError("empty", "Enter a Bible reference.");
    }
    const firstBook = matchBookAt(this.tokens, 0, this.catalog);
    if (!firstBook) {
      const raw =
        firstToken.type === "number" || firstToken.type === "word"
          ? firstToken.raw
          : firstToken.raw;
      throw parseError("unknown_book", `Book not found: ${raw}`, { book: raw });
    }
    this.pos = firstBook.length;
    let activeBook = firstBook.book;
    let activeReference = this.parseChapterSpec(activeBook);

    while (this.pos < this.tokens.length) {
      const token = this.peek();
      if (!isSeparator(token)) {
        throw parseError("invalid_syntax", `Unexpected token "${token?.raw ?? ""}" in reference.`);
      }
      while (this.pos < this.tokens.length && isSeparator(this.peek())) this.pos += 1;
      if (this.pos >= this.tokens.length) {
        throw parseError("invalid_syntax", "Unexpected end of reference after separator.");
      }

      const nextBook = matchBookAt(this.tokens, this.pos, this.catalog);
      if (nextBook) {
        this.pos += nextBook.length;
        activeBook = nextBook.book;
        activeReference = this.parseChapterSpec(activeBook);
        continue;
      }

      const nextToken = this.peek();
      if (nextToken?.type === "number") {
        const isChapterStart = this.peek(1)?.type === "colon";
        if (isChapterStart) {
          activeReference = this.parseChapterSpec(activeBook);
          continue;
        }
        if (activeReference.verses !== null) {
          const added = this.parseVerseItem(activeBook, activeReference.chapter);
          activeReference.verses = sortUniqueVerses([...activeReference.verses, ...added]);
          continue;
        }
        activeReference = this.parseChapterSpec(activeBook);
        continue;
      }

      throw parseError(
        "invalid_syntax",
        `Unexpected token "${nextToken?.raw ?? ""}" in reference.`,
      );
    }

    return this.result;
  }
}

export function parseBibleQuery(input: string, books: readonly BibleBook[]): BibleParseResult {
  try {
    const tokens = tokenize(input);
    const catalog: BibleCatalog = buildBibleCatalog(books);
    const parser = new ReferenceParser(tokens, catalog);
    return { ok: true, query: parser.parse() };
  } catch (error) {
    if (error instanceof ReferenceParseError) {
      return { ok: false, error: error.error };
    }
    return {
      ok: false,
      error: { code: "invalid_syntax", message: "Could not understand this Bible reference." },
    };
  }
}

export function parseBibleReference(input: string, books: readonly BibleBook[]): ParsedBibleQuery {
  const result = parseBibleQuery(input, books);
  if ("error" in result) throw new Error(result.error.message);
  return result.query;
}

export function formatVerseRanges(verses: number[]): string {
  const sorted = sortUniqueVerses(verses);
  if (sorted.length === 0) return "";
  const parts: string[] = [];
  let start = sorted[0];
  let end = sorted[0];

  for (let index = 1; index < sorted.length; index += 1) {
    const verse = sorted[index];
    if (verse === end + 1) {
      end = verse;
      continue;
    }
    parts.push(start === end ? `${start}` : `${start}-${end}`);
    start = verse;
    end = verse;
  }
  parts.push(start === end ? `${start}` : `${start}-${end}`);
  return parts.join(",");
}

export function formatBibleReference(reference: ParsedBibleReference): string {
  if (reference.verses === null) {
    return `${reference.book} ${reference.chapter}`;
  }
  const ranges = formatVerseRanges(reference.verses);
  return ranges
    ? `${reference.book} ${reference.chapter}:${ranges}`
    : `${reference.book} ${reference.chapter}`;
}
