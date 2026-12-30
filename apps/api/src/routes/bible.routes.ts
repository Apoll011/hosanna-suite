// SPDX-License-Identifier: AGPL-3.0-only
import { Router, type Response } from "express";
import { BibleServiceError, getPlvictorBibleClient } from "../lib/plvictorBible.js";
import { assertUser } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";
import {
  bibleChapterParamsSchema,
  bibleVersionQuerySchema,
  type BibleChapterParams,
  type BibleVersionQuery,
} from "../validators/bible.validators.js";

export const bibleRouter = Router();

bibleRouter.use(assertUser);

function abortSignalForResponse(res: Response) {
  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.on("close", onClose);
  return {
    signal: controller.signal,
    cleanup: () => res.off("close", onClose),
  };
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof BibleServiceError) {
    switch (error.code) {
      case "not_configured":
        return new AppError(503, "BIBLE_NOT_CONFIGURED", "Bible service is not configured.");
      case "timeout":
        return new AppError(504, "BIBLE_TIMEOUT", "Bible service timed out.");
      case "aborted":
        return new AppError(408, "BIBLE_TIMEOUT", "Bible request was cancelled.");
      case "not_found":
        return new AppError(404, "BIBLE_NOT_FOUND", "Bible passage not found.");
      case "invalid_request":
        return new AppError(400, "VALIDATION_ERROR", "Bible reference was rejected.");
      case "invalid_response":
        return new AppError(
          502,
          "BIBLE_INVALID_RESPONSE",
          "Bible service returned an invalid response.",
        );
      default:
        return new AppError(502, "BIBLE_UNAVAILABLE", "Bible service is unavailable.");
    }
  }
  return new AppError(502, "BIBLE_UNAVAILABLE", "Bible service is unavailable.");
}

bibleRouter.get(
  "/versions",
  asyncHandler(async (_req, res) => {
    const { signal, cleanup } = abortSignalForResponse(res);
    try {
      const response = await getPlvictorBibleClient().listVersions({ signal });
      res.json({
        ...response,
        data: {
          ...response.data,
          versions: response.data.versions.filter((version) => version.available),
        },
      });
    } catch (error) {
      throw toAppError(error);
    } finally {
      cleanup();
    }
  }),
);

bibleRouter.get(
  "/books",
  validate({ query: bibleVersionQuerySchema }),
  asyncHandler(async (req, res) => {
    const { version } = req.query as unknown as BibleVersionQuery;
    const { signal, cleanup } = abortSignalForResponse(res);
    try {
      const response = await getPlvictorBibleClient().listBooks(version, { signal });
      res.json(response);
    } catch (error) {
      throw toAppError(error);
    } finally {
      cleanup();
    }
  }),
);

bibleRouter.get(
  "/books/:book/chapters/:chapter",
  validate({ params: bibleChapterParamsSchema, query: bibleVersionQuerySchema }),
  asyncHandler(async (req, res) => {
    const { book, chapter } = req.params as unknown as BibleChapterParams;
    const { version } = req.query as unknown as BibleVersionQuery;
    const { signal, cleanup } = abortSignalForResponse(res);
    try {
      const response = await getPlvictorBibleClient().getChapter(book, chapter, version, {
        signal,
      });
      res.json(response);
    } catch (error) {
      throw toAppError(error);
    } finally {
      cleanup();
    }
  }),
);
