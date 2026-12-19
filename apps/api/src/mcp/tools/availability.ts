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
import { evaluateMemberAvailability } from "../lib/availabilityCheck.js";
import { can } from "../../middleware/auth.js";
import {
  assertIdentifier,
  getOrgRuntimeProfile,
  identifierSchema,
  loadAgendaEvent,
  resolveOrgMembers,
} from "../lib/identifiers.js";
import { McpToolError } from "../lib/toolErrors.js";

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
  if (!canViewOthers(authInfo)) {
    throw new McpToolError("PERMISSION_DENIED", "Missing permission: availability.view", {
      entity: "member",
      identifier: memberId,
      suggestedAction: "Ask an organization admin for availability.view.",
    });
  }
}

async function assertManageMember(
  authInfo: AuthInfo | undefined,
  selfMemberId: string,
  memberId?: string,
) {
  if (!memberId || memberId === selfMemberId) return;
  if (!canManageOthers(authInfo)) {
    throw new McpToolError("PERMISSION_DENIED", "Missing permission: availability.manage", {
      entity: "member",
      identifier: memberId,
      suggestedAction: "Ask an organization admin for availability.manage.",
    });
  }
}

const checkSchema = z
  .object({
    memberId: identifierSchema.optional().describe("Defaults to the authenticated member"),
    memberIds: z.array(identifierSchema).max(200).optional(),
    date: z.iso.date().optional().describe("Single calendar day YYYY-MM-DD"),
    from: z.iso.date().optional().describe("Range lower bound YYYY-MM-DD"),
    to: z.iso.date().optional().describe("Range upper bound YYYY-MM-DD (inclusive)"),
    eventId: identifierSchema.optional().describe("Use the agenda event's date and time"),
    includeSettings: z.boolean().optional().default(true),
    includeBlockouts: z.boolean().optional().default(true),
  })
  .refine(
    (value) => Boolean(value.eventId) || Boolean(value.date) || Boolean(value.from && value.to),
    { message: "Provide eventId, date, or a from/to range." },
  )
  .refine(
    (value) => !(value.from && !value.to) && !(value.to && !value.from),
    { message: "Provide both from and to for a range." },
  )
  .refine((value) => !(value.from && value.to) || value.from <= value.to, {
    message: "from must be on or before to.",
  });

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
        "Check member availability for a date, date range, or agenda event (eventId accepts the exact id returned by agenda_list). Omit memberId/memberIds to check yourself; checking others needs availability.view. Returns per-member status: unavailable (a matching blockout applies), available (availability blockout data exists and none matches), or unknown (no availability data exists; never treat missing availability as available). Dates are org-local YYYY-MM-DD; recurrence follows the org timezone from org_get. Availability is date-only (no time-of-day slots). Unknown/foreign member ids return MEMBER_NOT_IN_ORGANISATION.",
      inputSchema: checkSchema,
    },
    async (args) => {
      try {
        const { ctx, availability } = service(authInfo);
        requirePermission(ctx, "availability.self");
        const self = await availability.selfMemberId();
        const rawRequested = args.memberIds?.length
          ? args.memberIds
          : [args.memberId ?? self];
        const requested = [
          ...new Set(
            rawRequested.map((id) => assertIdentifier(id, "member", "memberIds")),
          ),
        ];
        if (requested.length > 200) {
          throw new McpToolError("INVALID_INPUT", "At most 200 members can be checked at once.", {
            field: "memberIds",
            entity: "member",
          });
        }
        for (const memberId of requested) {
          await assertViewMember(authInfo, self, memberId);
        }

        let event: { id: string; title: string; date: string; time: string } | null = null;
        if (args.eventId) {
          event = await loadAgendaEvent<{
            id: string;
            title: string;
            date: string;
            time: string;
          }>(ctx, args.eventId, {
            select: { id: true, title: true, date: true, time: true },
          });
        }
        const from = event?.date ?? args.date ?? args.from;
        const to = event?.date ?? args.date ?? args.to;
        if (!from || !to) {
          throw new McpToolError("INVALID_INPUT", "Provide eventId, date, or both from and to.", {
            field: "date",
          });
        }

        const [resolvedMembers, blockouts, settings, org] = await Promise.all([
          resolveOrgMembers(ctx, requested, { field: "memberIds" }),
          ctx.db.availabilityBlockout.findMany({
            where: { memberId: { in: requested }, deleted: false },
            orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
          }),
          ctx.db.availabilitySettings.findMany({
            where: { memberId: { in: requested } },
          }),
          getOrgRuntimeProfile(ctx),
        ]);
        const settingsByMember = new Map(
          settings.map((row) => [
            row.memberId,
            {
              conflictBehavior: row.conflictBehavior,
              conflictNotifications: row.conflictNotifications,
              source: "stored" as const,
            },
          ]),
        );
        const results = resolvedMembers.map((member) => {
          const memberBlockouts = blockouts.filter((blockout) => blockout.memberId === member.memberId);
          const evaluation = evaluateMemberAvailability(memberBlockouts, from, to);
          const settingsInfo = settingsByMember.get(member.memberId)
            ? settingsByMember.get(member.memberId)!
            : {
                conflictBehavior: "warn" as const,
                conflictNotifications: true,
                source: "default" as const,
              };
          return {
            memberId: member.memberId,
            name: member.name,
            status: evaluation.status,
            available: evaluation.available,
            unavailable: evaluation.unavailable,
            availabilityKnown: evaluation.availabilityKnown,
            blockoutCount: evaluation.blockoutCount,
            blockouts: args.includeBlockouts ? evaluation.matchedBlockouts : undefined,
            matchedBlockoutCount: evaluation.matchedBlockoutCount,
            ...(args.includeSettings ? { settings: settingsInfo } : {}),
          };
        });
        return jsonResult({
          from,
          to,
          timezone: org.timezone,
          timePrecision: "date-only",
          timeSpecificSupported: false,
          ...(event ? { event, eventTime: event.time, timeOfDayEvaluated: false } : {}),
          members: results,
          unavailableMemberIds: results
            .filter((result) => result.status === "unavailable")
            .map((result) => result.memberId),
          availableMemberIds: results
            .filter((result) => result.status === "available")
            .map((result) => result.memberId),
          unknownMemberIds: results
            .filter((result) => result.status === "unknown")
            .map((result) => result.memberId),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
