// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { errorResult, jsonResult, requireMcpContext, requirePermission } from "../context.js";
import { AvailabilityService } from "../../services/availability.service.js";
import {
  availabilityMemberQuerySchema,
  availabilityRecurrenceConfigUpdateSchema,
  availabilityRecurrenceSchema,
  availabilitySettingsSchema,
  createAvailabilityBlockoutSchema,
  listAvailabilityQuerySchema,
  updateAvailabilityBlockoutSchema,
} from "../../validators/availability.validators.js";
import { blockoutOccursInRange, blockoutOccursOn } from "../../lib/availability.js";
import { can } from "../../middleware/auth.js";

function service(authInfo?: AuthInfo) {
  const ctx = requireMcpContext(authInfo);
  return {
    ctx,
    availability: new AvailabilityService(ctx.db, ctx.orgId, ctx.user.id, ctx.locale),
  };
}

function canViewOthers(authInfo?: AuthInfo) {
  const ctx = requireMcpContext(authInfo);
  return can(ctx.user, "availability.view");
}

function canManageOthers(authInfo?: AuthInfo) {
  const ctx = requireMcpContext(authInfo);
  return can(ctx.user, "availability.manage");
}

async function assertViewMember(
  authInfo: AuthInfo | undefined,
  selfMemberId: string,
  memberId?: string,
) {
  if (!memberId || memberId === selfMemberId) return;
  if (!canViewOthers(authInfo)) throw new Error("Missing permission: availability.view");
}

async function assertManageMember(
  authInfo: AuthInfo | undefined,
  selfMemberId: string,
  memberId?: string,
) {
  if (!memberId || memberId === selfMemberId) return;
  if (!canManageOthers(authInfo)) throw new Error("Missing permission: availability.manage");
}

const checkSchema = z
  .object({
    memberId: z.string().uuid().optional().describe("Defaults to the authenticated member"),
    memberIds: z.array(z.string().uuid()).max(200).optional(),
    date: z.iso.date().optional().describe("Single calendar day YYYY-MM-DD"),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    eventId: z.string().uuid().optional().describe("Use the agenda event's date"),
    includeSettings: z.boolean().optional().default(true),
  })
  .refine(
    (value) => Boolean(value.eventId) || Boolean(value.date) || Boolean(value.from && value.to),
    { message: "Provide eventId, date, or a from/to range." },
  );

const updateBlockoutInputSchema = z.object({
  blockoutId: z.string().uuid(),
  updatedAt: z.string().min(1).describe("ISO timestamp from availability_list"),
  startDate: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
  recurrence: availabilityRecurrenceSchema.optional(),
  recurrenceConfig: availabilityRecurrenceConfigUpdateSchema,
  reason: z.string().trim().max(500).nullable().optional(),
});

