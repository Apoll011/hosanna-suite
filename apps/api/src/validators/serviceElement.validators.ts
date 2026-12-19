// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";

export const serviceElementTypeSchema = z.enum([
  "welcome",
  "scripture",
  "message",
  "announcement",
  "custom",
  "song",
]);

export const serviceElementAssigneeSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    memberId: z.string().trim().min(1).max(128).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    role: z.string().trim().min(1).max(120).optional(),
    notified: z.boolean().optional(),
    status: z.enum(["pending", "accepted", "declined"]).optional(),
  })
  .superRefine((assignee, ctx) => {
    if (!assignee.memberId && !assignee.name) {
      ctx.addIssue({
        code: "custom",
        message: "element assignees require memberId or name",
        path: ["memberId"],
      });
    }
  });

export type ServiceElementAssigneeInput = z.infer<typeof serviceElementAssigneeSchema>;

export const serviceElementSchema = z
  .object({
    id: z.string().min(1),
    type: serviceElementTypeSchema,
    title: z.string().trim().min(1),
    content: z.string().optional(),
    position: z.number().int().nonnegative().optional(),
    songId: z.string().uuid().optional(),
    variantId: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe(
        "Song only: id of a named version ({start_of_version}) from the song's ChordPro. Omit for the default version.",
      ),
    notes: z.string().optional(),
    passage: z.string().optional(),
    duration: z.number().nonnegative().optional(),
    assignees: z.array(serviceElementAssigneeSchema).max(20).optional(),
  })
  .superRefine((el, ctx) => {
    if (el.type === "song" && !el.songId) {
      ctx.addIssue({
        code: "custom",
        message: "song elements require songId",
        path: ["songId"],
      });
    }
  });

export const serviceElementsSchema = z.array(serviceElementSchema);

export type ServiceElementInput = z.infer<typeof serviceElementSchema>;

export function validateServiceElements(elements: unknown): {
  ok: boolean;
  elements?: ServiceElementInput[];
  errors: string[];
} {
  const parsed = serviceElementsSchema.safeParse(elements ?? []);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "elements"}: ${i.message}`),
    };
  }
  return { ok: true, elements: parsed.data, errors: [] };
}
