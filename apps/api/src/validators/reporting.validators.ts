// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { assertTimezone, USAGE_CATEGORIES } from "../lib/ccliReporting.js";

const dateSchema = z.iso.date();
const ccliNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{1,10}$/, "CCLI number must contain 1 to 10 digits")
  .nullable()
  .optional();

export const usageCategorySchema = z.enum(USAGE_CATEGORIES);

export const reportingSettingsSchema = z.object({
  territory: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "territory must be an ISO 3166-1 alpha-2 code")
    .describe("ISO 3166-1 alpha-2 territory"),
  timezone: z
    .string()
    .trim()
    .min(1)
    .refine((value) => {
      try {
        assertTimezone(value);
        return true;
      } catch {
        return false;
      }
    }, "Unknown IANA timezone"),
  enabledCategories: z.array(usageCategorySchema).min(1).max(USAGE_CATEGORIES.length),
  ccliAccountReference: z.string().trim().max(120).nullable().optional(),
});

export const reportingPeriodQuerySchema = z
  .object({
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
    categories: z.string().trim().optional(),
  })
  .refine((value) => Boolean(value.month) || (Boolean(value.from) && Boolean(value.to)), {
    message: "Provide month=yyyy-mm or both from and to.",
  })
  .refine((value) => !(value.month && (value.from || value.to)), {
    message: "Use either month or from/to, not both.",
  });

export const confirmServiceUsageSchema = z.object({
  categories: z
    .array(usageCategorySchema)
    .min(1)
    .default(["church_copyright"])
    .describe("Service-confirmable categories: church_copyright and/or streaming"),
});

export const createManualUsageSchema = z
  .object({
    songId: z.string().uuid().nullable().optional(),
    usageCategory: usageCategorySchema,
    occurredOn: dateSchema,
    quantity: z.number().int().min(1).max(1000).default(1),
    songTitle: z.string().trim().min(1).max(300).optional(),
    songAuthors: z.string().trim().max(300).nullable().optional(),
    ccliSongNumber: ccliNumberSchema,
    reference: z.string().trim().max(500).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((value) => Boolean(value.songId) || Boolean(value.songTitle), {
    message: "Provide songId or songTitle.",
  });

export const updateManualUsageSchema = z.object({
  usageCategory: usageCategorySchema.optional(),
  occurredOn: dateSchema.optional(),
  quantity: z.number().int().min(1).max(1000).optional(),
  songTitle: z.string().trim().min(1).max(300).optional(),
  songAuthors: z.string().trim().max(300).nullable().optional(),
  ccliSongNumber: ccliNumberSchema,
  reference: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const exportReportSchema = z.object({
  from: dateSchema,
  to: dateSchema,
  categories: z.array(usageCategorySchema).min(1).optional(),
  format: z.enum(["csv"]).default("csv"),
});
