import type { DashboardLayout, WidgetInstance } from "@hosanna/dashboard/core";
import { planningDashboardRegistry } from "@hosanna/dashboard/catalogs/planning";

export type PlanningDashboardPreset = "service-first" | "event-first" | "timeline-first";

const PRESET_WIDGETS: Record<
  PlanningDashboardPreset,
  Array<[string, number, number, number, number]>
> = {
  "service-first": [
    ["planning.next-service", 0, 0, 6, 2],
    ["planning.month-overview", 6, 0, 6, 2],
    ["planning.preparation", 0, 2, 6, 3],
    ["planning.service-queue", 6, 2, 6, 3],
    ["planning.schedule-chart", 0, 5, 8, 4],
    ["planning.todo", 8, 5, 4, 4],
    ["planning.event-details", 0, 9, 6, 3],
    ["planning.open-roles", 6, 9, 6, 3],
  ],
  "event-first": [
    ["planning.next-event", 0, 0, 7, 2],
    ["planning.next-service", 7, 0, 5, 2],
    ["planning.open-roles", 0, 2, 7, 3],
    ["planning.service-queue", 7, 2, 5, 3],
    ["planning.schedule-chart", 0, 5, 8, 4],
    ["planning.todo", 8, 5, 4, 4],
    ["planning.event-details", 0, 9, 8, 3],
    ["planning.month-overview", 8, 9, 4, 3],
  ],
  "timeline-first": [
    ["planning.upcoming-activity", 0, 0, 8, 4],
    ["planning.month-overview", 8, 0, 4, 2],
    ["planning.schedule-chart", 0, 4, 8, 4],
    ["planning.preparation", 8, 2, 4, 3],
    ["planning.service-queue", 8, 5, 4, 3],
    ["planning.event-details", 0, 8, 8, 3],
    ["planning.todo", 8, 8, 4, 3],
    ["planning.open-roles", 0, 11, 12, 3],
  ],
};

export function buildPlanningDashboardPreset(preset: PlanningDashboardPreset): DashboardLayout {
  const items: WidgetInstance[] = PRESET_WIDGETS[preset].map(([widget, x, y, w, h], index) => {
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
  });
  return { version: 1, items, hidden: [], seen: planningDashboardRegistry.list().map((w) => w.id) };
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
