import type { DashboardLayout, WidgetInstance } from "@hosanna/dashboard/core";
import { planningDashboardRegistry } from "@hosanna/dashboard/catalogs/planning";

export type PlanningDashboardPreset = "service-first" | "event-first" | "timeline-first";

const PRESET_WIDGETS: Record<PlanningDashboardPreset, Array<[string, number, number, number, number]>> = {
  "service-first": [
    ["planning.next-service", 0, 0, 6, 3],
    ["planning.next-event", 6, 0, 6, 3],
    ["planning.event-details", 0, 3, 6, 3],
    ["planning.todo", 6, 3, 6, 3],
  ],
  "event-first": [
    ["planning.next-event", 0, 0, 7, 3],
    ["planning.next-service", 7, 0, 5, 3],
    ["planning.event-details", 0, 3, 8, 3],
    ["planning.todo", 8, 3, 4, 3],
  ],
  "timeline-first": [
    ["planning.upcoming-activity", 0, 0, 8, 5],
    ["planning.next-service", 8, 0, 4, 2],
    ["planning.next-event", 8, 2, 4, 3],
    ["planning.event-details", 0, 5, 8, 3],
    ["planning.todo", 8, 5, 4, 3],
  ],
};

export function buildPlanningDashboardPreset(
  preset: PlanningDashboardPreset,
): DashboardLayout {
  const items: WidgetInstance[] = PRESET_WIDGETS[preset].map(
    ([widget, x, y, w, h], index) => {
      const definition = planningDashboardRegistry.get(widget);
      return {
        instanceId: `${widget}:${preset}:${index}`,
        widget,
        x,
        y,
        w,
        h,
        ...(definition?.config?.defaults
          ? { config: structuredClone(definition.config.defaults) }
          : {}),
        ...(definition?.defaultData ? { data: structuredClone(definition.defaultData) } : {}),
      };
    },
  );
  return { version: 1, items, hidden: [], seen: planningDashboardRegistry.list().map((w) => w.id) };
}

export function movePlanningWidget(
  layout: DashboardLayout,
  instanceId: string,
  direction: "up" | "down",
): DashboardLayout {
  const items = [...layout.items].sort(
    (a, b) => a.y - b.y || a.x - b.x || a.instanceId.localeCompare(b.instanceId),
  );
  const index = items.findIndex((item) => item.instanceId === instanceId);
  const nextIndex = index + (direction === "up" ? -1 : 1);
  if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return layout;
  const current = items[index]!;
  items[index] = items[nextIndex]!;
  items[nextIndex] = current;
  return {
    ...layout,
    items: items.map((item, position) => ({ ...item, x: 0, y: position * 8 })),
  };
}

export function readTodoItems(data: Record<string, unknown> | undefined): TodoItem[] {
  const items = data?.items;
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item): item is TodoItem =>
      typeof item === "object" &&
      item !== null &&
      !Array.isArray(item) &&
      typeof (item as Record<string, unknown>).id === "string" &&
      typeof (item as Record<string, unknown>).title === "string" &&
      typeof (item as Record<string, unknown>).done === "boolean",
  );
}

export type TodoItem = { id: string; title: string; done: boolean };
