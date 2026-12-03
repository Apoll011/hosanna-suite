export const PLANNING_PAGE_PATHS = {
  calendar: "calendar",
  events: "events",
  services: "services",
  analytics: "analytics",
  trash: "trash",
  settings: "settings",
} as const;

export type PlanningPagePath = keyof typeof PLANNING_PAGE_PATHS;

export function planningPagePath(organizationSlug: string, page: PlanningPagePath): string {
  return `/${organizationSlug}/${PLANNING_PAGE_PATHS[page]}`;
}

export function planningHomePath(organizationSlug: string): string {
  return planningPagePath(organizationSlug, "calendar");
}

export function planningEventPath(organizationSlug: string, eventId: string): string {
  return `${planningPagePath(organizationSlug, "events")}/${eventId}`;
}
