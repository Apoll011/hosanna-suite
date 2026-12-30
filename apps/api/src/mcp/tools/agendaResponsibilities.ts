// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { errorResult, jsonResult, requireMcpContext, requirePermission } from "../context.js";
import { identifierSchema } from "../lib/identifiers.js";
import { loadAgendaEvent } from "../lib/identifiers.js";
import { McpToolError } from "../lib/toolErrors.js";
import type { PlanningEvent } from "../lib/responsibilityPlanning.js";
import {
  addAssignmentAssignees,
  applyAssignment,
  autoAssignEvent,
  removeAssignment,
  removeAssignmentAssignee,
  suggestForEvent,
  updateAssignment,
} from "../lib/responsibilityPlanning.js";

const definitionIdSchema = identifierSchema.describe(
  "Responsibility definition id from responsibilities_list or org_get.responsibilities",
);

function context(authInfo?: AuthInfo) {
  return requireMcpContext(authInfo);
}

async function eventFor(ctx: ReturnType<typeof context>, eventId: string) {
  return loadAgendaEvent<PlanningEvent>(ctx, eventId, {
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
}

export function registerAgendaResponsibilityTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "agenda_assignment_suggest",
    {
      title: "Suggest responsibility assignment",
      description:
        "Compute who should fill a responsibility on an agenda event using its pool, matching assignment rule, strategy, rotation history, avoidTogether pairs, incompatible responsibilities, member availability, and time conflicts. Read-only: nothing is saved and no notifications are sent. Returns per-candidate eligibility, availability status (available/unavailable/unknown), conflicts, history, rank, confidence, duplicate-name diagnostics, and memberIds to pass to agenda_assignment_apply. Use eventId from agenda_list and definitionId from responsibilities_list.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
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
              incompatibleDefinitionIds: true,
            },
          }),
        ]);
        if (!definition) {
          throw new McpToolError("NOT_FOUND", "Responsibility definition not found or archived.", {
            entity: "responsibilityDefinition",
            identifier: definitionId,
            field: "definitionId",
            suggestedAction: "Call responsibilities_list and use an active definition id.",
          });
        }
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
        "Assign a responsibility to an agenda event. Pass memberIds (memberId from members_list/me, validated against the active organization) and/or externalNames for an explicit manual assignment, or omit both / set useSuggestion=true to apply the computed suggestion. Existing manual assignees are protected from suggestion-based replacement unless replaceManual=true. Incompatible responsibilities are rejected unless overrideIncompatible=true; unavailable members with conflictBehavior=block are rejected unless overrideAvailability=true. Requires updatedAt guard via expectedUpdatedAt (optional; stale writes return CONCURRENT_MODIFICATION). Assignment is saved to the agenda event; notifications are only sent when notify=true and are reported separately as sent/partial/failed. Prefer agenda_assignment_add/remove_assignee/update for targeted changes.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionId: definitionIdSchema,
        memberIds: z
          .array(identifierSchema)
          .max(200)
          .optional()
          .describe(
            "Explicit org member ids from members_list; omit to use the computed suggestion",
          ),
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
        overrideIncompatible: z
          .boolean()
          .optional()
          .default(false)
          .describe(
            "Explicitly allow saving a member already assigned to an incompatible responsibility",
          ),
        overrideAvailability: z
          .boolean()
          .optional()
          .default(false)
          .describe("Explicitly allow saving an unavailable member whose conflict behavior blocks"),
        status: z.enum(["pending", "accepted", "declined"]).optional().default("pending"),
        expectedUpdatedAt: z
          .string()
          .optional()
          .describe("Optional updatedAt from agenda_get for optimistic concurrency"),
        notify: z
          .boolean()
          .optional()
          .default(false)
          .describe("Send notifications to assigned members after saving; defaults to false"),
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
    "agenda_assignment_add",
    {
      title: "Add assignees to responsibility",
      description:
        "Add one or more assignees to an existing or new responsibility assignment on an agenda event without replacing the other assignees. memberIds must come from members_list/me and belong to the active organization; externalNames create name-only guest assignees. Rejects duplicate assignees (DUPLICATE_ASSIGNMENT), incompatible responsibilities (INCOMPATIBLE_ASSIGNMENT), and blocked unavailable members (AVAILABILITY_CONFLICT) unless explicitly overridden. Returns the saved event and assignment; notifications are sent only when notify=true.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionId: definitionIdSchema,
        memberIds: z.array(identifierSchema).max(200).optional().describe("Org member ids to add"),
        externalNames: z
          .array(z.string().trim().min(1).max(120))
          .max(50)
          .optional()
          .describe("Name-only guest assignees to add"),
        status: z.enum(["pending", "accepted", "declined"]).optional(),
        overrideIncompatible: z.boolean().optional().default(false),
        overrideAvailability: z.boolean().optional().default(false),
        expectedUpdatedAt: z.string().optional(),
        notify: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(await addAssignmentAssignees(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "agenda_assignment_remove_assignee",
    {
      title: "Remove one assignee from responsibility",
      description:
        "Remove a single assignee (by memberId or externalName) from an agenda event responsibility without removing other assignees. If the last assignee is removed the responsibility assignment row is also removed. Pass definitionId when the same person is assigned under multiple responsibilities. Returns the saved event and removed assignees; notify=true sends a removal notification after saving.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionId: definitionIdSchema.optional(),
        memberId: identifierSchema.optional().describe("Org member id to remove"),
        externalName: z.string().trim().min(1).max(120).optional(),
        expectedUpdatedAt: z.string().optional(),
        notify: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(await removeAssignmentAssignee(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "agenda_assignment_update",
    {
      title: "Update responsibility assignment",
      description:
        "Update an existing responsibility assignment on an agenda event: set response status, replace its assignees with memberIds/externalNames, or attach a ruleId. Requires updatedAt or expectedUpdatedAt (alias updatedAt). Saves only when validation passes and respects incompatible/availability guards unless overridden. Assignment save and notification delivery are reported separately (notify=true).",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionId: definitionIdSchema,
        updatedAt: z
          .string()
          .optional()
          .describe("Event updatedAt from agenda_get for optimistic concurrency"),
        status: z.enum(["pending", "accepted", "declined"]).optional(),
        memberIds: z.array(identifierSchema).max(200).optional(),
        externalNames: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
        ruleId: z.string().min(1).max(128).optional(),
        overrideIncompatible: z.boolean().optional().default(false),
        overrideAvailability: z.boolean().optional().default(false),
        notify: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(await updateAssignment(ctx, args));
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
        "Suggest or apply assignments for every non-manual responsibility on an agenda event using each definition's matched rule, strategy, pool, availability, conflicts, and rotation history. dryRun defaults to true (read-only, nothing saved); set dryRun=false after user approval. Manual assignees are preserved unless overwriteManual=true. Filter with definitionIds when only some responsibilities should run. Returns a per-responsibility report (assigned/skipped/rejected with reasons), verifies persisted assignments by reloading the event, and only reports saved:true when the database confirms them. notify=true sends notifications only for saved assignments and reports delivery separately.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionIds: z
          .array(definitionIdSchema)
          .max(100)
          .optional()
          .describe("Limit auto-assignment to these responsibility definition ids"),
        dryRun: z.boolean().optional().default(true),
        overwriteManual: z.boolean().optional().default(false),
        expectedUpdatedAt: z.string().optional(),
        notify: z.boolean().optional().default(false),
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
        "Remove a responsibility assignment (and all its assignees) from an agenda event. The responsibility definition itself is not deleted and other responsibilities are untouched. eventId must be the exact id from agenda_list. Returns saved:true only after the event update is confirmed; notify=true sends removal notices to linked member assignees after saving.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionId: definitionIdSchema,
        expectedUpdatedAt: z.string().optional(),
        notify: z.boolean().optional().default(false),
      }),
    },
    async ({ eventId, definitionId, expectedUpdatedAt, notify }) => {
      try {
        const ctx = context(authInfo);
        requirePermission(ctx, "agenda.update");
        return jsonResult(
          await removeAssignment(ctx, { eventId, definitionId, expectedUpdatedAt, notify }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
