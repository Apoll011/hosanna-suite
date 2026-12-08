// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { concurrencySchema } from "./common.validators.js";

export const responsibilityStrategySchema = z.enum([
  "manual",
  "all",
  "rotate",
  "fixed",
  "periodRotate",
]);

const poolIdSchema = z.string().trim().min(1);

const strategyConfigBaseSchema = z
  .record(z.string(), z.unknown())
  .superRefine((config, context) => {
    if (
      config.avoidTogether !== undefined &&
      (!Array.isArray(config.avoidTogether) ||
        config.avoidTogether.length > 100 ||
        config.avoidTogether.some(
          (pair) =>
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            typeof pair[0] !== "string" ||
            !pair[0].trim() ||
            typeof pair[1] !== "string" ||
            !pair[1].trim() ||
            pair[0] === pair[1],
        ))
    ) {
      context.addIssue({
        code: "custom",
        path: ["avoidTogether"],
        message: "avoidTogether must contain pairs of distinct member ids.",
      });
    }
    if (config.skipUnavailable !== undefined && typeof config.skipUnavailable !== "boolean") {
      context.addIssue({
        code: "custom",
        path: ["skipUnavailable"],
        message: "skipUnavailable must be a boolean.",
      });
    }
  });
const strategyConfigSchema = strategyConfigBaseSchema.default({});
const dateSchema = z.iso.date();
const rulePoolSchema = z.object({
  teamIds: z.array(poolIdSchema).max(500).default([]),
  memberIds: z.array(poolIdSchema).max(2000).default([]),
});
const ruleConditionsSchema = z
  .object({
    weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    eventTypes: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    startsOn: dateSchema.optional(),
    endsOn: dateSchema.optional(),
  })
  .strict()
  .refine(
    (conditions) =>
      !conditions.startsOn || !conditions.endsOn || conditions.startsOn <= conditions.endsOn,
    { message: "startsOn must be before or equal to endsOn." },
  );
const assignmentRuleSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(80),
    conditionType: z.enum(["weekday", "eventType", "dateRange"]),
    conditions: ruleConditionsSchema.default({}),
    pool: rulePoolSchema.optional(),
    strategy: responsibilityStrategySchema,
    strategyConfig: strategyConfigSchema,
  })
  .strict()
  .superRefine((rule, context) => {
    const config = rule.strategyConfig;
    if (rule.conditionType === "weekday" && !rule.conditions.weekdays?.length) {
      context.addIssue({
        code: "custom",
        path: ["conditions", "weekdays"],
        message: "Choose at least one weekday.",
      });
    }
    if (rule.conditionType === "eventType" && !rule.conditions.eventTypes?.length) {
      context.addIssue({
        code: "custom",
        path: ["conditions", "eventTypes"],
        message: "Choose at least one event type.",
      });
    }
    if (
      rule.conditionType === "dateRange" &&
      !rule.conditions.startsOn &&
      !rule.conditions.endsOn
    ) {
      context.addIssue({
        code: "custom",
        path: ["conditions"],
        message: "Set a start or end date.",
      });
    }
    if (
      config.avoidTogether !== undefined &&
      rule.strategy !== "rotate" &&
      rule.strategy !== "all"
    ) {
      context.addIssue({
        code: "custom",
        path: ["strategyConfig", "avoidTogether"],
        message: "avoidTogether must contain pairs of distinct member ids.",
      });
    }
    if (rule.strategy === "rotate") {
      if (
        config.count !== undefined &&
        (!Number.isInteger(config.count) || Number(config.count) < 1 || Number(config.count) > 50)
      ) {
        context.addIssue({
          code: "custom",
          path: ["strategyConfig", "count"],
          message: "count must be an integer from 1 to 50.",
        });
      }
      return;
    }
    if (rule.strategy === "fixed") {
      if (typeof config.memberId !== "string" || !config.memberId.trim()) {
        context.addIssue({
          code: "custom",
          path: ["strategyConfig", "memberId"],
          message: "memberId is required for fixed assignment.",
        });
      }
      return;
    }
    if (rule.strategy === "periodRotate") {
      if (config.period !== "week" && config.period !== "month" && config.period !== "days") {
        context.addIssue({
          code: "custom",
          path: ["strategyConfig", "period"],
          message: "period must be week, month, or days.",
        });
      }
      if (
        typeof config.anchorDate !== "string" ||
        !dateSchema.safeParse(config.anchorDate).success
      ) {
        context.addIssue({
          code: "custom",
          path: ["strategyConfig", "anchorDate"],
          message: "anchorDate must be a calendar date.",
        });
      }
      if (
        !Number.isInteger(config.interval) ||
        Number(config.interval) < 1 ||
        Number(config.interval) > 366
      ) {
        context.addIssue({
          code: "custom",
          path: ["strategyConfig", "interval"],
          message: "interval must be an integer from 1 to 366.",
        });
      }
      if (
        config.sequence !== undefined &&
        (!Array.isArray(config.sequence) ||
          config.sequence.length > 2000 ||
          config.sequence.some((id) => typeof id !== "string" || !id.trim()))
      ) {
        context.addIssue({
          code: "custom",
          path: ["strategyConfig", "sequence"],
          message: "sequence must contain member ids.",
        });
      }
    }
  });
const assignmentRulesSchema = z
  .object({
    version: z.literal(1),
    rules: z.array(assignmentRuleSchema).max(100),
  })
  .strict()
  .superRefine((ruleSet, context) => {
    const ids = new Set<string>();
    ruleSet.rules.forEach((rule, index) => {
      if (ids.has(rule.id)) {
        context.addIssue({
          code: "custom",
          path: ["rules", index, "id"],
          message: "Rule ids must be unique.",
        });
      }
      ids.add(rule.id);
    });
  });

const labelSchema = z.string().trim().min(1, "label is required").max(80);
const iconSchema = z.string().trim().min(1).max(40);
const colorSchema = z.string().trim().min(1).max(40);
const descriptionSchema = z.string().trim().max(2000).nullable().optional();
const instructionsSchema = z.string().trim().max(5000).nullable().optional();
const teamIdsSchema = z.array(poolIdSchema).max(500);
const memberIdsSchema = z.array(poolIdSchema).max(2000);
const incompatibleDefinitionIdsSchema = z
  .array(z.string().trim().min(1))
  .max(200)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "incompatibleDefinitionIds must not contain duplicates.",
  });

const definitionFields = {
  label: labelSchema,
  icon: iconSchema.default("mic"),
  color: colorSchema.default("amber"),
  description: descriptionSchema,
  instructions: instructionsSchema,
  teamIds: teamIdsSchema.default([]),
  memberIds: memberIdsSchema.default([]),
  strategy: responsibilityStrategySchema.default("manual"),
  strategyConfig: strategyConfigSchema,
  assignmentRules: assignmentRulesSchema.optional(),
  incompatibleDefinitionIds: incompatibleDefinitionIdsSchema.default([]),
};

export const createResponsibilitySchema = z.object(definitionFields);

export const updateResponsibilitySchema = concurrencySchema.extend({
  label: labelSchema.optional(),
  icon: iconSchema.optional(),
  color: colorSchema.optional(),
  description: descriptionSchema,
  instructions: instructionsSchema,
  teamIds: teamIdsSchema.optional(),
  memberIds: memberIdsSchema.optional(),
  strategy: responsibilityStrategySchema.optional(),
  strategyConfig: strategyConfigBaseSchema.optional(),
  assignmentRules: assignmentRulesSchema.optional(),
  incompatibleDefinitionIds: incompatibleDefinitionIdsSchema.optional(),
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
