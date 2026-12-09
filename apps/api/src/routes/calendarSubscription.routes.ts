// SPDX-License-Identifier: AGPL-3.0-only
import { Router } from "express";
import { CalendarSubscriptionService } from "../services/calendarSubscription.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const calendarSubscriptionRouter = Router();

function service() {
  return new CalendarSubscriptionService();
}

calendarSubscriptionRouter.get(
  "/subscription",
  asyncHandler(async (req, res) => {
    res.json({ subscription: await service().get(req.user!.id) });
  }),
);

calendarSubscriptionRouter.post(
  "/subscription",
  asyncHandler(async (req, res) => {
    res.json({ subscription: await service().getOrCreate(req.user!.id) });
  }),
);

calendarSubscriptionRouter.post(
  "/subscription/rotate",
  asyncHandler(async (req, res) => {
    res.json({ subscription: await service().rotate(req.user!.id) });
  }),
);

calendarSubscriptionRouter.delete(
  "/subscription",
  asyncHandler(async (req, res) => {
    res.json(await service().revoke(req.user!.id));
  }),
);
