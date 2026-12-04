// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { concurrencySchema } from "./common.validators.js";

export const responsibilityStrategySchema = z.enum(["manual", "all", "rotate"]);

const poolIdSchema = z.string().trim().min(1);

const strategyConfigSchema = z.record(z.string(), z.unknown()).default({});

const definitionFields = {
  label: z.string().trim().min(1, "label is required").max(80),
  icon: z.string().trim().min(1).max(40).default("mic"),
  color: z.string().trim().min(1).max(40).default("amber"),
  description: z.string().trim().max(2000).nullable().optional(),
  instructions: z.string().trim().max(5000).nullable().optional(),
  teamIds: z.array(poolIdSchema).max(500).default([]),
  memberIds: z.array(poolIdSchema).max(2000).default([]),
  strategy: responsibilityStrategySchema.default("manual"),
  strategyConfig: strategyConfigSchema,
};

export const createResponsibilitySchema = z.object(definitionFields);

export const updateResponsibilitySchema = concurrencySchema.extend({
  label: definitionFields.label.optional(),
  icon: definitionFields.icon.optional(),
  color: definitionFields.color.optional(),
  description: definitionFields.description,
  instructions: definitionFields.instructions,
  teamIds: definitionFields.teamIds.optional(),
  memberIds: definitionFields.memberIds.optional(),
  strategy: definitionFields.strategy.optional(),
  strategyConfig: strategyConfigSchema.optional(),
  archived: z.boolean().optional(),
});

export const reorderResponsibilitiesSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
});

export const listResponsibilitiesQuerySchema = z.object({
  includeArchived: z
    .union([z.string(), z.boolean(), z.undefined()])
    .transform((value) => value === "true" || value === true)
    .pipe(z.boolean())
    .default(false),
});

export type CreateResponsibilityInput = z.infer<typeof createResponsibilitySchema>;
export type UpdateResponsibilityInput = z.infer<typeof updateResponsibilitySchema>;
