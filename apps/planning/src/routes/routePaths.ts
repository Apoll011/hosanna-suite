export const PLANNING_PAGE_PATHS = {
  home: "home",
  calendar: "calendar",
  events: "events",
  services: "services",
  assignments: "assignments",
  availability: "availability",
  analytics: "analytics",
  trash: "trash",
  settings: "settings",
} as const;

export type PlanningPagePath = keyof typeof PLANNING_PAGE_PATHS;

export function planningPagePath(organizationSlug: string, page: PlanningPagePath): string {
  return `/${organizationSlug}/${PLANNING_PAGE_PATHS[page]}`;
}

export function planningHomePath(organizationSlug: string): string {
  return planningPagePath(organizationSlug, "home");
}

export function planningEventPath(organizationSlug: string, eventId: string): string {
  return `${planningPagePath(organizationSlug, "events")}/${eventId}`;
}
