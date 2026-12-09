// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";

export const calendarFeedParamSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/, "Invalid calendar subscription token."),
});
