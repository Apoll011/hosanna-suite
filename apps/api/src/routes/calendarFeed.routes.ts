// SPDX-License-Identifier: AGPL-3.0-only
import { Router } from "express";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { calendarFeedLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { CalendarFeedService } from "../services/calendarFeed.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";
import { calendarFeedParamSchema } from "../validators/calendar.validators.js";

export const calendarFeedRouter = Router();

function etagMatches(header: string | undefined, etag: string): boolean {
  if (!header) return false;
  return header
    .split(",")
    .map((value) => value.trim())
    .some((value) => value === "*" || value === etag || value === `W/${etag}`);
}

calendarFeedRouter.get(
  "/subscriptions/:token.ics",
  calendarFeedLimiter,
  validate({ params: calendarFeedParamSchema }),
  asyncHandler(async (req, res) => {
    const token = typeof req.params.token === "string" ? req.params.token : "";
    const feed = await new CalendarFeedService().generate(token);
    if (!feed) {
      throw AppError.notFound(
        "CALENDAR_SUBSCRIPTION_NOT_FOUND",
        t(req.locale ?? DEFAULT_LOCALE, "error.resource_not_found"),
      );
    }

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="hosanna-calendar.ics"');
    res.setHeader("Cache-Control", "private, no-cache, max-age=0, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.setHeader("ETag", feed.etag);
    res.setHeader("Last-Modified", feed.lastModified.toUTCString());

    if (etagMatches(req.headers["if-none-match"], feed.etag)) {
      res.status(304).end();
      return;
    }

    res.send(feed.body);
  }),
);
