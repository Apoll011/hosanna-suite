// SPDX-License-Identifier: AGPL-3.0-only
import { Router, type Request } from "express";
import { can, requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AvailabilityService } from "../services/availability.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";
import { t } from "../lib/i18n.js";
import { idParamSchema } from "../validators/common.validators.js";
import {
  availabilityMemberQuerySchema,
  availabilitySettingsSchema,
  createAvailabilityBlockoutSchema,
  listAvailabilityQuerySchema,
  updateAvailabilityBlockoutSchema,
} from "../validators/availability.validators.js";

export const availabilityRouter = Router();

function service(req: Request) {
  return new AvailabilityService(req.db!, req.orgId!, req.user!.id, req.locale);
}

function canManage(req: Request) {
  return can(req.user!, "availability.manage");
}

function canView(req: Request) {
  return can(req.user!, "availability.view") || canManage(req);
}

availabilityRouter.use(requirePermission("availability.self"));

availabilityRouter.get(
  "/",
  validate({ query: listAvailabilityQuerySchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const self = await svc.selfMemberId();
    const memberId = req.query.memberId as string | undefined;
    if (memberId && memberId !== self && !canView(req)) {
      throw AppError.forbidden(t(req.locale, "availability.forbidden"));
    }
    res.json(
      await svc.list({
        memberId: memberId ?? self,
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
      }),
    );
  }),
);

availabilityRouter.post(
  "/",
  validate({ body: createAvailabilityBlockoutSchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const self = await svc.selfMemberId();
    if (req.body.memberId && req.body.memberId !== self && !canManage(req)) {
      throw AppError.forbidden(t(req.locale, "availability.forbidden"));
    }
    res.status(201).json(await svc.create(req.body));
  }),
);

availabilityRouter.get(
  "/settings",
  validate({ query: availabilityMemberQuerySchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const self = await svc.selfMemberId();
    const memberId = req.query.memberId as string | undefined;
    if (memberId && memberId !== self && !canView(req)) {
      throw AppError.forbidden(t(req.locale, "availability.forbidden"));
    }
    res.json(await svc.getSettings(memberId));
  }),
);

availabilityRouter.put(
  "/settings",
  validate({ body: availabilitySettingsSchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const self = await svc.selfMemberId();
    if (req.body.memberId && req.body.memberId !== self && !canManage(req)) {
      throw AppError.forbidden(t(req.locale, "availability.forbidden"));
    }
    res.json(await svc.updateSettings(req.body));
  }),
);

availabilityRouter.put(
  "/:id",
  validate({ params: idParamSchema, body: updateAvailabilityBlockoutSchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const self = await svc.selfMemberId();
    const { updatedAt, ...patch } = req.body;
    res.json(
      await svc.update(req.params.id, updatedAt, patch, {
        memberId: self,
        canManage: canManage(req),
      }),
    );
  }),
);

availabilityRouter.delete(
  "/:id",
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const svc = service(req);
    const self = await svc.selfMemberId();
    res.json(
      await svc.delete(req.params.id, {
        memberId: self,
        canManage: canManage(req),
      }),
    );
  }),
);
