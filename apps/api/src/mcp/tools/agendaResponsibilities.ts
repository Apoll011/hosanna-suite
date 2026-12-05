// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { errorResult, jsonResult, requireMcpContext, requirePermission } from "../context.js";
import {
  applyAssignment,
  autoAssignEvent,
  removeAssignment,
  suggestForEvent,
} from "../lib/responsibilityPlanning.js";

const definitionIdSchema = z.string().uuid().describe("Responsibility definition id");

function context(authInfo?: AuthInfo) {
  return requireMcpContext(authInfo);
}

async function eventFor(ctx: ReturnType<typeof context>, eventId: string) {
  const event = await ctx.db.agendaEvent.findFirst({
    where: { id: eventId, deleted: false },
    select: {
      id: true,
      title: true,
      date: true,
      type: true,
      time: true,
      durationMinutes: true,
      responsibilities: true,
    },
  });
  if (!event) throw new Error("Agenda event not found");
  return event;
}

export function registerAgendaResponsibilityTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "agenda_assignment_suggest",
    {
      title: "Suggest responsibility assignment",
      description:
        "Compute who should fill a responsibility on an agenda event using its pool, matching assignment rule, strategy, rotation history, avoidTogether pairs, and member blockouts. Read-only: nothing is saved. Use before agenda_assignment_apply or agenda_auto_assign.",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        definitionId: definitionIdSchema,
      }),
    },
    async ({ eventId, definitionId }) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.access");
        const [event, definition] = await Promise.all([
          eventFor(ctx, eventId),
          ctx.db.responsibilityDefinition.findFirst({
            where: { id: definitionId, archivedAt: null },
            select: {
              id: true,
              label: true,
              strategy: true,
              strategyConfig: true,
              assignmentRules: true,
              teamIds: true,
              memberIds: true,
            },
          }),
        ]);
        if (!definition) throw new Error("Responsibility not found or archived");
        return jsonResult(await suggestForEvent(ctx, event, definition));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "agenda_assignment_apply",
    {
      title: "Apply responsibility assignment",
      description:
        "Assign a responsibility to an agenda event. Pass memberIds and/or externalNames for an explicit manual assignment, or omit both / set useSuggestion=true to apply the computed suggestion. Existing manual assignees are protected unless replaceManual=true. Returns the saved responsibility and any time/availability conflicts.",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        definitionId: definitionIdSchema,
        memberIds: z
          .array(z.string().uuid())
          .max(200)
          .optional()
          .describe("Explicit org member ids; omit to use the computed suggestion"),
        externalNames: z
          .array(z.string().trim().min(1).max(120))
          .max(50)
          .optional()
          .describe("Name-only assignees (guests, people without an org account)"),
        useSuggestion: z
          .boolean()
          .optional()
          .describe("When true, ignore explicit assignees and use the strategy suggestion"),
        replaceManual: z
          .boolean()
          .optional()
          .default(false)
          .describe("Allow auto assignment to replace existing manual assignees"),
        status: z.enum(["pending", "accepted", "declined"]).optional().default("pending"),
      }),
    },
    async (args) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(await applyAssignment(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "agenda_auto_assign",
    {
      title: "Auto-assign event responsibilities",
      description:
        "Suggest or apply assignments for every non-manual responsibility on an agenda event. dryRun defaults to true; set dryRun=false after the user approves. Manual assignees are preserved unless overwriteManual=true. Filter with definitionIds when only some responsibilities should run.",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        definitionIds: z.array(z.string().uuid()).max(100).optional(),
        dryRun: z.boolean().optional().default(true),
        overwriteManual: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(await autoAssignEvent(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "agenda_assignment_remove",
    {
      title: "Remove event responsibility assignment",
      description:
        "Remove a responsibility assignment (and its assignees) from an agenda event. The responsibility definition itself is not deleted.",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        definitionId: definitionIdSchema,
      }),
    },
    async ({ eventId, definitionId }) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(await removeAssignment(ctx, { eventId, definitionId }));
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
