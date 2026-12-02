/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { createHosannaAuthClient, getAuthAppUrl } from "@hosanna/auth/client";

/**
 * Studio Better Auth client — always targets the auth app host.
 * getSession / organization.* / subscription.* / 2FA all go here, never the API.
 */
export const authClient = createHosannaAuthClient({
  baseURL: getAuthAppUrl(),
});

export type { Session, User } from "better-auth";
