// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo } from "@modelcontextprotocol/server";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { errorResult, jsonResult, requireMcpContext } from "../context.js";
import {
  getMe,
  getMember,
  getOrganization,
  getOrgDiagnostics,
  getOrgRoles,
  inviteMember,
  listMembers,
  listTeams,
  resolveMembers,
} from "../lib/orgDirectory.js";

export function registerOrgTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "me",
    {
      title: "Who am I",
      description:
        'Return the authenticated user (id, name, email), org membership (memberId, role), and active organization. Use before assigning agenda responsibilities to "me".',
      inputSchema: z.object({}),
    },
    async () => {
      try {
        return jsonResult(await getMe(requireMcpContext(authInfo)));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "members_list",
    {
      title: "List organization members",
      description:
        "List members of the active organization (memberId, userId, name, email, role). memberId is the Better Auth organization member id (not necessarily a UUID) and is the identifier required by assignment tools. Duplicate display names are reported in duplicateNames and flagged per member with duplicateDisplayName: choose by memberId, never by name alone. Accounts are never merged or deleted automatically. Use to link agenda/service-element assignees; name-only assignees do not require a member row.",
      inputSchema: z.object({
        search: z.string().optional().describe("Filter by name or email (case-insensitive)"),
        role: z.string().optional().describe("Filter by org role (owner, admin, musician, …)"),
        limit: z.number().int().positive().max(200).optional().default(100),
      }),
    },
    async (args) => {
      try {
        return jsonResult(await listMembers(requireMcpContext(authInfo), args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "members_get",
    {
      title: "Get organization member",
      description:
        "Look up one member by memberId, userId, or name (partial). Name searches return ambiguous=true with all candidates when multiple members match (including duplicate display names); pick candidate.memberId. memberId values are org-scoped and validated against the active organization before assignments.",
      inputSchema: z.object({
        memberId: z.string().optional(),
        userId: z.string().optional(),
        name: z.string().optional().describe("Partial name match"),
      }),
    },
    async (args) => {
      try {
        return jsonResult(await getMember(requireMcpContext(authInfo), args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "members_resolve",
    {
      title: "Resolve member names",
      description:
        "Optional helper: map people names to memberIds when they exist. Exact matches preferred; duplicate or partial ambiguity returns unresolved reason=ambiguous with candidates (pick by memberId). Unresolved → nameOnlyOk=true; still assign by name on the agenda. Never refuse agenda work. After everything is saved you may mention who has no account — do not mix this with members_invite.",
      inputSchema: z.object({
        names: z
          .array(
            z.object({
              name: z.string().min(1),
              category: z
                .string()
                .optional()
                .describe("Optional responsibility categoryId for context"),
            }),
          )
          .min(1)
          .max(40),
      }),
    },
    async ({ names }) => {
      try {
        return jsonResult(await resolveMembers(requireMcpContext(authInfo), names));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "members_invite",
    {
      title: "Invite organization member",
      description:
        "Standalone org tool: invite someone by email via the auth app (sends the invitation email). Independent of agenda — never required for event assignments. Call only when the user explicitly wants to invite someone.",
      inputSchema: z.object({
        email: z.string().email(),
        name: z.string().optional().describe("Display name hint for the invitee"),
        role: z
          .union([z.string(), z.array(z.string())])
          .optional()
          .default("org.member")
          .describe(
            "Org role ids: org.member, org.inviter, team.viewer, team.editor, planning.coordinator, …",
          ),
        roles: z
          .array(z.string())
          .optional()
          .describe("Multiple role ids; overrides `role` when present"),
        resend: z
          .boolean()
          .optional()
          .describe(
            "If an invite is already pending, resend the email (default: auto when pending)",
          ),
      }),
    },
    async (args) => {
      try {
        return jsonResult(await inviteMember(requireMcpContext(authInfo), args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "teams_list",
    {
      title: "List organization teams",
      description:
        "List organization teams with memberIds and member names. Use when configuring responsibility pools, assignment rule pools, or checking team eligibility.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        return jsonResult(await listTeams(requireMcpContext(authInfo)));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "org_get",
    {
      title: "Get active organization",
      description:
        "Return active org profile: name, slug, locale, timezone, active responsibility definitions, and legacy agenda responsibilityCategories. No org switch — session stays on the current org.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        return jsonResult(await getOrganization(requireMcpContext(authInfo)));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "org_diagnostics",
    {
      title: "Organization diagnostics",
      description:
        "Read-only organization health summary for the active org: locale/timezone, counts (members, teams, responsibility definitions, agenda events, services, availability data), duplicate display-name groups with memberIds, members lacking availability data, and automatic responsibility definitions with no eligible pool. Use memberId values for assignments; diagnostics never merge, rename, or delete accounts.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        return jsonResult(await getOrgDiagnostics(requireMcpContext(authInfo)));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "org_roles",
    {
      title: "Organization roles and permissions",
      description:
        "List installed role ids (owner, org.admin, org.member, planning.coordinator, team.editor, platform.notifier, …), role presets, the full permission catalog, each role's permissions, and the current session's roles/effective permissions. Read-only; assign roles only through members_invite or the auth app.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        return jsonResult(getOrgRoles(requireMcpContext(authInfo)));
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
