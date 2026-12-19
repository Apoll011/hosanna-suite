// SPDX-License-Identifier: AGPL-3.0-only
export { ac, allPermissions, statement, toPermissionRequest } from "./authorization/permission.js";
export type {
  ActionFor,
  PermissionRequest,
  PermissionString,
  Resource,
} from "./authorization/permission.js";

export {
  BASELINE_ROLE,
  OWNER_ROLE,
  ROLE_PRESETS,
  ROLE_PRIORITY,
  admin,
  orgAdmin,
  orgInviter,
  orgMember,
  orgMemberViewer,
  owner,
  planningAdministrator,
  teamEditor,
  teamManager,
  teamViewer,
  roles,
} from "./authorization/roles.js";
export type { AppRole, RoleId, RolePresetId } from "./authorization/roles.js";

export {
  can,
  canAll,
  canAny,
  canAssignRole,
  effectivePermissions,
  hasRole,
  hasUnscopedTeamPermission,
  isOwner,
  normalizeAssignedRoles,
  parseRoles,
  permissionsForRole,
  primaryRole,
  resolveRoles,
  serializeAssignedRoles,
  serializeRoles,
} from "./authorization/access.js";
export type { RoleSource } from "./authorization/access.js";

export { whereMemberHasAnyRole } from "./authorization/roleQuery.js";
export { canManageTeam } from "./authorization/teamPolicy.js";
export type { TeamAction } from "./authorization/teamPolicy.js";

export {
  DOMAINS,
  allDomainPermissions,
  domainForLogosKind,
  domainForPermissionResource,
  domainIdForPermission,
  getDomain,
  logosKindForDomain,
  permissionsForDomain,
} from "./authorization/domains.js";
export type { DomainDefinition, DomainId, SuiteAppId } from "./authorization/domains.js";

export {
  APP_ROLE_PERMISSIONS,
  permissionsForAppRole,
  permissionsForOrgRole,
  resolveEffectivePermissions,
} from "./authorization/appRoles.js";
export type { AppRoleId } from "./authorization/appRoles.js";

export { SUITE_APP_REGISTRY, getSuiteApp, getSuiteAppUrl, listSuiteApps } from "./suite/apps.js";
export type {
  SuiteAppDefinition,
  SuiteAppDto,
  SuiteAppLogoHost,
  SuiteAppPalette,
  SuiteAppStatus,
  SuiteAppUrlEnv,
} from "./suite/apps.js";

export {
  applySuiteAppAccent,
  brandTokensFromAccent,
  getSuiteAppAccent,
  getSuiteAppBrandTokens,
  suiteAppAccentCssVars,
  suiteAppAccentDarkCssVars,
  suiteAppAccentStyle,
} from "./suite/accent.js";
export type { SuiteAppBrandTokens } from "./suite/accent.js";

export { pluginLocaleOverrides } from "./i18n/plugin-locale-overrides.js";
export { RESPONSIBILITIES } from "./authorization/responsibilities.js";
export {
  defaultResponsibilityDefinitions,
  resolveResponsibilityLocale,
} from "./authorization/responsibilities.js";
export type {
  DefaultResponsibilityDefinition,
  ResponsibilityLocale,
} from "./authorization/responsibilities.js";
export { CURRENT_DPA_VERSION, CURRENT_TERMS_VERSION } from "./legal/terms.js";

export {
  CROSS_APP_KEYS,
  DEFAULT_PERSONAL_SETTINGS,
  PERSONAL_SETTINGS_KEY,
  THEME_BG,
  THEME_COOKIE,
  applyDocumentTheme,
  applyScopeMigrations,
  buildThemeBootScript,
  clearPersonalSettingsCache,
  configurePersonalSettings,
  createAppSettingsAccessor,
  defineAppSettingsScope,
  getAppSettings,
  getPersistedSettingsJson,
  getPersonalSettings,
  getRegisteredAppSettingsScope,
  getRegisteredAppSettingsScopes,
  isAppSettingsScopeRegistered,
  isCrossAppKey,
  mergeAppSettingsMaps,
  mergePersonalSettingsPreservingApps,
  parseSettingsJson,
  registerAppSettingsScope,
  readThemeCookie,
  reloadPersonalSettingsFromCache,
  resetPersonalSettings,
  resolveAppSettingsScope,
  resolveDarkMode,
  runThemeTransition,
  subscribeAppSettings,
  subscribePersonalSettings,
  syncSettingsFromMetadata,
  syncThemeFromSharedCookie,
  updateAppSetting,
  updateAppSettings,
  updateAppSettingsSafe,
  updatePersonalSetting,
  updatePersonalSettings,
  updatePersonalSettingsSafe,
  writeThemeCookie,
  type AppSettingsAccessor,
  type AppSettingsMap,
  type AppSettingsScope,
  type AppSettingsScopeId,
  type CrossAppKey,
  type PersonalLanguage,
  type PersonalSettings,
  type PersonalSettingsHost,
  type PersonalTheme,
} from "./personal-settings/index.js";

export {
  hasUsableImage,
  normalizeExternalEmail,
  normalizeExternalString,
  normalizeGoogleProfile,
  sanitizeExternalImageUrl,
  sanitizeImageUrl,
  sanitizeStoredImageUrl,
  type ExternalProfileInput,
  type NormalizedGoogleProfile,
  type SanitizeImageUrlOptions,
} from "./profile/externalProfile.js";
