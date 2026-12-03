/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { canAny, type PermissionString } from "@hosanna/auth";

export const PLANNING_ANALYTICS_PERMISSIONS: readonly PermissionString[] = [
  "service.access",
  "agenda.access",
];

export function canViewPlanningAnalytics(roleSource: string | null | undefined): boolean {
  return canAny(roleSource, PLANNING_ANALYTICS_PERMISSIONS);
}