export function registerAvailabilityTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "availability_list",
    {
      title: "List availability blockouts",
      description:
        "List a member's unavailable dates. Omit memberId to list your own blockouts; pass memberId for another member when you have availability.view. Optional from/to filter returns blockouts that occur in that date range.",
      inputSchema: listAvailabilityQuerySchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        await assertViewMember(authInfo, self, args.memberId);
        return jsonResult(
          await availability.list({
            memberId: args.memberId ?? self,
            from: args.from,
            to: args.to,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "availability_create",
    {
      title: "Create availability blockout",
      description:
        'Block a member as unavailable for one or more dates. Omit memberId to create it for yourself ("block me out"). For other members you need availability.manage. recurrence: none | weekly (recurrenceConfig.weekdays, 0=Sunday) | monthlyNthWeekday (recurrenceConfig.nth 1..5 or -1, weekday 0..6). endDate is inclusive for one-off ranges; recurring rows use recurrenceConfig.until.',
      inputSchema: createAvailabilityBlockoutSchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        await assertManageMember(authInfo, self, args.memberId);
        return jsonResult({ created: true, blockout: await availability.create(args) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "availability_update",
    {
      title: "Update availability blockout",
      description:
        "Update an availability blockout. Requires updatedAt from availability_list. Omit memberId; the blockout owner is read from the row. Other members' blockouts need availability.manage.",
      inputSchema: updateBlockoutInputSchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        const parsed = updateAvailabilityBlockoutSchema.parse(args);
        return jsonResult({
          updated: true,
          blockout: await availability.update(args.blockoutId, parsed.updatedAt, parsed, {
            memberId: self,
            canManage: canManageOthers(authInfo),
          }),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "availability_delete",
    {
      title: "Delete availability blockout",
      description:
        "Delete an availability blockout. Your own blockouts need availability.self; other members' blockouts need availability.manage.",
      inputSchema: z.object({ blockoutId: z.string().uuid() }),
    },
    async ({ blockoutId }) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        return jsonResult(
          await availability.delete(blockoutId, {
            memberId: self,
            canManage: canManageOthers(authInfo),
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "availability_settings_get",
    {
      title: "Get availability settings",
      description:
        "Read conflict preferences for yourself (omit memberId) or another member with availability.view. conflictBehavior is warn or block; conflictNotifications controls scheduling warnings.",
      inputSchema: availabilityMemberQuerySchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        await assertViewMember(authInfo, self, args.memberId);
        return jsonResult({ settings: await availability.getSettings(args.memberId ?? self) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "availability_settings_update",
    {
      title: "Update availability settings",
      description:
        "Update conflict preferences for yourself (omit memberId) or another member with availability.manage.",
      inputSchema: availabilitySettingsSchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        await assertManageMember(authInfo, self, args.memberId);
        return jsonResult({ settings: await availability.updateSettings(args) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "availability_check",
    {
      title: "Check member availability",
      description:
        "Check whether members are blocked on a date, date range, or agenda event. Omit memberId/memberIds to check yourself. Checking other members needs availability.view. Returns matching blockouts, reasons, and settings so you can avoid double-booking before assigning agenda responsibilities.",
      inputSchema: checkSchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        const requested = args.memberIds?.length
          ? [...new Set(args.memberIds)]
          : [args.memberId ?? self];
        for (const memberId of requested) {
          await assertViewMember(authInfo, self, memberId);
        }

        let event: { id: string; title: string; date: string; time: string } | null = null;
        if (args.eventId) {
          event = await ctx.db.agendaEvent.findFirst({
            where: { id: args.eventId, deleted: false },
            select: { id: true, title: true, date: true, time: true },
          });
          if (!event) throw new Error("Agenda event not found");
        }
        const from = event?.date ?? args.date ?? args.from;
        const to = event?.date ?? args.date ?? args.to;
        if (!from || !to) throw new Error("Provide eventId, date, or both from and to.");

        const [members, blockouts, settings] = await Promise.all([
          ctx.db.member.findMany({
            where: { id: { in: requested } },
            select: { id: true, user: { select: { name: true } } },
          }),
          ctx.db.availabilityBlockout.findMany({
            where: { memberId: { in: requested }, deleted: false },
            orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
          }),
          args.includeSettings
            ? ctx.db.availabilitySettings.findMany({
                where: { memberId: { in: requested } },
              })
            : Promise.resolve([]),
        ]);
        const memberNameById = new Map(members.map((member) => [member.id, member.user.name]));
        const found = new Set(members.map((member) => member.id));
        const unknown = requested.filter((memberId) => !found.has(memberId));
        if (unknown.length > 0) {
          throw new Error(`Unknown org members: ${unknown.join(", ")}`);
        }
        const settingsByMember = new Map(
          settings.map((row) => [
            row.memberId,
            {
              conflictBehavior: row.conflictBehavior,
              conflictNotifications: row.conflictNotifications,
            },
          ]),
        );
        const results = requested.map((memberId) => {
          const matches = blockouts.filter(
            (blockout) =>
              blockout.memberId === memberId &&
              (from === to
                ? blockoutOccursOn(blockout, from)
                : blockoutOccursInRange(blockout, from, to)),
          );
          return {
            memberId,
            name: memberNameById.get(memberId) ?? null,
            unavailable: matches.length > 0,
            blockouts: matches,
            ...(args.includeSettings
              ? {
                  settings: settingsByMember.get(memberId) ?? {
                    conflictBehavior: "warn",
                    conflictNotifications: true,
                  },
                }
              : {}),
          };
        });
        return jsonResult({
          from,
          to,
          event,
          members: results,
          unavailableMemberIds: results
            .filter((result) => result.unavailable)
            .map((result) => result.memberId),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
