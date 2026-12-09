// SPDX-License-Identifier: AGPL-3.0-only
import { calendarFeedParamSchema } from "../../validators/calendar.validators.js";
import { jsonResp, op, OpenApiOperation, sessionAuth, zodToPathParams } from "../builder.js";

const subscriptionResponse = {
  type: "object",
  required: ["subscription"],
  properties: {
    subscription: {
      anyOf: [{ $ref: "#/components/schemas/CalendarSubscription" }, { type: "null" }],
    },
  },
};

const revokeResponse = jsonResp(200, {
  type: "object",
  required: ["revoked"],
  properties: { revoked: { type: "boolean" } },
});

export function getCalendarPaths(): Record<string, Record<string, OpenApiOperation>> {
  const feedParams = zodToPathParams(calendarFeedParamSchema);

  return {
    "/calendar/subscription": {
      get: op("Get personal calendar subscription", {
        tags: ["Calendar"],
        operationId: "getCalendarSubscription",
        security: sessionAuth,
        description:
          "Return the caller's private calendar subscription URL, or null when none exists.",
        responses: jsonResp(200, subscriptionResponse),
      }),
      post: op("Create personal calendar subscription", {
        tags: ["Calendar"],
        operationId: "createCalendarSubscription",
        security: sessionAuth,
        description:
          "Create the caller's private subscription if needed and return its URL. Creates at most one subscription per user.",
        responses: jsonResp(200, subscriptionResponse),
      }),
      delete: op("Revoke personal calendar subscription", {
        tags: ["Calendar"],
        operationId: "revokeCalendarSubscription",
        security: sessionAuth,
        description:
          "Delete the caller's subscription. The previous URL stops working immediately.",
        responses: revokeResponse,
      }),
    },
    "/calendar/subscription/rotate": {
      post: op("Rotate personal calendar subscription", {
        tags: ["Calendar"],
        operationId: "rotateCalendarSubscription",
        security: sessionAuth,
        description:
          "Replace the caller's subscription token. The previous URL stops working immediately.",
        responses: jsonResp(200, subscriptionResponse),
      }),
    },
    "/calendar/subscriptions/{token}.ics": {
      get: op("Fetch personal iCalendar feed", {
        tags: ["Calendar"],
        operationId: "getCalendarSubscriptionFeed",
        security: [],
        description:
          "Public, token-authenticated iCalendar (RFC 5545) feed for one member. The token is a bearer credential and is never accepted from a query parameter.",
        parameters: feedParams,
        responses: {
          200: {
            description: "RFC 5545 iCalendar document",
            content: {
              "text/calendar": {
                schema: { type: "string" },
              },
            },
          },
          304: { description: "Not modified" },
          404: {
            description: "Unknown or revoked subscription token",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
        },
      }),
    },
  };
}
