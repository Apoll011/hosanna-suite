/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { formatVerseRanges } from "./referenceParser";
import type { BibleChapter, BibleVerse, ParsedBibleReference } from "./types";

export interface ChapterKey {
  book: string;
  chapter: number;
}

export function chapterKey(book: string, chapter: number): string {
  return `${book}\u0000${chapter}`;
}

export function uniqueChapters(references: readonly ParsedBibleReference[]): ChapterKey[] {
  const seen = new Set<string>();
  const chapters: ChapterKey[] = [];
  for (const reference of references) {
    const key = chapterKey(reference.book, reference.chapter);
    if (seen.has(key)) continue;
    seen.add(key);
    chapters.push({ book: reference.book, chapter: reference.chapter });
  }
  return chapters;
}

export type ResolveVersesResult =
  { ok: true; verses: BibleVerse[] } | { ok: false; missingVerses: number[] };

export function resolveReferenceVerses(
  reference: Pick<ParsedBibleReference, "verses">,
  chapter: BibleChapter,
): ResolveVersesResult {
  if (reference.verses === null) {
    return { ok: true, verses: [...chapter.verses] };
  }
  const byNumber = new Map(chapter.verses.map((verse) => [verse.verse, verse]));
  const missingVerses = reference.verses.filter((number) => !byNumber.has(number));
  if (missingVerses.length > 0) {
    return { ok: false, missingVerses };
  }
  return {
    ok: true,
    verses: reference.verses.flatMap((number) => {
      const verse = byNumber.get(number);
      return verse ? [verse] : [];
    }),
  };
}

export function splitSelectionRuns(verses: readonly number[]): number[][] {
  const sorted = [...new Set(verses)].sort((a, b) => a - b);
  const runs: number[][] = [];
  for (const verse of sorted) {
    const current = runs[runs.length - 1];
    if (current && verse === current[current.length - 1] + 1) {
      current.push(verse);
    } else {
      runs.push([verse]);
    }
  }
  return runs;
}

export function formatVersionLabel(version: { code: string; name: string }): string {
  return `${version.name} (${version.code.toUpperCase()})`;
}

export function formatVersionCode(code: string): string {
  return code.toUpperCase();
}

export interface BiblePassageSelectionItem {
  book: string;
  chapter: number;
  verses: number[] | null;
}

export function formatPassageLabel(
  items: readonly BiblePassageSelectionItem[],
  versionCode: string,
): string {
  const labels = items.map((item) => {
    if (item.verses === null || item.verses.length === 0) {
      return `${item.book} ${item.chapter}`;
    }
    return `${item.book} ${item.chapter}:${formatVerseRanges(item.verses)}`;
  });
  return `${labels.join("; ")} (${formatVersionCode(versionCode)})`;
}

export interface BiblePassageContentItem {
  verses: BibleVerse[];
}

function cleanVerseText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function buildPassageContent(items: readonly BiblePassageContentItem[]): string {
  return items
    .map((item) =>
      item.verses.map((verse) => `${verse.verse} ${cleanVerseText(verse.text)}`).join("\n"),
    )
    .filter(Boolean)
    .join("\n\n");
}
