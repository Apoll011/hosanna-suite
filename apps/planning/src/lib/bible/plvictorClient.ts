/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ApiError, getApiClient } from "@hosanna/workspace-data/api";
import { z } from "zod";
import type {
  BibleApiResponse,
  BibleBooksData,
  BibleChapter,
  BibleVerse,
  BibleVersion,
} from "./types";

const metadataSchema = z.object({
  requestId: z.string().optional(),
  timestamp: z.string().optional(),
  usage: z
    .object({
      count: z.number(),
      lastUsed: z.string(),
    })
    .optional(),
});

const versionSchema = z.object({
  code: z.string(),
  name: z.string(),
  available: z.boolean(),
});

const bookSchema = z.object({
  name: z.string(),
  chapters: z.number().int().min(1),
  verses: z.number().int().min(1),
});

const verseSchema = z.object({
  verse: z.number().int().min(1),
  text: z.string(),
  index: z.number().int(),
});

const chapterSchema = z.object({
  book: z.string(),
  chapter: z.number().int().min(1),
  verses: z.array(verseSchema),
  totalVerses: z.number().int().min(0),
  reference: z.string(),
  version: z.string(),
});

const versionsResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ versions: z.array(versionSchema) }),
  metadata: metadataSchema.optional(),
});

const booksResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    books: z.array(bookSchema),
    totalBooks: z.number().int(),
    totalVerses: z.number().int(),
    version: z.string(),
  }),
  metadata: metadataSchema.optional(),
});

const chapterResponseSchema = z.object({
  success: z.literal(true),
  data: chapterSchema,
  metadata: metadataSchema.optional(),
});

export type BibleClientErrorCode =
  | "aborted"
  | "timeout"
  | "network"
  | "not_found"
  | "unauthorized"
  | "unavailable"
  | "invalid_response"
  | "not_configured"
  | "unknown";

export class BibleClientError extends Error {
  constructor(
    public readonly code: BibleClientErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "BibleClientError";
  }
}

const REQUEST_TIMEOUT_MS = 12_000;
const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const cache = new Map<string, CacheEntry>();

export function clearBibleClientCache(): void {
  cache.clear();
}

function cacheGet<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function cacheSet<T>(key: string, value: T): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function mapApiError(error: unknown): BibleClientError {
  if (error instanceof BibleClientError) return error;
  if (error instanceof ApiError) {
    const code = error.code;
    if (error.status === 401) {
      return new BibleClientError("unauthorized", "Authentication required.", 401);
    }
    if (error.status === 404 || code === "BIBLE_NOT_FOUND") {
      return new BibleClientError("not_found", "Bible passage not found.", 404);
    }
    if (code === "BIBLE_NOT_CONFIGURED") {
      return new BibleClientError("not_configured", "Bible service is not configured.", 503);
    }
    if (code === "BIBLE_TIMEOUT") {
      return new BibleClientError("timeout", "Bible request timed out.", error.status);
    }
    if (code === "BIBLE_INVALID_RESPONSE") {
      return new BibleClientError("invalid_response", "Invalid Bible response.", 502);
    }
    if (code === "VALIDATION_ERROR") {
      return new BibleClientError("not_found", "Invalid Bible reference.", error.status);
    }
    if (error.status >= 500) {
      return new BibleClientError("unavailable", "Bible service is unavailable.", error.status);
    }
    if (error.status === 0) {
      return new BibleClientError("network", "Could not reach the Bible service.", 0);
    }
    return new BibleClientError("unavailable", error.message, error.status);
  }
  return new BibleClientError("unknown", "Could not load the Bible passage.");
}

async function requestWithTimeout<T>(
  path: string,
  schema: z.ZodType<BibleApiResponse<T>>,
  options: { signal?: AbortSignal; cacheKey?: string } = {},
): Promise<T> {
  if (options.cacheKey) {
    const cached = cacheGet<T>(options.cacheKey);
    if (cached) return cached;
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const payload = await getApiClient().request<unknown>(path, {
      method: "GET",
      signal: controller.signal,
    });
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw new BibleClientError("invalid_response", "Invalid Bible response.", 502);
    }
    if (options.cacheKey) cacheSet(options.cacheKey, parsed.data.data);
    return parsed.data.data;
  } catch (error) {
    if (timedOut) {
      throw new BibleClientError("timeout", "Bible request timed out.");
    }
    if (externalSignal?.aborted || isAbortError(error)) {
      throw new BibleClientError("aborted", "Bible request was cancelled.");
    }
    throw mapApiError(error);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function listBibleVersions(
  options: { signal?: AbortSignal } = {},
): Promise<BibleVersion[]> {
  const data = await requestWithTimeout("/bible/versions", versionsResponseSchema, {
    signal: options.signal,
    cacheKey: "versions",
  });
  return data.versions.filter((version) => version.available);
}

export async function listBibleBooks(
  version: string,
  options: { signal?: AbortSignal } = {},
): Promise<BibleBooksData> {
  const query = new URLSearchParams({ version });
  return requestWithTimeout(`/bible/books?${query.toString()}`, booksResponseSchema, {
    signal: options.signal,
    cacheKey: `books:${version}`,
  });
}

export async function getBibleChapter(
  book: string,
  chapter: number,
  version: string,
  options: { signal?: AbortSignal } = {},
): Promise<BibleChapter> {
  const query = new URLSearchParams({ version });
  return requestWithTimeout(
    `/bible/books/${encodeURIComponent(book)}/chapters/${chapter}?${query.toString()}`,
    chapterResponseSchema,
    { signal: options.signal, cacheKey: `chapter:${version}:${book}:${chapter}` },
  );
}

export async function getBibleVerse(
  book: string,
  chapter: number,
  verse: number,
  version: string,
  options: { signal?: AbortSignal } = {},
): Promise<BibleVerse> {
  const resolved = await getBibleChapter(book, chapter, version, options);
  const found = resolved.verses.find((entry) => entry.verse === verse);
  if (!found) {
    throw new BibleClientError("not_found", "Bible verse not found.", 404);
  }
  return found;
}
