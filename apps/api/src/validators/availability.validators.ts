// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { concurrencySchema } from "./common.validators.js";

export const availabilityRecurrenceSchema = z.enum(["none", "weekly", "monthlyNthWeekday"]);

const dateSchema = z.iso.date();
const weekdaySchema = z.number().int().min(0).max(6);

const recurrenceConfigShape = z
  .object({
    weekdays: z.array(weekdaySchema).max(7).optional(),
    nth: z.number().int().min(-1).max(5).optional(),
    weekday: weekdaySchema.optional(),
    until: dateSchema.optional(),
  })
  .strict();

export const availabilityRecurrenceConfigSchema = recurrenceConfigShape.default({});
export const availabilityRecurrenceConfigUpdateSchema = recurrenceConfigShape.optional();

function refineBlockout(
  value: {
    startDate: string;
    endDate: string;
    recurrence: "none" | "weekly" | "monthlyNthWeekday";
    recurrenceConfig: {
      weekdays?: number[];
      nth?: number;
      weekday?: number;
      until?: string;
    };
  },
  context: z.RefinementCtx,
) {
  if (value.endDate < value.startDate) {
    context.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "endDate must be on or after startDate.",
    });
  }
  if (value.recurrenceConfig.until && value.recurrenceConfig.until < value.startDate) {
    context.addIssue({
      code: "custom",
      path: ["recurrenceConfig", "until"],
      message: "until must be on or after startDate.",
    });
  }
  if (value.recurrence === "weekly") {
    const weekdays = [...new Set(value.recurrenceConfig.weekdays ?? [])];
    if (weekdays.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceConfig", "weekdays"],
        message: "Choose at least one weekday.",
      });
    }
  }
  if (value.recurrence === "monthlyNthWeekday") {
    if (
      value.recurrenceConfig.nth === undefined ||
      value.recurrenceConfig.nth === 0 ||
      value.recurrenceConfig.weekday === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceConfig"],
        message: "Choose which weekday of the month repeats.",
      });
    }
  }
}

const blockoutFields = {
  memberId: z.string().trim().min(1).max(128).optional(),
  startDate: dateSchema,
  endDate: dateSchema,
  recurrence: availabilityRecurrenceSchema.default("none"),
  recurrenceConfig: availabilityRecurrenceConfigSchema,
  reason: z.string().trim().max(500).nullable().optional(),
};

export const createAvailabilityBlockoutSchema = z
  .object(blockoutFields)
  .superRefine(refineBlockout);

export const updateAvailabilityBlockoutSchema = concurrencySchema
  .extend({
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
    recurrence: availabilityRecurrenceSchema.optional(),
    recurrenceConfig: availabilityRecurrenceConfigUpdateSchema,
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((value, context) => {
    if (value.startDate && value.endDate) {
      refineBlockout(
        {
          startDate: value.startDate,
          endDate: value.endDate,
          recurrence: value.recurrence ?? "none",
          recurrenceConfig: value.recurrenceConfig ?? {},
        },
        context,
      );
    }
  });

export const availabilitySettingsSchema = z.object({
  memberId: z.string().trim().min(1).max(128).optional(),
  conflictBehavior: z.enum(["warn", "block"]).optional(),
  conflictNotifications: z.boolean().optional(),
});

export const listAvailabilityQuerySchema = z.object({
  memberId: z.string().trim().min(1).max(128).optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
});

export const availabilityMemberQuerySchema = z.object({
  memberId: z.string().trim().min(1).max(128).optional(),
});

export type CreateAvailabilityBlockoutInput = z.infer<typeof createAvailabilityBlockoutSchema>;
export type UpdateAvailabilityBlockoutInput = z.infer<typeof updateAvailabilityBlockoutSchema>;
export type AvailabilitySettingsInput = z.infer<typeof availabilitySettingsSchema>;
