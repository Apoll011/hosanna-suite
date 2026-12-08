/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { WorkspaceBreadcrumbItem } from "@hosanna/ui";
import {
  AppWindow,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Church,
  ClipboardCheck,
  Home,
  Trash2,
  UserRound,
} from "lucide-react";
import type { PlanningPagePath } from "./routePaths";

export type PlanningBreadcrumbRoute =
  | { kind: "page"; page: PlanningPagePath }
  | { kind: "service"; id: string; label: string }
  | { kind: "member"; id: string; label: string }
  | { kind: "event"; id: string; label: string; parent: "calendar" | "events" };

export type PlanningBreadcrumbLabels = Record<PlanningPagePath | "home", string> & {
  missingService: string;
  missingEvent: string;
};

export function resolvePlanningBreadcrumbs({
  route,
  labels,
  paths,
  navigate,
  homePath,
}: {
  route: PlanningBreadcrumbRoute;
  labels: PlanningBreadcrumbLabels;
  paths: Record<PlanningPagePath, string>;
  navigate: (path: string) => void;
  homePath: string;
}): WorkspaceBreadcrumbItem[] {
  const home: WorkspaceBreadcrumbItem = {
    id: "home",
    label: labels.home,
    icon: <Home className="h-4 w-4" />,
    onSelect: () => navigate(homePath),
  };
  const section = (page: PlanningPagePath, current: boolean): WorkspaceBreadcrumbItem => ({
    id: page,
    label: labels[page],
    icon:
      page === "calendar" ? (
        <CalendarDays className="h-4 w-4" />
      ) : page === "events" ? (
        <CalendarRange className="h-4 w-4" />
      ) : page === "services" ? (
        <Church className="h-4 w-4" />
      ) : page === "assignments" ? (
        <ClipboardCheck className="h-4 w-4" />
      ) : page === "availability" ? (
        <CalendarClock className="h-4 w-4" />
      ) : page === "analytics" ? (
        <BarChart3 className="h-4 w-4" />
      ) : page === "settings" ? (
        <AppWindow className="h-4 w-4" />
      ) : (
        <Trash2 className="h-4 w-4" />
      ),
    ...(current ? { current: true } : { onSelect: () => navigate(paths[page]) }),
  });

  if (route.kind === "service") {
    return [
      home,
      section("services", false),
      {
        id: `service:${route.id}`,
        label: route.label || labels.missingService,
        icon: <Church className="h-4 w-4" />,
        current: true,
      },
    ];
  }

  if (route.kind === "member") {
    return [
      home,
      section("availability", false),
      {
        id: `member:${route.id}`,
        label: route.label,
        icon: <UserRound className="h-4 w-4" />,
        current: true,
      },
    ];
  }

  if (route.kind === "event") {
    return [
      home,
      section(route.parent, false),
      {
        id: `event:${route.id}`,
        label: route.label || labels.missingEvent,
        icon: <CalendarRange className="h-4 w-4" />,
        current: true,
      },
    ];
  }

  if (route.page === "home") {
    return [
      {
        id: "home",
        label: labels.home,
        icon: <Home className="h-4 w-4" />,
        current: true,
      },
    ];
  }

  return [home, section(route.page, true)];
}
