// SPDX-License-Identifier: AGPL-3.0-only
import { Router } from "express";
import { z } from "zod";
import { requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AgendaEventService } from "../services/agendaEvent.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { idParamSchema } from "../validators/common.validators.js";
import { listAgendaEventsQuerySchema } from "../validators/agendaEvent.validators.js";

export const agendaEventRouter = Router();

agendaEventRouter.get(
  "/",
  requirePermission("agenda.access"),
  validate({ query: listAgendaEventsQuerySchema }),
  asyncHandler(async (req, res) => {
    const service = new AgendaEventService(req.db!, req.locale);
    res.json(await service.list(req.query as z.infer<typeof listAgendaEventsQuerySchema>));
  }),
);

agendaEventRouter.get(
  "/mine",
  requirePermission("agenda.access"),
  validate({ query: listAgendaEventsQuerySchema }),
  asyncHandler(async (req, res) => {
    const service = new AgendaEventService(req.db!, req.locale);
    res.json(
      await service.listForMember(
        req.orgId!,
        req.user!.id,
        req.query as z.infer<typeof listAgendaEventsQuerySchema>,
      ),
    );
  }),
);

agendaEventRouter.get(
  "/:id",
  requirePermission("agenda.access"),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const service = new AgendaEventService(req.db!, req.locale);
    res.json(await service.getById(req.params.id));
  }),
);
