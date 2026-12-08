// SPDX-License-Identifier: AGPL-3.0-only
import { op, jsonResp, cronAuth, OpenApiOperation } from "../builder.js";

const purgeResponse = {
  type: "object" as const,
  properties: {
    purged: {
      type: "object" as const,
      description: "Rows permanently deleted per collection",
      properties: {
        songs: { type: "integer" as const },
        folders: { type: "integer" as const },
        collections: { type: "integer" as const },
        services: { type: "integer" as const },
        agendaEvents: { type: "integer" as const },
        availabilityBlockouts: { type: "integer" as const },
        reminderDispatches: { type: "integer" as const },
      },
    },
  },
};

export function getCronPaths(): Record<string, Record<string, OpenApiOperation>> {
  return {
    "/cron/purge-trash": {
      get: op("Cron: purge-trash", {
        tags: ["Cron"],
        operationId: "getCronPurgeTrash",
        security: cronAuth,
        description:
          "Trigger background job to purge soft-deleted items whose purgeAt date has expired.",
        responses: jsonResp(200, purgeResponse),
      }),
      post: op("Cron: purge-trash", {
        tags: ["Cron"],
        operationId: "postCronPurgeTrash",
        security: cronAuth,
        description:
          "Trigger background job to purge soft-deleted items whose purgeAt date has expired.",
        responses: jsonResp(200, purgeResponse),
      }),
    },
  };
}
