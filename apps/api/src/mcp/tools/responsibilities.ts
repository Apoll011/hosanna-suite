// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { errorResult, jsonResult, requireMcpContext, requirePermission } from "../context.js";
import { ResponsibilityService } from "../../services/responsibility.service.js";
import { serializeResponsibilityDefinition } from "../../services/responsibility.service.js";
import {
  createResponsibilitySchema,
  reorderResponsibilitiesSchema,
  updateResponsibilitySchema,
} from "../../validators/responsibility.validators.js";

const listResponsibilitiesInputSchema = z.object({
  includeArchived: z
    .union([z.string(), z.boolean()])
    .optional()
    .transform((value) => value === "true" || value === true)
    .describe("Include archived definitions"),
});

const updateResponsibilityInputSchema = updateResponsibilitySchema
  .omit({ updatedAt: true })
  .extend({
    responsibilityId: z.string().uuid(),
    updatedAt: z.string().min(1).describe("ISO timestamp from responsibilities_get/list"),
  });

function service(authInfo?: AuthInfo) {
  const ctx = requireMcpContext(authInfo);
  return {
    ctx,
    responsibilities: new ResponsibilityService(ctx.db, ctx.orgId, ctx.locale),
  };
}

export function registerResponsibilityTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "responsibilities_list",
    {
      title: "List responsibilities",
      description:
        "List the organization's responsibility definitions (label, icon, color, pool, strategy, assignment rules, archived). Use includeArchived=true to see archived definitions. Read this before assigning people to agenda events.",
      inputSchema: listResponsibilitiesInputSchema,
    },
    async (args) => {
      try {
        const { ctx, responsibilities } = service(authInfo);
        requirePermission(ctx, "responsibility.access");
        return jsonResult(await responsibilities.list(Boolean(args.includeArchived)));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "responsibilities_get",
    {
      title: "Get responsibility",
      description:
        "Get one responsibility definition by id, including its assignment pool, default strategy, strategyConfig, and assignmentRules.",
      inputSchema: z.object({ responsibilityId: z.string().uuid() }),
    },
    async ({ responsibilityId }) => {
      try {
        const { ctx, responsibilities } = service(authInfo);
        requirePermission(ctx, "responsibility.access");
        const row = await responsibilities.getById(responsibilityId);
        return jsonResult({ responsibility: serializeResponsibilityDefinition(row) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "responsibilities_create",
    {
      title: "Create responsibility",
      description:
        "Create a responsibility definition with an eligible pool (teamIds/memberIds), a default strategy, and optional per-event assignmentRules. Strategies: manual, all (everyone available), rotate (least-recently-assigned), fixed (one memberId), periodRotate (sequence by week/month/days). Rule conditionType is weekday, eventType, or dateRange; each rule can override pool, strategy, and strategyConfig. Set incompatibleDefinitionIds to stop two responsibilities from sharing a person in one event; the API links both sides. Use teams_list to discover team ids.",
      inputSchema: createResponsibilitySchema,
    },
    async (args) => {
      try {
        const { ctx, responsibilities } = service(authInfo);
        requirePermission(ctx, "responsibility.create");
        const created = await responsibilities.create(args);
        return jsonResult({
          created: true,
          responsibility: created,
          next: "Run agenda_auto_assign with dryRun=true to preview suggestions for an event.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "responsibilities_update",
    {
      title: "Update responsibility",
      description:
        "Update a responsibility definition. Requires updatedAt from responsibilities_get/list. Supports label, icon, color, description, instructions, pool, strategy, strategyConfig, assignmentRules, incompatibleDefinitionIds, and archived=false to restore. Archiving keeps existing event assignments.",
      inputSchema: updateResponsibilityInputSchema,
    },
    async (args) => {
      try {
        const { ctx, responsibilities } = service(authInfo);
        requirePermission(ctx, "responsibility.update");
        const parsed = updateResponsibilitySchema.parse(args);
        const updated = await responsibilities.update(
          args.responsibilityId,
          parsed.updatedAt,
          parsed,
        );
        return jsonResult({ updated: true, responsibility: updated });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "responsibilities_archive",
    {
      title: "Archive responsibility",
      description:
        "Soft-archive a responsibility definition. Existing agenda assignments remain on events. Use responsibilities_update with archived=false to restore.",
      inputSchema: z.object({ responsibilityId: z.string().uuid() }),
    },
    async ({ responsibilityId }) => {
      try {
        const { ctx, responsibilities } = service(authInfo);
        requirePermission(ctx, "responsibility.delete");
        return jsonResult({
          archived: true,
          responsibility: await responsibilities.archive(responsibilityId),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "responsibilities_reorder",
    {
      title: "Reorder responsibilities",
      description:
        "Replace the display order of active responsibilities with the supplied id sequence. Include every active responsibility id exactly once.",
      inputSchema: reorderResponsibilitiesSchema,
    },
    async (args) => {
      try {
        const { ctx, responsibilities } = service(authInfo);
        requirePermission(ctx, "responsibility.update");
        return jsonResult(await responsibilities.reorder(args.ids));
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
