// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { jsonResp, op, sessionAuth, zodToPathParams } from "../builder.js";

const requestParams = z.object({
  eventId: z.string().min(1),
  responsibilityId: z.string().min(1),
});

export function getAssignmentRequestPaths() {
  const params = zodToPathParams(requestParams);
  return {
    "/assignment-requests": {
      get: op("List assignment requests", {
        tags: ["Assignment Requests"],
        operationId: "listAssignmentRequests",
        security: sessionAuth,
        responses: jsonResp(200, { type: "array", items: { type: "object" } }),
      }),
    },
    "/assignment-requests/notify": {
      post: op("Notify pending assignees through the canonical request workflow", {
        tags: ["Assignment Requests"],
        operationId: "notifyPendingAssignmentRequests",
        security: sessionAuth,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["eventId"],
                properties: { eventId: { type: "string" } },
              },
            },
          },
        },
        responses: jsonResp(200, { type: "object" }),
      }),
    },
    "/assignment-requests/{eventId}/{responsibilityId}/respond": {
      post: op("Respond to an assignment request", {
        tags: ["Assignment Requests"],
        operationId: "respondToAssignmentRequest",
        security: sessionAuth,
        parameters: params,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["responseStatus"],
                properties: { responseStatus: { type: "string", enum: ["accepted", "declined"] } },
              },
            },
          },
        },
        responses: jsonResp(200, { type: "object" }),
      }),
    },
  };
}
