// SPDX-License-Identifier: AGPL-3.0-only
import type { z } from "zod";
import { env } from "../config/env.js";
import {
  bibleBooksResponseSchema,
  bibleChapterResponseSchema,
  bibleVersionsResponseSchema,
} from "../validators/bible.validators.js";

export const PLVICTOR_BIBLE_BASE_URL = "https://plvictor.com/api/bible";

export interface BibleVersion {
  code: string;
  name: string;
  available: boolean;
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

export type BibleServiceErrorCode =
  | "not_configured"
  | "timeout"
  | "aborted"
  | "not_found"
  | "invalid_request"
  | "unavailable"
  | "invalid_response";

export class BibleServiceError extends Error {
  constructor(
    public readonly code: BibleServiceErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "BibleServiceError";
  }
}

const VERSIONS_TTL_MS = 30 * 60 * 1000;
const BOOKS_TTL_MS = 30 * 60 * 1000;
const CHAPTER_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

type CacheEntry = { expiresAt: number; value: unknown };

export interface PlvictorBibleClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => number;
}

export class PlvictorBibleClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly now: () => number;
  private readonly cache = new Map<string, CacheEntry>();

  constructor(options: PlvictorBibleClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? PLVICTOR_BIBLE_BASE_URL;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.now = options.now ?? Date.now;
  }

  listVersions(
    options: { signal?: AbortSignal } = {},
  ): Promise<BibleApiResponse<{ versions: BibleVersion[] }>> {
    return this.request("/versions", bibleVersionsResponseSchema, {
      signal: options.signal,
      cacheKey: "versions",
      ttlMs: VERSIONS_TTL_MS,
    });
  }

  listBooks(
    version: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<BibleApiResponse<BibleBooksData>> {
    const query = new URLSearchParams({ version });
    return this.request(`/books?${query.toString()}`, bibleBooksResponseSchema, {
      signal: options.signal,
      cacheKey: `books:${version}`,
      ttlMs: BOOKS_TTL_MS,
    });
  }

  getChapter(
    book: string,
    chapter: number,
    version: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<BibleApiResponse<BibleChapter>> {
    const query = new URLSearchParams({ version });
    const path = `/books/${encodeURIComponent(book)}/chapters/${chapter}?${query.toString()}`;
    return this.request(path, bibleChapterResponseSchema, {
      signal: options.signal,
      cacheKey: `chapter:${version}:${book}:${chapter}`,
      ttlMs: CHAPTER_TTL_MS,
    });
  }

  async getVerse(
    book: string,
    chapter: number,
    verse: number,
    version: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<BibleApiResponse<BibleVerse>> {
    const response = await this.getChapter(book, chapter, version, options);
    const found = response.data.verses.find((entry) => entry.verse === verse);
    if (!found) {
      throw new BibleServiceError(
        "not_found",
        `Verse ${verse} was not found in ${book} ${chapter}.`,
        404,
      );
    }
    return {
      success: true,
      data: found,
      ...(response.metadata ? { metadata: response.metadata } : {}),
    };
  }

  private cacheGet<T>(key: string): BibleApiResponse<T> | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value as BibleApiResponse<T>;
  }

  private cacheSet<T>(key: string, value: BibleApiResponse<T>, ttlMs: number): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { expiresAt: this.now() + ttlMs, value });
  }

  private async request<T>(
    path: string,
    responseSchema: z.ZodType<BibleApiResponse<T>>,
    options: { signal?: AbortSignal; cacheKey?: string; ttlMs?: number },
  ): Promise<BibleApiResponse<T>> {
    if (!this.apiKey) {
      throw new BibleServiceError("not_configured", "Bible service is not configured.");
    }
    if (options.cacheKey) {
      const cached = this.cacheGet<T>(options.cacheKey);
      if (cached) return cached;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 404) {
          throw new BibleServiceError("not_found", "Bible passage not found.", 404);
        }
        if (response.status === 400) {
          throw new BibleServiceError("invalid_request", "Bible reference was rejected.", 400);
        }
        throw new BibleServiceError(
          "unavailable",
          `Bible service responded with status ${response.status}.`,
          response.status,
        );
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new BibleServiceError("invalid_response", "Bible service returned invalid JSON.");
      }

      const parsed = responseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new BibleServiceError(
          "invalid_response",
          "Bible service returned an invalid response.",
        );
      }

      if (options.cacheKey) {
        this.cacheSet(options.cacheKey, parsed.data, options.ttlMs ?? VERSIONS_TTL_MS);
      }
      return parsed.data;
    } catch (error) {
      if (error instanceof BibleServiceError) throw error;
      if (timedOut) {
        throw new BibleServiceError("timeout", "Bible service timed out.");
      }
      if (externalSignal?.aborted) {
        throw new BibleServiceError("aborted", "Bible request was cancelled.");
      }
      throw new BibleServiceError("unavailable", "Could not reach the Bible service.");
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }
}

let defaultClient: PlvictorBibleClient | null = null;
let defaultClientKey: string | null = null;

export function getPlvictorBibleClient(): PlvictorBibleClient {
  const apiKey = env.plvictorBibleApiKey;
  if (!apiKey) {
    throw new BibleServiceError("not_configured", "Bible service is not configured.");
  }
  if (!defaultClient || defaultClientKey !== apiKey) {
    defaultClient = new PlvictorBibleClient({ apiKey });
    defaultClientKey = apiKey;
  }
  return defaultClient;
}
