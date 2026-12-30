/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export interface BibleVersion {
  code: string;
  name: string;
  available: boolean;
  language?: string;
  lang?: string;
}

export interface BibleBook {
  name: string;
  chapters: number;
  verses: number;
}

export interface BibleVerse {
  verse: number;
  text: string;
  index: number;
}

export interface BibleChapter {
  book: string;
  chapter: number;
  verses: BibleVerse[];
  totalVerses: number;
  reference: string;
  version: string;
}

export interface BibleBooksData {
  books: BibleBook[];
  totalBooks: number;
  totalVerses: number;
  version: string;
}

export interface BibleApiMetadata {
  requestId?: string;
  timestamp?: string;
  usage?: {
    count: number;
    lastUsed: string;
  };
}

export interface BibleApiResponse<T> {
  success: boolean;
  data: T;
  metadata?: BibleApiMetadata;
}

export interface ParsedBibleReference {
  book: string;
  chapter: number;
  verses: number[] | null;
}

export interface ParsedBibleQuery {
  references: ParsedBibleReference[];
}
