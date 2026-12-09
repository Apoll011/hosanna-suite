// SPDX-License-Identifier: AGPL-3.0-only
import { Router, type Request } from "express";
import { requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { ReportingService } from "../services/reporting.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { idParamSchema } from "../validators/common.validators.js";
import {
  confirmServiceUsageSchema,
  createManualUsageSchema,
  exportReportSchema,
  reportingPeriodQuerySchema,
  reportingSettingsSchema,
  updateManualUsageSchema,
} from "../validators/reporting.validators.js";

export const reportingRouter = Router();

function service(req: Request) {
  return new ReportingService(req.db!, req.orgId!, req.user!.id);
}

reportingRouter.use(requirePermission("reporting.access"));

reportingRouter.get(
  "/settings",
  asyncHandler(async (req, res) => {
    res.json(await service(req).settingsResponse());
  }),
);

reportingRouter.put(
  "/settings",
  requirePermission("reporting.manage"),
  validate({ body: reportingSettingsSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).updateSettings(req.body));
  }),
);

reportingRouter.get(
  "/report",
  validate({ query: reportingPeriodQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.query as {
      from?: string;
      to?: string;
      month?: string;
      categories?: string;
    };
    res.json(await service(req).getReport(query));
  }),
);

reportingRouter.get(
  "/usage",
  asyncHandler(async (req, res) => {
    const status =
      req.query.status === "manual" || req.query.status === "confirmed" ? req.query.status : "all";
    const from = typeof req.query.from === "string" ? req.query.from : undefined;
    const to = typeof req.query.to === "string" ? req.query.to : undefined;
    const period = from && to ? { from, to } : undefined;
    res.json({ records: await service(req).listUsage(status, period) });
  }),
);

reportingRouter.post(
  "/usage",
  requirePermission("reporting.manage"),
  validate({ body: createManualUsageSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service(req).createManualUsage(req.body));
  }),
);

reportingRouter.put(
  "/usage/:id",
  requirePermission("reporting.manage"),
  validate({ params: idParamSchema, body: updateManualUsageSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).updateManualUsage(req.params.id, req.body));
  }),
);

reportingRouter.delete(
  "/usage/:id",
  requirePermission("reporting.manage"),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).deleteManualUsage(req.params.id));
  }),
);

reportingRouter.post(
  "/services/:id/confirm",
  requirePermission("reporting.manage"),
  validate({ params: idParamSchema, body: confirmServiceUsageSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).confirmService(req.params.id, req.body.categories));
  }),
);

reportingRouter.delete(
  "/services/:id/confirm",
  requirePermission("reporting.manage"),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).unconfirmService(req.params.id));
  }),
);

reportingRouter.get(
  "/exports",
  asyncHandler(async (req, res) => {
    res.json({ exports: await service(req).listExports() });
  }),
);

reportingRouter.post(
  "/exports",
  requirePermission("reporting.export"),
  validate({ body: exportReportSchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const settings = await svc.getSettings();
    const categories = svc.resolveCategories(
      undefined,
      settings.enabledCategories,
      req.body.categories,
    );
    const { csv, batch } = await svc.exportReport({
      period: { from: req.body.from, to: req.body.to },
      categories,
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="hosanna-ccli-${req.body.from}-${req.body.to}.csv"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Report-Id", batch.id);
    res.setHeader("X-Content-Hash", batch.contentHash);
    res.setHeader("X-Report-Status", batch.status);
    res.send(csv);
  }),
);
