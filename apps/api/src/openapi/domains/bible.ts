// SPDX-License-Identifier: AGPL-3.0-only
import {
  bibleBooksResponseSchema,
  bibleChapterParamsSchema,
  bibleChapterResponseSchema,
  bibleVersionQuerySchema,
  bibleVersionsResponseSchema,
} from "../../validators/bible.validators.js";
import {
  jsonResp,
  op,
  sessionAuth,
  zodToPathParams,
  zodToQueryParams,
  type OpenApiOperation,
} from "../builder.js";

export function getBiblePaths(): Record<string, Record<string, OpenApiOperation>> {
  return {
    "/bible/versions": {
      get: op("List available Bible translations", {
        tags: ["Bible"],
        operationId: "listBibleVersions",
        security: sessionAuth,
        description:
          "Returns available PLVictor Bible translations. Only translations marked available are returned.",
        responses: jsonResp(200, bibleVersionsResponseSchema),
      }),
    },
    "/bible/books": {
      get: op("List Bible books", {
        tags: ["Bible"],
        operationId: "listBibleBooks",
        security: sessionAuth,
        description: "Returns the canonical book catalogue for the requested translation.",
        parameters: zodToQueryParams(bibleVersionQuerySchema),
        responses: jsonResp(200, bibleBooksResponseSchema),
      }),
    },
    "/bible/books/{book}/chapters/{chapter}": {
      get: op("Get a Bible chapter", {
        tags: ["Bible"],
        operationId: "getBibleChapter",
        security: sessionAuth,
        description: "Returns the verses of a chapter for the requested translation.",
        parameters: [
          ...zodToPathParams(bibleChapterParamsSchema),
          ...zodToQueryParams(bibleVersionQuerySchema),
        ],
        responses: jsonResp(200, bibleChapterResponseSchema),
      }),
    },
  };
}
