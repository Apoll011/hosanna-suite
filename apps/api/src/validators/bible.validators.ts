// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";

export const bibleVersionQuerySchema = z.object({
  version: z
    .string()
    .trim()
    .min(1, "A Bible translation version is required.")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid Bible translation version."),
});

export const bibleChapterParamsSchema = z.object({
  book: z.string().trim().min(1).max(120),
  chapter: z.coerce.number().int().min(1).max(999),
});

export const bibleVersionSchema = z.object({
  code: z.string(),
  name: z.string(),
  available: z.boolean(),
});

export const bibleBookSchema = z.object({
  name: z.string(),
  chapters: z.number().int().min(1),
  verses: z.number().int().min(1),
});

export const bibleVerseSchema = z.object({
  verse: z.number().int().min(1),
  text: z.string(),
  index: z.number().int(),
});

export const bibleChapterSchema = z.object({
  book: z.string(),
  chapter: z.number().int().min(1),
  verses: z.array(bibleVerseSchema),
  totalVerses: z.number().int().min(0),
  reference: z.string(),
  version: z.string(),
});

export const bibleMetadataSchema = z.object({
  requestId: z.string().optional(),
  timestamp: z.string().optional(),
  usage: z
    .object({
      count: z.number(),
      lastUsed: z.string(),
    })
    .optional(),
});

export const bibleVersionsDataSchema = z.object({
  versions: z.array(bibleVersionSchema),
});

export const bibleBooksDataSchema = z.object({
  books: z.array(bibleBookSchema),
  totalBooks: z.number().int(),
  totalVerses: z.number().int(),
  version: z.string(),
});

export const bibleVersionsResponseSchema = z.object({
  success: z.literal(true),
  data: bibleVersionsDataSchema,
  metadata: bibleMetadataSchema.optional(),
});

export const bibleBooksResponseSchema = z.object({
  success: z.literal(true),
  data: bibleBooksDataSchema,
  metadata: bibleMetadataSchema.optional(),
});

export const bibleChapterResponseSchema = z.object({
  success: z.literal(true),
  data: bibleChapterSchema,
  metadata: bibleMetadataSchema.optional(),
});

export type BibleVersionQuery = z.infer<typeof bibleVersionQuerySchema>;
export type BibleChapterParams = z.infer<typeof bibleChapterParamsSchema>;
