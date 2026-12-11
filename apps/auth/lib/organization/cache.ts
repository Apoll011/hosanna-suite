// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Persist active org + org list so account pages paint instantly while network refreshes.
 */

import { canUseStorage, readJson, removeKey, writeJson } from "@/lib/utils/local-storage";

export type CachedOrgSummary = {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
};

export type CachedOrgMember = {
  id: string;
  userId: string;
  role: string;
  createdAt?: string | Date;
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
};

export type CachedActiveOrganization = CachedOrgSummary & {
  metadata?: unknown;
  members?: CachedOrgMember[];
  /** Signed-in member snapshot, kept so permission gates hydrate before refresh. */
  viewer?: CachedOrgMember;
};

const ORG_KEY = "hosanna.auth.cached_active_org";
const ORGS_KEY = "hosanna.auth.cached_org_list";

export function readCachedActiveOrg(): CachedActiveOrganization | null {
  const parsed = readJson<CachedActiveOrganization>(ORG_KEY);
  if (!parsed || typeof parsed.id !== "string" || typeof parsed.slug !== "string") return null;
  delete parsed.members;
  if (
    parsed.viewer &&
    (typeof parsed.viewer.userId !== "string" || typeof parsed.viewer.role !== "string")
  ) {
    delete parsed.viewer;
  }
  return parsed;
}

export function writeCachedActiveOrg(
  org: CachedActiveOrganization | null,
  viewer?: CachedOrgMember | null,
): void {
  if (!org) {
    removeKey(ORG_KEY);
    return;
  }
  writeJson(ORG_KEY, {
    id: org.id,
    name: org.name,
    slug: org.slug,
    logo: org.logo ?? null,
    metadata: org.metadata,
    ...(viewer ? { viewer } : {}),
  });
}

export function readCachedOrgList(): CachedOrgSummary[] | null {
  const parsed = readJson<CachedOrgSummary[]>(ORGS_KEY);
  return Array.isArray(parsed) ? parsed : null;
}

export function writeCachedOrgList(orgs: CachedOrgSummary[]): void {
  writeJson(ORGS_KEY, orgs);
}

export function clearCachedOrg(): void {
  if (!canUseStorage()) return;
  removeKey(ORG_KEY);
  removeKey(ORGS_KEY);
}
