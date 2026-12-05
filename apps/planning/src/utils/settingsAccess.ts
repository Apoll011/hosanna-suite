/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export const PLANNING_SETTINGS_TAB_IDS = [
  "app",
  "services",
  "eventTypes",
  "responsibilities",
  "features",
  "about",
] as const;

export type PlanningSettingsTabId = (typeof PLANNING_SETTINGS_TAB_IDS)[number];

export interface PlanningSettingsAccess {
  canManage: boolean;
  online: boolean;
}

const TAB_RULES: Record<
  PlanningSettingsTabId,
  { requiresManage: boolean; requiresNetwork: boolean }
> = {
  app: { requiresManage: false, requiresNetwork: false },
  services: { requiresManage: true, requiresNetwork: true },
  eventTypes: { requiresManage: true, requiresNetwork: true },
  responsibilities: { requiresManage: true, requiresNetwork: true },
  features: { requiresManage: false, requiresNetwork: false },
  about: { requiresManage: false, requiresNetwork: false },
};

export function isPlanningSettingsTab(value: string | null): value is PlanningSettingsTabId {
  return value !== null && (PLANNING_SETTINGS_TAB_IDS as readonly string[]).includes(value);
}

export function planningSettingsTabNeedsManage(tab: PlanningSettingsTabId): boolean {
  return TAB_RULES[tab].requiresManage;
}

export function canEditPlanningSettingsTab(
  tab: PlanningSettingsTabId,
  access: Pick<PlanningSettingsAccess, "canManage">,
): boolean {
  return !TAB_RULES[tab].requiresManage || access.canManage;
}

export function isPlanningSettingsTabDisabled(
  tab: PlanningSettingsTabId,
  access: Pick<PlanningSettingsAccess, "online">,
): boolean {
  return TAB_RULES[tab].requiresNetwork && !access.online;
}

export function resolvePlanningSettingsTab(
  requested: string | null,
  access: PlanningSettingsAccess,
): PlanningSettingsTabId {
  if (!isPlanningSettingsTab(requested)) return "app";
  if (isPlanningSettingsTabDisabled(requested, access)) return "app";
  return requested;
}
