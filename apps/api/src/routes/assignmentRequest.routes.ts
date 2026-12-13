// SPDX-License-Identifier: AGPL-3.0-only
import { Router } from "express";
import { requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AssignmentRequestService } from "../services/assignmentRequest.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { z } from "zod";

export const assignmentRequestRouter = Router();

const responseSchema = z.object({ responseStatus: z.enum(["accepted", "declined"]) });
const notifySchema = z.object({ eventId: z.string().min(1) });

assignmentRequestRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await new AssignmentRequestService(req.db!, req.orgId!, req.user!, req.locale).list());
  }),
);

assignmentRequestRouter.post(
  "/notify",
  requirePermission("notification.sent"),
  validate({ body: notifySchema }),
  asyncHandler(async (req, res) => {
    res.json(
      await new AssignmentRequestService(
        req.db!,
        req.orgId!,
        req.user!,
        req.locale,
      ).notifyPending(req.body.eventId),
    );
  }),
);

assignmentRequestRouter.post(
  "/:eventId/:responsibilityId/respond",
  validate({
    params: z.object({ eventId: z.string().min(1), responsibilityId: z.string().min(1) }),
    body: responseSchema,
  }),
  asyncHandler(async (req, res) => {
    res.json(
      await new AssignmentRequestService(req.db!, req.orgId!, req.user!, req.locale).respond(
        req.params.eventId,
        req.params.responsibilityId,
        req.body.responseStatus,
      ),
    );
  }),
);
