// SPDX-License-Identifier: AGPL-3.0-only
import { idParamSchema } from "../../validators/common.validators.js";
import {
  confirmServiceUsageSchema,
  createManualUsageSchema,
  exportReportSchema,
  reportingPeriodQuerySchema,
  reportingSettingsSchema,
  updateManualUsageSchema,
} from "../../validators/reporting.validators.js";
import {
  jsonBody,
  jsonResp,
  op,
  OpenApiOperation,
  sessionAuth,
  zodToPathParams,
  zodToQueryParams,
} from "../builder.js";

const settingsResponse = { $ref: "#/components/schemas/ReportingSettings" };
const usageResponse = { $ref: "#/components/schemas/SongUsageRecord" };
const reportResponse = {
  type: "object",
  required: ["report", "generatedAt", "currentMonth"],
  properties: {
    report: { $ref: "#/components/schemas/CcliReport" },
    generatedAt: { type: "string", format: "date-time" },
    currentMonth: { type: "string" },
  },
};
const usageListResponse = {
  type: "object",
  required: ["records"],
  properties: { records: { type: "array", items: usageResponse } },
};
const exportListResponse = {
  type: "object",
  required: ["exports"],
  properties: {
    exports: {
      type: "array",
      items: { $ref: "#/components/schemas/CcliReportExport" },
    },
  },
};
const confirmResponse = {
  type: "object",
  required: ["serviceId", "categories", "confirmedRecords", "removedRecords"],
  properties: {
    serviceId: { type: "string", format: "uuid" },
    categories: { type: "array", items: { type: "string" } },
    confirmedRecords: { type: "integer" },
    removedRecords: { type: "integer" },
  },
};
const csvResponse = {
  200: {
    description: "CSV prepared for manual CCLI submission (not submitted)",
    content: {
      "text/csv": {
        schema: { type: "string" },
      },
    },
  },
};

export function getReportingPaths(): Record<string, Record<string, OpenApiOperation>> {
  const idParam = zodToPathParams(idParamSchema);

  return {
    "/reporting/settings": {
      get: op("Get CCLI reporting settings", {
        tags: ["Reporting"],
        operationId: "getReportingSettings",
        security: sessionAuth,
        description:
          "Returns the organization territory, timezone, enabled CCLI usage categories, and the categories that can be confirmed from a setlist.",
        responses: jsonResp(200, settingsResponse),
      }),
      put: op("Update CCLI reporting settings", {
        tags: ["Reporting"],
        operationId: "updateReportingSettings",
        security: sessionAuth,
        description: "Requires reporting.manage.",
        requestBody: jsonBody(reportingSettingsSchema),
        responses: jsonResp(200, settingsResponse),
      }),
    },
    "/reporting/report": {
      get: op("Review CCLI reportable usage", {
        tags: ["Reporting"],
        operationId: "getCcliReport",
        security: sessionAuth,
        description:
          "Groups confirmed usage by song and category with totals, traceable occurrences, planned services, and warnings. Draft, archived, and deleted services are excluded from planned usage.",
        parameters: zodToQueryParams(reportingPeriodQuerySchema),
        responses: jsonResp(200, reportResponse),
      }),
    },
    "/reporting/usage": {
      get: op("List usage records", {
        tags: ["Reporting"],
        operationId: "listSongUsage",
        security: sessionAuth,
        description: "Optional status filter: all (default), manual, or confirmed.",
        parameters: [
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["all", "manual", "confirmed"] },
          },
          { name: "from", in: "query", schema: { type: "string", format: "date" } },
          { name: "to", in: "query", schema: { type: "string", format: "date" } },
        ],
        responses: jsonResp(200, usageListResponse),
      }),
      post: op("Add manual usage", {
        tags: ["Reporting"],
        operationId: "createManualUsage",
        security: sessionAuth,
        description:
          "Records reportable activity that cannot be inferred from a service plan, such as a distributed rehearsal copy or a Streaming Plus use. Requires reporting.manage.",
        requestBody: jsonBody(createManualUsageSchema),
        responses: jsonResp(201, usageResponse),
      }),
    },
    "/reporting/usage/{id}": {
      put: op("Correct manual usage", {
        tags: ["Reporting"],
        operationId: "updateManualUsage",
        security: sessionAuth,
        description:
          "Only manual records can be edited. Confirmed service usage must be corrected by editing the plan and confirming again. Requires reporting.manage.",
        parameters: idParam,
        requestBody: jsonBody(updateManualUsageSchema),
        responses: jsonResp(200, usageResponse),
      }),
      delete: op("Delete manual usage", {
        tags: ["Reporting"],
        operationId: "deleteManualUsage",
        security: sessionAuth,
        description: "Only manual records can be deleted. Requires reporting.manage.",
        parameters: idParam,
        responses: jsonResp(200, {
          type: "object",
          required: ["id", "deleted"],
          properties: {
            id: { type: "string", format: "uuid" },
            deleted: { type: "boolean" },
          },
        }),
      }),
    },
    "/reporting/services/{id}/confirm": {
      post: op("Confirm service usage", {
        tags: ["Reporting"],
        operationId: "confirmServiceUsage",
        security: sessionAuth,
        description:
          "Creates idempotent usage records for every song element in a published service. Church Copyright and Streaming are allowed; Streaming Plus, Rehearsal, and Music Reproduction require manual detail. Requires reporting.manage.",
        parameters: idParam,
        requestBody: jsonBody(confirmServiceUsageSchema),
        responses: jsonResp(200, confirmResponse),
      }),
      delete: op("Remove service confirmation", {
        tags: ["Reporting"],
        operationId: "unconfirmServiceUsage",
        security: sessionAuth,
        description:
          "Deletes usage records previously derived from this service. Requires reporting.manage.",
        parameters: idParam,
        responses: jsonResp(200, {
          type: "object",
          required: ["serviceId", "deleted"],
          properties: {
            serviceId: { type: "string", format: "uuid" },
            deleted: { type: "integer" },
          },
        }),
      }),
    },
    "/reporting/exports": {
      get: op("List report exports", {
        tags: ["Reporting"],
        operationId: "listCcliReportExports",
        security: sessionAuth,
        description:
          "Export history with immutable content hashes and snapshots retained server-side.",
        responses: jsonResp(200, exportListResponse),
      }),
      post: op("Export CCLI report as CSV", {
        tags: ["Reporting"],
        operationId: "exportCcliReport",
        security: sessionAuth,
        description:
          "Returns a CSV preparation aid for manual submission and records an immutable export batch. Hosanna does not submit the report to CCLI. Requires reporting.export.",
        requestBody: jsonBody(exportReportSchema),
        responses: csvResponse,
      }),
    },
  };
}
