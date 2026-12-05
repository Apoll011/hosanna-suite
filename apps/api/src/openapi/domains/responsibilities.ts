// SPDX-License-Identifier: AGPL-3.0-only
import { idParamSchema } from "../../validators/common.validators.js";
import {
  createResponsibilitySchema,
  listResponsibilitiesQuerySchema,
  reorderResponsibilitiesSchema,
  updateResponsibilitySchema,
} from "../../validators/responsibility.validators.js";
import {
  jsonBody,
  jsonResp,
  op,
  OpenApiOperation,
  sessionAuth,
  zodToPathParams,
  zodToQueryParams,
} from "../builder.js";

const definitionResponse = { $ref: "#/components/schemas/ResponsibilityDefinition" };
const listResponse = {
  type: "object",
  required: ["responsibilities"],
  properties: {
    responsibilities: {
      type: "array",
      items: definitionResponse,
    },
  },
};

export function getResponsibilityPaths(): Record<string, Record<string, OpenApiOperation>> {
  const idParam = zodToPathParams(idParamSchema);

  return {
    "/responsibilities": {
      get: op("List responsibilities", {
        tags: ["Responsibilities"],
        operationId: "listResponsibilities",
        security: sessionAuth,
        description: "List organization responsibility definitions in display order.",
        parameters: zodToQueryParams(listResponsibilitiesQuerySchema),
        responses: jsonResp(200, listResponse),
      }),
      post: op("Create responsibility", {
        tags: ["Responsibilities"],
        operationId: "createResponsibility",
        security: sessionAuth,
        description: "Create a responsibility definition with an optional pool and strategy.",
        requestBody: jsonBody(createResponsibilitySchema),
        responses: jsonResp(201, definitionResponse),
      }),
    },
    "/responsibilities/reorder": {
      put: op("Reorder responsibilities", {
        tags: ["Responsibilities"],
        operationId: "reorderResponsibilities",
        security: sessionAuth,
        description: "Replace the active definition order with the supplied id sequence.",
        requestBody: jsonBody(reorderResponsibilitiesSchema),
        responses: jsonResp(200, listResponse),
      }),
    },
    "/responsibilities/{id}": {
      put: op("Update responsibility", {
        tags: ["Responsibilities"],
        operationId: "updateResponsibility",
        security: sessionAuth,
        description:
          "Update fields, archive with archived=true, or restore with archived=false. Requires updatedAt.",
        parameters: idParam,
        requestBody: jsonBody(updateResponsibilitySchema),
        responses: jsonResp(200, definitionResponse),
      }),
      delete: op("Archive responsibility", {
        tags: ["Responsibilities"],
        operationId: "archiveResponsibility",
        security: sessionAuth,
        description: "Soft-archive a responsibility. Events keep their existing assignments.",
        parameters: idParam,
        responses: jsonResp(200, definitionResponse),
      }),
    },
  };
}
