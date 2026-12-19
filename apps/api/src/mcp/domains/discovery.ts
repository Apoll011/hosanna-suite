/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Permission-aware views of domain packs for hosanna_capabilities / permissions.
 */

import type { AppRoleId, PermissionString, RoleId, RoleSource } from "@hosanna/auth";
import { can as canRoles, resolveEffectivePermissions } from "@hosanna/auth";
import { ensureDomainPacksRegistered } from "./packs.js";
import { listDomainPacks, allPackToolGates } from "./registry.js";
import type { DomainPack, McpToolGate } from "./types.js";
import { MCP_BRAND } from "../brand.js";

type RoleUser = { role?: string | null; roles?: readonly RoleId[] | null };

export type ToolAvailability = {
  name: string;
  domainId: string;
  permission: PermissionString | null;
  requiresEntitlement: boolean;
  /** true when no permission gate, or user has the permission */
  allowed: boolean;
};

export type DomainCapabilitiesSummary = {
  id: string;
  title: string;
  description: string;
  app: string | null;
  logosKind?: "song" | "service";
  permissions: readonly PermissionString[];
  tools: Array<{
    name: string;
    permission: PermissionString | null;
    requiresEntitlement: boolean;
    allowed: boolean;
  }>;
  resources: readonly string[];
  prompts: readonly string[];
  skills: readonly string[];
};

function isAllowed(user: RoleUser | null, gate: McpToolGate): boolean {
  if (!gate.permission) return true;
  if (!user) return false;
  return canRoles(user, gate.permission);
}

export function summarizeDomainsForUser(user: RoleUser | null): DomainCapabilitiesSummary[] {
  ensureDomainPacksRegistered();
  return listDomainPacks().map((pack) => ({
    id: pack.id,
    title: pack.title,
    description: pack.description,
    app: pack.app ?? null,
    logosKind: pack.logosKind,
    permissions: pack.permissions,
    tools: pack.tools.map((gate) => ({
      name: gate.name,
      permission: gate.permission ?? null,
      requiresEntitlement: Boolean(gate.requiresEntitlement),
      allowed: isAllowed(user, gate),
    })),
    resources: pack.resources ?? [],
    prompts: pack.prompts ?? [],
    skills: pack.skills ?? [],
  }));
}

export function toolAvailabilityForUser(user: RoleUser | null): ToolAvailability[] {
  ensureDomainPacksRegistered();
  return listDomainPacks().flatMap((pack) =>
    pack.tools.map((gate) => ({
      name: gate.name,
      domainId: pack.id,
      permission: gate.permission ?? null,
      requiresEntitlement: Boolean(gate.requiresEntitlement),
      allowed: isAllowed(user, gate),
    })),
  );
}

/** Tools the model should prefer (allowed under current role). */
export function allowedToolNames(user: RoleUser | null): string[] {
  return toolAvailabilityForUser(user)
    .filter((t) => t.allowed)
    .map((t) => t.name);
}

export function permissionsReportForUser(opts: {
  roles?: RoleSource;
  orgRole?: string | null | undefined;
  appRoles?: readonly AppRoleId[] | null;
  entitled?: boolean;
}): {
  allowed: PermissionString[];
  denied: PermissionString[];
  roles: RoleId[];
  orgRole: string | null;
  appRoles: AppRoleId[];
  tools: {
    allowed: string[];
    denied: Array<{ name: string; permission: PermissionString; domainId: string }>;
  };
} {
  ensureDomainPacksRegistered();
  const report = resolveEffectivePermissions({
    roles: opts.roles,
    orgRole: opts.orgRole,
    appRoles: opts.appRoles,
  });

  const user = report.roles.length > 0 ? { roles: report.roles } : null;
  const availability = toolAvailabilityForUser(user);

  return {
    ...report,
    tools: {
      allowed: availability.filter((t) => t.allowed).map((t) => t.name),
      denied: availability
        .filter((t) => !t.allowed && t.permission)
        .map((t) => ({
          name: t.name,
          permission: t.permission!,
          domainId: t.domainId,
        })),
    },
  };
}

/** Flat tool groups for legacy capabilities shape, optionally filtered. */
export function toolGroupsFromPacks(opts?: {
  user?: RoleUser | null;
  /** When true, omit tools the user cannot call. Default false (mark via domains). */
  filterDenied?: boolean;
}): Record<string, string[]> {
  ensureDomainPacksRegistered();
  const filter = Boolean(opts?.filterDenied);
  const user = opts?.user ?? null;
  const groups: Record<string, string[]> = {};
  for (const pack of listDomainPacks()) {
    groups[pack.id] = pack.tools.filter((g) => !filter || isAllowed(user, g)).map((g) => g.name);
  }
  return groups;
}

export function hosannaBrandSnapshot() {
  return MCP_BRAND;
}

export function packCatalogSnapshot(): DomainPack[] {
  ensureDomainPacksRegistered();
  return listDomainPacks();
}

export function assertPackToolsCoverCatalog(catalogNames: readonly string[]): string[] {
  ensureDomainPacksRegistered();
  const packNames = new Set(allPackToolGates().map((t) => t.name));
  return catalogNames.filter((n) => !packNames.has(n));
}
