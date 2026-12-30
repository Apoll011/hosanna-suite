// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  errorResult,
  jsonResult,
  requireMcpContext,
  requirePermission,
  requireWriteEntitlement,
} from "../context.js";
import { identifierSchema } from "../lib/identifiers.js";
import {
  getNotificationStatus,
  listNotificationDispatches,
  retryNotificationDispatch,
  sendAgendaNotification,
} from "../lib/notifications.js";

export function registerNotificationTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "notifications_send",
    {
      title: "Send agenda assignment notification",
      description:
        "Send assignment/change/removal/reminder notifications to org members assigned on an agenda event, using the existing platform notification pipeline (inbox, push, email preferences). Use eventId from agenda_list and definitionId from responsibilities_list; when memberIds is omitted every member assigned to the event (or definitionId) is notified. Requirements: notification.sent permission and active subscription. Notifications are idempotent per idempotencyKey; retries with the same key return the stored dispatch without resending. Response separates assignment state from delivery: status is queued/sent/partial/failed and only confirmed channel delivery counts as sent. External name-only assignees cannot receive notifications unless linked to a member. Never assume sent when status is failed or partial; use notifications_status or notifications_retry.",
      inputSchema: z.object({
        eventId: identifierSchema.describe("Agenda event id exactly as returned by agenda_list"),
        definitionId: identifierSchema
          .optional()
          .describe("Optional responsibility definition id to scope assignees and label"),
        memberIds: z
          .array(identifierSchema)
          .max(200)
          .optional()
          .describe(
            "Optional explicit recipient memberIds (must be assigned except for removal notices)",
          ),
        kind: z
          .enum(["assignment", "change", "removal", "reminder"])
          .optional()
          .default("assignment")
          .describe("Notification intent; determines notification type and copy"),
        idempotencyKey: z
          .string()
          .min(1)
          .max(200)
          .optional()
          .describe("Idempotency key; reuse on retries to avoid duplicate notifications"),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "notification.sent");
        requireWriteEntitlement(ctx);
        return jsonResult(await sendAgendaNotification(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "notifications_status",
    {
      title: "Get notification dispatch status",
      description:
        "Read a notification dispatch from the delivery ledger by dispatchId or idempotencyKey. Returns per-recipient status, channel counts, attempts, errors, and whether every recipient was confirmed delivered. Delivery is separate from assignment saved state; a saved assignment may still have a failed or partial notification.",
      inputSchema: z.object({
        dispatchId: identifierSchema.optional(),
        idempotencyKey: z.string().min(1).max(200).optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "notification.sent");
        return jsonResult(await getNotificationStatus(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "notifications_retry",
    {
      title: "Retry failed notification dispatch",
      description:
        "Retry only the recipients that were not delivered for an existing dispatch (by dispatchId or idempotencyKey). Already-delivered recipients are never sent again. Updates the delivery ledger and marks event assignees notified only for confirmed deliveries. Reports status sent/partial/failed after the attempt.",
      inputSchema: z.object({
        dispatchId: identifierSchema.optional(),
        idempotencyKey: z.string().min(1).max(200).optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "notification.sent");
        requireWriteEntitlement(ctx);
        return jsonResult(await retryNotificationDispatch(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "notifications_list",
    {
      title: "List notification dispatches",
      description:
        "List recent notification dispatches for the active organization, optionally filtered by eventId or idempotencyKey. Read-only audit of dispatch status and recipients.",
      inputSchema: z.object({
        eventId: identifierSchema.optional(),
        idempotencyKey: z.string().min(1).max(200).optional(),
        limit: z.number().int().min(1).max(100).optional().default(20),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "notification.sent");
        return jsonResult(await listNotificationDispatches(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
