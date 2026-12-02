import { lazy } from "react";

const loadCalendar = () => import("../pages/CalendarPage");
const loadEvents = () => import("../pages/AgendaPage");
const loadServices = () => import("../pages/Services/ServicesPage");
const loadServiceDetail = () => import("../pages/Services/ServiceDetailPage");
const loadTrash = () => import("../pages/TrashPage");

export const CalendarPage = lazy(async () => ({
  default: (await loadCalendar()).CalendarPage,
}));
export const EventsPage = lazy(async () => ({
  default: (await loadEvents()).AgendaPage,
}));
export const ServicesPage = lazy(async () => ({
  default: (await loadServices()).ServicesPage,
}));
export const ServiceDetailPage = lazy(async () => ({
  default: (await loadServiceDetail()).ServiceDetailPage,
}));
export const TrashPage = lazy(async () => ({
  default: (await loadTrash()).TrashPage,
}));

export type PlanningPreloadRoute = "calendar" | "events" | "services" | "service-detail" | "trash";

export function planningPreloadRoute(path: string): PlanningPreloadRoute | null {
  const route = path.split(/[?#]/, 1)[0] ?? path;
  if (/\/calendar\/?$/.test(route)) return "calendar";
  if (/\/(?:events|agenda)\/?$/.test(route)) return "events";
  if (/\/services\/[^/]+\/?$/.test(route)) return "service-detail";
  if (/\/services\/?$/.test(route)) return "services";
  if (/\/trash\/?$/.test(route)) return "trash";
  return null;
}

export function preloadRoute(path: string): Promise<unknown> | null {
  switch (planningPreloadRoute(path)) {
    case "calendar":
      return loadCalendar();
    case "events":
      return loadEvents();
    case "services":
      return loadServices();
    case "service-detail":
      return loadServiceDetail();
    case "trash":
      return loadTrash();
    default:
      return null;
  }
}
