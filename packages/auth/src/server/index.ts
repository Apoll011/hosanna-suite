// SPDX-License-Identifier: AGPL-3.0-only
export { createAuth } from "./createAuth.js";
export type { HosannaAuth } from "./createAuth.js";
export type {
  AuthAvatarHelpers,
  AuthEmails,
  AuthOrgNotifyPayload,
  AuthSecondaryStorage,
  CreateAuthConfig,
  CreateAuthFullOptions,
  CreateAuthOptions,
  CreateAuthSlimConfig,
  CreateAuthSlimOptions,
} from "./types.js";
export { withOauthNavigationRedirect } from "../http/oauth-navigation-redirect.js";
export { wantsBrowserNavigation, isOauthAuthorizeGet } from "../http/oauth-navigation-redirect.js";
export { withAuthCors, isTrustedCorsOrigin } from "../http/cors.js";
export {
  SERVICE_SIGNATURE_HEADER,
  SERVICE_TIMESTAMP_HEADER,
  signServiceRequest,
  verifyServiceRequest,
} from "./serviceSignature.js";
