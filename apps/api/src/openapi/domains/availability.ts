// SPDX-License-Identifier: AGPL-3.0-only
import { idParamSchema } from "../../validators/common.validators.js";
import {
  availabilityMemberQuerySchema,
  availabilitySettingsSchema,
  createAvailabilityBlockoutSchema,
  listAvailabilityQuerySchema,
  updateAvailabilityBlockoutSchema,
} from "../../validators/availability.validators.js";
import {
  jsonBody,
  jsonResp,
  op,
  OpenApiOperation,
  sessionAuth,
  zodToPathParams,
  zodToQueryParams,
} from "../builder.js";

const blockoutResponse = { $ref: "#/components/schemas/AvailabilityBlockout" };
const settingsResponse = { $ref: "#/components/schemas/AvailabilitySettings" };
const listResponse = {
  type: "object",
  required: ["blockouts"],
  properties: {
    blockouts: {
      type: "array",
      items: blockoutResponse,
    },
  },
};
const deleteResponse = {
  type: "object",
  required: ["id", "deleted"],
  properties: {
    id: { type: "string", format: "uuid" },
    deleted: { type: "boolean" },
  },
};

export function getAvailabilityPaths(): Record<string, Record<string, OpenApiOperation>> {
  const idParam = zodToPathParams(idParamSchema);

  return {
    "/availability": {
      get: op("List availability blockouts", {
        tags: ["Availability"],
        operationId: "listAvailabilityBlockouts",
        security: sessionAuth,
        description:
          "List the caller's blockouts, or another member's when the caller can view availability.",
        parameters: zodToQueryParams(listAvailabilityQuerySchema),
        responses: jsonResp(200, listResponse),
      }),
      post: op("Create availability blockout", {
        tags: ["Availability"],
        operationId: "createAvailabilityBlockout",
        security: sessionAuth,
        description:
          "Create a one-off or recurring blockout. Set memberId to manage another member's availability.",
        requestBody: jsonBody(createAvailabilityBlockoutSchema),
        responses: jsonResp(201, blockoutResponse),
      }),
    },
    "/availability/settings": {
      get: op("Get availability settings", {
        tags: ["Availability"],
        operationId: "getAvailabilitySettings",
        security: sessionAuth,
        description: "Read conflict handling preferences for the caller or another member.",
        parameters: zodToQueryParams(availabilityMemberQuerySchema),
        responses: jsonResp(200, settingsResponse),
      }),
      put: op("Update availability settings", {
        tags: ["Availability"],
        operationId: "updateAvailabilitySettings",
        security: sessionAuth,
        description:
          "Update conflict handling preferences for the caller or another member.",
        requestBody: jsonBody(availabilitySettingsSchema),
        responses: jsonResp(200, settingsResponse),
      }),
    },
    "/availability/{id}": {
      put: op("Update availability blockout", {
        tags: ["Availability"],
        operationId: "updateAvailabilityBlockout",
        security: sessionAuth,
        description: "Update a blockout. Requires updatedAt for optimistic concurrency.",
        parameters: idParam,
        requestBody: jsonBody(updateAvailabilityBlockoutSchema),
        responses: jsonResp(200, blockoutResponse),
      }),
      delete: op("Delete availability blockout", {
        tags: ["Availability"],
        operationId: "deleteAvailabilityBlockout",
        security: sessionAuth,
        description: "Delete a blockout.",
        parameters: idParam,
        responses: jsonResp(200, deleteResponse),
      }),
    },
  };
}
