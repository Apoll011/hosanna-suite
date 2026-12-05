/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ResponsibilityCategory, ResponsibilityConflict } from "@hosanna/workspace-data/types";

export function resolveExclusiveConflictLabels(
  conflicts: ResponsibilityConflict[],
  categoriesById: Record<string, Pick<ResponsibilityCategory, "label">>,
  fallbackLabel: string,
): string[] {
  return [
    ...new Set(
      conflicts
        .filter((conflict) => conflict.reason === "exclusive")
        .map((conflict) => categoriesById[conflict.definitionId]?.label ?? fallbackLabel),
    ),
  ];
}
