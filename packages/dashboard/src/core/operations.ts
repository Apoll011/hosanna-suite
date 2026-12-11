import { normalizeLayout } from "./normalization.js";
import type { WidgetRegistry } from "./registry.js";
import type { DashboardLayout, WidgetInstance } from "./types.js";
export function addWidget(
  layout: DashboardLayout,
  widget: string,
  registry: WidgetRegistry,
  instanceId: string,
): DashboardLayout {
  const definition = registry.get(widget);
  if (!definition || (definition.singleton && layout.items.some((item) => item.widget === widget)))
    return layout;
  return normalizeLayout(
    {
      ...layout,
      items: [
        ...layout.items,
        {
          instanceId,
          widget,
          x: 0,
          y: 0,
          ...definition.defaultSize,
          ...(definition.config?.defaults
            ? { config: structuredClone(definition.config.defaults) }
            : {}),
          ...(definition.defaultData ? { data: structuredClone(definition.defaultData) } : {}),
        },
      ],
    },
    registry,
  );
}
export function removeWidget(layout: DashboardLayout, instanceId: string): DashboardLayout {
  return { ...layout, items: layout.items.filter((item) => item.instanceId !== instanceId) };
}
export function applyWidgetGeometry(
  layout: DashboardLayout,
  updates: readonly Pick<WidgetInstance, "instanceId" | "x" | "y" | "w" | "h">[],
): DashboardLayout {
  const byId = new Map(updates.map((item) => [item.instanceId, item]));
  let changed = false;
  const items = layout.items.map((item) => {
    const update = byId.get(item.instanceId);
    if (!update) return item;
    if (
      item.x === update.x &&
      item.y === update.y &&
      item.w === update.w &&
      item.h === update.h
    )
      return item;
    changed = true;
    return { ...item, x: update.x, y: update.y, w: update.w, h: update.h };
  });
  return changed ? { ...layout, items } : layout;
}
export function updateWidget(
  layout: DashboardLayout,
  instanceId: string,
  patch: Partial<WidgetInstance>,
  registry: WidgetRegistry,
): DashboardLayout {
  return normalizeLayout(
    {
      ...layout,
      items: layout.items.map((item) =>
        item.instanceId === instanceId
          ? { ...item, ...patch, instanceId: item.instanceId, widget: item.widget }
          : item,
      ),
    },
    registry,
  );
}
