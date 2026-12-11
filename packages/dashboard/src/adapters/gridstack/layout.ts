import type { GridStackWidget } from "gridstack";
import { applyWidgetGeometry } from "../../core/operations.js";
import type { DashboardLayout } from "../../core/types.js";

export function gridstackLayout(
  nodes: readonly Pick<GridStackWidget, "id" | "x" | "y" | "w" | "h">[],
  layout: DashboardLayout,
): DashboardLayout {
  const updates = nodes.flatMap((node) => {
    if (
      typeof node.id !== "string" ||
      typeof node.x !== "number" ||
      typeof node.y !== "number" ||
      typeof node.w !== "number" ||
      typeof node.h !== "number"
    )
      return [];
    return [{ instanceId: node.id, x: node.x, y: node.y, w: node.w, h: node.h }];
  });
  return applyWidgetGeometry(layout, updates);
}
