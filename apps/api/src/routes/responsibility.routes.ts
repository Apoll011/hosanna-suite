// SPDX-License-Identifier: AGPL-3.0-only
import { Router, type Request } from "express";
import { requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { ResponsibilityService } from "../services/responsibility.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { idParamSchema } from "../validators/common.validators.js";
import {
  createResponsibilitySchema,
  listResponsibilitiesQuerySchema,
  reorderResponsibilitiesSchema,
  updateResponsibilitySchema,
} from "../validators/responsibility.validators.js";

export const responsibilityRouter = Router();

function service(req: Request) {
  return new ResponsibilityService(req.db!, req.orgId!, req.locale);
}

responsibilityRouter.get(
  "/",
  requirePermission("responsibility.access"),
  validate({ query: listResponsibilitiesQuerySchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).list(Boolean(req.query.includeArchived)));
  }),
);

responsibilityRouter.post(
  "/",
  requirePermission("responsibility.create"),
  validate({ body: createResponsibilitySchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service(req).create(req.body));
  }),
);

responsibilityRouter.put(
  "/reorder",
  requirePermission("responsibility.update"),
  validate({ body: reorderResponsibilitiesSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).reorder(req.body.ids));
  }),
);

responsibilityRouter.put(
  "/:id",
  requirePermission("responsibility.update"),
  validate({ params: idParamSchema, body: updateResponsibilitySchema }),
  asyncHandler(async (req, res) => {
    const { updatedAt, ...patch } = req.body;
    res.json(await service(req).update(req.params.id, updatedAt, patch));
  }),
);

responsibilityRouter.delete(
  "/:id",
  requirePermission("responsibility.delete"),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service(req).archive(req.params.id));
  }),
);
