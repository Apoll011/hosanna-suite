// SPDX-License-Identifier: AGPL-3.0-only
export interface AnalyticsUserProfile {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  emailVerified?: boolean | null;
  twoFactorEnabled?: boolean | null;
  createdAt?: string | Date | null;
  roles?: readonly string[] | null;
  role?: string | null;
}

export interface AnalyticsOrganizationProfile {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
  logo?: string | null;
  createdAt?: string | Date | null;
  metadata?: unknown;
  members?: readonly unknown[] | null;
  teams?: readonly unknown[] | null;
}

export interface BuildPersonPropertiesOptions {
  roles?: readonly string[] | null;
  primaryRole?: string | null;
  organization?: AnalyticsOrganizationProfile | null;
  extra?: Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      return asRecord(JSON.parse(value) as unknown);
    } catch {
      return {};
    }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function toIsoString(value: string | Date): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export function normalizeAnalyticsRoles(
  roles: readonly string[] | null | undefined,
  fallbackRole?: string | null,
): string[] {
  const source =
    roles && roles.length > 0
      ? roles.flatMap((value) => (typeof value === "string" ? value.split(",") : []))
      : fallbackRole
        ? fallbackRole.split(",")
        : [];
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of source) {
    const token = raw.trim();
    if (!token || seen.has(token)) continue;
    seen.add(token);
    normalized.push(token);
  }
  return normalized;
}

export function buildPersonProperties(
  user: AnalyticsUserProfile | null | undefined,
  options: BuildPersonPropertiesOptions = {},
): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  if (!user) return { ...options.extra };

  if (user.name) properties.name = user.name;
  if (user.email) properties.email = user.email;
  if (user.image) properties.image = user.image;
  if (typeof user.emailVerified === "boolean") {
    properties.email_verified = user.emailVerified;
  }
  if (typeof user.twoFactorEnabled === "boolean") {
    properties.two_factor_enabled = user.twoFactorEnabled;
  }
  if (user.createdAt) {
    const createdAt = toIsoString(user.createdAt);
    if (createdAt) properties.created_at = createdAt;
  }

  const roles = normalizeAnalyticsRoles(options.roles ?? user.roles, user.role);
  const primaryRole =
    options.primaryRole ?? user.role ?? (roles.length > 0 ? roles[0] : null) ?? null;
  properties.roles = roles;
  if (primaryRole) properties.role = primaryRole;
  properties.role_count = roles.length;

  const organization = options.organization;
  if (organization) {
    if (organization.id) properties.organization_id = organization.id;
    if (organization.name) properties.organization_name = organization.name;
    if (organization.slug) properties.organization_slug = organization.slug;
    if (organization.logo) properties.organization_logo = organization.logo;
  }

  return { ...properties, ...options.extra };
}

export function buildOrganizationProperties(
  organization: AnalyticsOrganizationProfile | null | undefined,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  if (!organization) return { ...extra };

  if (organization.name) properties.name = organization.name;
  if (organization.slug) properties.slug = organization.slug;
  if (organization.logo) properties.logo = organization.logo;
  if (organization.createdAt) {
    const createdAt = toIsoString(organization.createdAt);
    if (createdAt) properties.created_at = createdAt;
  }
  if (Array.isArray(organization.members)) {
    properties.member_count = organization.members.length;
  }
  if (Array.isArray(organization.teams)) {
    properties.team_count = organization.teams.length;
    const teamNames = organization.teams
      .map((team) => {
        const record = asRecord(team);
        return typeof record.name === "string" && record.name.trim() ? record.name.trim() : null;
      })
      .filter((name): name is string => Boolean(name));
    if (teamNames.length > 0) properties.teams = teamNames;
  }

  const metadata = asRecord(organization.metadata);
  if (typeof metadata.description === "string" && metadata.description) {
    properties.description = metadata.description;
  }
  if (typeof metadata.shortName === "string" && metadata.shortName) {
    properties.short_name = metadata.shortName;
  }
  const settings = asRecord(metadata.settings);
  const general = asRecord(settings.general);
  if (typeof general.locale === "string" && general.locale) {
    properties.locale = general.locale;
  }
  if (typeof general.timezone === "string" && general.timezone) {
    properties.timezone = general.timezone;
  }
  if (typeof general.weekStartsOn === "number") {
    properties.week_starts_on = general.weekStartsOn;
  }

  return { ...properties, ...extra };
}

export function identifyUserWithOrganization(
  client: {
    identify(distinctId: string, properties?: Record<string, unknown>): void;
    group(groupType: string, groupKey: string, properties?: Record<string, unknown>): void;
  },
  distinctId: string,
  user: AnalyticsUserProfile | null | undefined,
  options: BuildPersonPropertiesOptions = {},
): void {
  if (!distinctId) return;
  client.identify(distinctId, buildPersonProperties(user, options));
  const organization = options.organization;
  if (organization?.id) {
    client.group("organization", organization.id, buildOrganizationProperties(organization));
  }
}
