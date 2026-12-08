// SPDX-License-Identifier: AGPL-3.0-only
import React, { createElement, lazy } from "react";
import { captureException } from "../lib/posthog";

export type LazyImportFn<T extends object> = () => Promise<{
  default: React.ComponentType<T>;
}>;

export interface LazyPreloadableComponent<T extends object> extends React.FC<T> {
  preload: () => Promise<{ default: React.ComponentType<T> }>;
  isPreloaded: () => boolean;
}

export const prefetchQueue: Array<() => Promise<unknown>> = [];

export const lazyImport = <T extends object>(
  componentImport: LazyImportFn<T>,
): LazyPreloadableComponent<T> => {
  let cachedPromise: Promise<{ default: React.ComponentType<T> }> | null = null;
  let resolvedComponent: React.ComponentType<T> | null = null;

  const load = () => {
    if (!cachedPromise) {
      cachedPromise = (async () => {
        const pageHasAlreadyBeenForceRefreshed = JSON.parse(
          window.localStorage.getItem("page-force-refreshed") || "false",
        );

        try {
          const component = await componentImport();
          resolvedComponent = component.default;
          if (pageHasAlreadyBeenForceRefreshed) {
            window.localStorage.setItem("page-force-refreshed", "false");
          }
          return component;
        } catch (error) {
          cachedPromise = null;
          if (!pageHasAlreadyBeenForceRefreshed) {
            window.localStorage.setItem("page-force-refreshed", "true");
            window.location.reload();
            return new Promise<never>(() => {});
          }
          captureException(error, { kind: "chunk_load" });
          throw error;
        }
      })();
    }
    return cachedPromise;
  };

  prefetchQueue.push(load);

  const LazyComp = lazy(load);

  const PreloadableRoute: LazyPreloadableComponent<T> = (props) => {
    if (resolvedComponent) {
      return createElement(resolvedComponent, props);
    }
    return createElement(LazyComp, props);
  };
  PreloadableRoute.preload = load;
  PreloadableRoute.isPreloaded = () => resolvedComponent !== null;

  return PreloadableRoute;
};

export const CalendarPage = lazyImport(() =>
  import("../pages/CalendarPage").then((m) => ({ default: m.CalendarPage })),
);
export const AssignmentRequestsPage = lazyImport(() =>
  import("../pages/AssignmentRequestsPage").then((m) => ({
    default: m.AssignmentRequestsPage,
  })),
);
export const HomePage = lazyImport(() =>
  import("../pages/HomePage").then((m) => ({ default: m.HomePage })),
);
export const EventsPage = lazyImport(() =>
  import("../pages/Events/EventsPage").then((m) => ({ default: m.EventsPage })),
);
export const EventDetailPage = lazyImport(() =>
  import("../pages/Events/EventDetailPage").then((m) => ({ default: m.EventDetailPage })),
);
export const ServicesPage = lazyImport(() =>
  import("../pages/Services/ServicesPage").then((m) => ({ default: m.ServicesPage })),
);
export const ServiceDetailPage = lazyImport(() =>
  import("../pages/Services/ServiceDetailPage").then((m) => ({ default: m.ServiceDetailPage })),
);
export const TrashPage = lazyImport(() =>
  import("../pages/TrashPage").then((m) => ({ default: m.TrashPage })),
);
export const AvailabilityPage = lazyImport(() =>
  import("../pages/AvailabilityPage").then((m) => ({ default: m.AvailabilityPage })),
);
export const AnalyticsPage = lazyImport(() =>
  import("../pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })),
);
export const SettingsPage = lazyImport(() =>
  import("../pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

export type PlanningPreloadRoute =
  | "home"
  | "calendar"
  | "assignments"
  | "events"
  | "event-detail"
  | "services"
  | "service-detail"
  | "availability"
  | "analytics"
  | "trash"
  | "settings";

const routePreloaders: Array<{
  id: PlanningPreloadRoute;
  pattern: RegExp;
  preload: () => Promise<unknown>;
  isPreloaded: () => boolean;
}> = [
  {
    id: "home",
    pattern: /\/home(\/|\?|#|$)/,
    preload: () => HomePage.preload(),
    isPreloaded: () => HomePage.isPreloaded(),
  },
  {
    id: "event-detail",
    pattern: /\/(?:events|agenda)\/[^/?#]+/,
    preload: () => EventDetailPage.preload(),
    isPreloaded: () => EventDetailPage.isPreloaded(),
  },
  {
    id: "service-detail",
    pattern: /\/services\/[^/?#]+/,
    preload: () => ServiceDetailPage.preload(),
    isPreloaded: () => ServiceDetailPage.isPreloaded(),
  },
  {
    id: "services",
    pattern: /\/services(\/|\?|#|$)/,
    preload: () => ServicesPage.preload(),
    isPreloaded: () => ServicesPage.isPreloaded(),
  },
  {
    id: "availability",
    pattern: /\/availability(\/|\?|#|$)/,
    preload: () => AvailabilityPage.preload(),
    isPreloaded: () => AvailabilityPage.isPreloaded(),
  },
  {
    id: "analytics",
    pattern: /\/analytics(\/|\?|#|$)/,
    preload: () => AnalyticsPage.preload(),
    isPreloaded: () => AnalyticsPage.isPreloaded(),
  },
  {
    id: "events",
    pattern: /\/(?:events|agenda)(\/|\?|#|$)/,
    preload: () => EventsPage.preload(),
    isPreloaded: () => EventsPage.isPreloaded(),
  },
  {
    id: "calendar",
    pattern: /\/calendar(\/|\?|#|$)/,
    preload: () => CalendarPage.preload(),
    isPreloaded: () => CalendarPage.isPreloaded(),
  },
  {
    id: "assignments",
    pattern: /\/assignments(\/|\?|#|$)/,
    preload: () => AssignmentRequestsPage.preload(),
    isPreloaded: () => AssignmentRequestsPage.isPreloaded(),
  },
  {
    id: "trash",
    pattern: /\/trash(\/|\?|#|$)/,
    preload: () => TrashPage.preload(),
    isPreloaded: () => TrashPage.isPreloaded(),
  },
  {
    id: "settings",
    pattern: /\/settings(\/|\?|#|$)/,
    preload: () => SettingsPage.preload(),
    isPreloaded: () => SettingsPage.isPreloaded(),
  },
];

export function planningPreloadRoute(path: string): PlanningPreloadRoute | null {
  const route = path.split(/[?#]/, 1)[0] ?? path;
  for (const entry of routePreloaders) {
    if (entry.pattern.test(route)) return entry.id;
  }
  return null;
}

export function isRoutePreloaded(pathname: string): boolean {
  const route = pathname.split(/[?#]/, 1)[0] ?? pathname;
  for (const entry of routePreloaders) {
    if (entry.pattern.test(route)) {
      return entry.isPreloaded();
    }
  }
  return false;
}

export function preloadRoute(pathname: string): Promise<unknown> | null {
  const route = pathname.split(/[?#]/, 1)[0] ?? pathname;
  for (const entry of routePreloaders) {
    if (entry.pattern.test(route)) {
      return entry.preload();
    }
  }
  return null;
}
