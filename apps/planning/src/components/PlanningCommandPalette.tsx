/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  CommandPalette,
  CommandPaletteProvider,
  useCan,
  useCanAny,
  useCommandPalette,
  type CommandAction,
} from "@hosanna/ui";
import { useLogosCommandPaletteActions } from "@hosanna/logos-ai";
import { usePrint } from "@hosanna/print";
import { useAgenda, useServices } from "@hosanna/workspace-data/react";
import type { Service, Song } from "@hosanna/workspace-data/types";
import { getServiceSongs } from "../utils/serviceSongs";
import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  Church,
  ChevronRight,
  LogOut,
  Moon,
  Plus,
  Printer,
  Settings,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useI18n, type TranslationKey } from "../lib/i18n";
import { track } from "../lib/posthog";
import { PLANNING_ANALYTICS_PERMISSIONS } from "../utils/planningAnalyticsAccess";

type PlanningCommandPaletteProps = {
  children: ReactNode;
  slugPrefix: string;
  navigate: (path: string) => void;
  logout: () => void;
  currentService: Service | null;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  toggleTheme: () => void;
  printService: (service: Service, songs?: Song[]) => void;
};

function PaletteActions({
  children,
  slugPrefix,
  navigate,
  logout,
  currentService,
  sidebarCollapsed,
  toggleSidebar,
  toggleTheme,
  printService,
}: PlanningCommandPaletteProps) {
  const { t, language } = useI18n();
  const { granted: canCreateAgenda } = useCan("agenda.create");
  const { granted: canCreateService } = useCan("service.create");
  const { granted: canViewAnalytics } = useCanAny([...PLANNING_ANALYTICS_PERMISSIONS]);
  const { servicesQuery } = useServices(true);
  const agenda = useAgenda();
  const { printEvent } = usePrint();
  const location = useLocation();
  const eventRouteMatch = location.pathname.slice(slugPrefix.length).match(/^\/events\/([^/?#]+)/);
  const requestedEventId =
    eventRouteMatch?.[1] ?? new URLSearchParams(location.search).get("event");
  const currentEvent = agenda.events.find((event) => event.id === requestedEventId) ?? null;
  useLogosCommandPaletteActions(t);

  const staticActions = useMemo<CommandAction[]>(
    () => [
      {
        id: "planning-nav-calendar",
        name: t("planningApp.calendar"),
        shortcut: ["g", "c"],
        keywords: "calendar date month schedule",
        section: t("commandPalette.sections.navigation"),
        icon: <CalendarDays className="h-4 w-4 text-m3-primary" />,
        perform: () => navigate(`${slugPrefix}/calendar`),
      },
      {
        id: "planning-nav-events",
        name: t("planningApp.events"),
        shortcut: ["g", "e"],
        keywords: "agenda event schedule",
        section: t("commandPalette.sections.navigation"),
        icon: <CalendarDays className="h-4 w-4 text-m3-secondary" />,
        perform: () => navigate(`${slugPrefix}/events`),
      },
      {
        id: "planning-nav-services",
        name: t("common.services"),
        shortcut: ["g", "s"],
        keywords: "service plan worship",
        section: t("commandPalette.sections.navigation"),
        icon: <Church className="h-4 w-4 text-m3-secondary" />,
        perform: () => navigate(`${slugPrefix}/services`),
      },
      ...(canViewAnalytics
        ? [
            {
              id: "planning-nav-analytics",
              name: t("analytics.title"),
              shortcut: ["g", "a"],
              keywords: "analytics insights metrics reports",
              section: t("commandPalette.sections.navigation"),
              icon: <BarChart3 className="h-4 w-4 text-m3-secondary" />,
              perform: () => navigate(`${slugPrefix}/analytics`),
            } satisfies CommandAction,
          ]
        : []),
      ...(canCreateService
        ? [
            {
              id: "planning-create-service",
              name: t("commandPalette.createService"),
              shortcut: ["c", "s"],
              keywords: "new service plan create",
              section: t("commandPalette.sections.quickActions"),
              icon: <Plus className="h-4 w-4 text-m3-primary" />,
              perform: () => navigate(`${slugPrefix}/services?create=1`),
            } satisfies CommandAction,
          ]
        : []),
      ...(canCreateAgenda
        ? [
            {
              id: "planning-create-event",
              name: t("commandPalette.createAgenda"),
              shortcut: ["c", "e"],
              keywords: "new event agenda create",
              section: t("commandPalette.sections.quickActions"),
              icon: <CalendarPlus className="h-4 w-4 text-m3-primary" />,
              perform: () => navigate(`${slugPrefix}/events?create=1`),
            } satisfies CommandAction,
          ]
        : []),
      {
        id: "planning-nav-settings",
        name: t("common.settings"),
        shortcut: ["g", "p"],
        keywords: "settings preferences configuration",
        section: t("commandPalette.sections.navigation"),
        icon: <Settings className="h-4 w-4 text-m3-secondary" />,
        perform: () => navigate(`${slugPrefix}/settings`),
      },
      {
        id: "planning-toggle-theme",
        name: t("commandPalette.toggleTheme"),
        shortcut: ["t", "t"],
        keywords: "theme dark light appearance",
        section: t("commandPalette.sections.account"),
        icon: <Moon className="h-4 w-4 text-m3-secondary" />,
        perform: toggleTheme,
      },
      {
        id: "planning-toggle-sidebar",
        name: sidebarCollapsed
          ? t("commandPalette.toggleSidebarExpand")
          : t("commandPalette.toggleSidebarCollapse"),
        shortcut: ["b", "s"],
        keywords: "sidebar menu collapse expand",
        section: t("commandPalette.sections.account"),
        icon: <ChevronRight className="h-4 w-4 text-m3-secondary" />,
        perform: toggleSidebar,
      },
      {
        id: "planning-logout",
        name: t("commandPalette.logout"),
        keywords: "sign out logout account",
        section: t("commandPalette.sections.account"),
        icon: <LogOut className="h-4 w-4 text-m3-secondary" />,
        perform: logout,
      },
      ...(currentService
        ? [
            {
              id: "planning-print-service",
              name: t("commandPalette.printService", { name: currentService.name }),
              keywords: "print service plan pdf",
              section: t("commandPalette.sections.currentService"),
              icon: <Printer className="h-4 w-4 text-m3-secondary" />,
              perform: async () =>
                printService(currentService, await getServiceSongs(currentService)),
            } satisfies CommandAction,
          ]
        : []),
      ...(currentEvent
        ? [
            {
              id: "planning-print-event",
              name: t("commandPalette.printEvent", { title: currentEvent.title }),
              keywords: "print event agenda pdf",
              section: t("planningApp.events"),
              icon: <Printer className="h-4 w-4 text-m3-secondary" />,
              perform: () => printEvent(currentEvent, agenda.categories),
            } satisfies CommandAction,
          ]
        : []),
    ],
    [
      canCreateAgenda,
      canCreateService,
      canViewAnalytics,
      currentService,
      currentEvent,
      agenda.categories,
      logout,
      navigate,
      printEvent,
      printService,
      sidebarCollapsed,
      slugPrefix,
      t,
      toggleSidebar,
      toggleTheme,
    ],
  );

  const { searchQuery, registerDynamicActions, unregisterDynamicActions } = useCommandPalette();
  const dynamicActions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];

    const serviceActions = (servicesQuery.data ?? [])
      .filter((service) => service.name.toLowerCase().includes(query))
      .slice(0, 5)
      .map<CommandAction>((service) => ({
        id: `planning-search-service-${service.id}`,
        name: service.name,
        subtitle: service.date.slice(0, 10),
        keywords: `${service.name} ${service.date} service plan`,
        section: t("common.services"),
        icon: <Church className="h-4 w-4 text-m3-secondary" />,
        perform: () => navigate(`${slugPrefix}/services/${service.id}`),
      }));

    const eventActions = agenda.events
      .filter((event) =>
        `${event.title} ${event.location ?? ""} ${event.date}`.toLowerCase().includes(query),
      )
      .slice(0, 5)
      .map<CommandAction>((event) => ({
        id: `planning-search-event-${event.id}`,
        name: event.title,
        subtitle: `${event.date} · ${event.time}`,
        keywords: `${event.title} ${event.location ?? ""} ${event.date} event`,
        section: t("planningApp.events"),
        icon: <CalendarDays className="h-4 w-4 text-m3-secondary" />,
        perform: () => navigate(`${slugPrefix}/events/${event.id}`),
      }));

    return [...serviceActions, ...eventActions];
  }, [agenda.events, navigate, searchQuery, servicesQuery.data, slugPrefix, t]);

  const trackedStaticActions = useMemo(
    () =>
      staticActions.map((action) =>
        action.perform
          ? {
              ...action,
              perform: () => {
                track("command_palette_action_performed", {
                  action_id: action.id,
                  section: action.section,
                });
                return action.perform?.();
              },
            }
          : action,
      ),
    [staticActions],
  );

  const trackedDynamicActions = useMemo(
    () =>
      dynamicActions.map((action) =>
        action.perform
          ? {
              ...action,
              perform: () => {
                track("command_palette_action_performed", {
                  action_id: action.id,
                  section: action.section,
                });
                return action.perform?.();
              },
            }
          : action,
      ),
    [dynamicActions],
  );

  useEffect(() => {
    registerDynamicActions("planning-static", trackedStaticActions);
    return () => unregisterDynamicActions("planning-static");
  }, [registerDynamicActions, trackedStaticActions, unregisterDynamicActions]);

  useEffect(() => {
    registerDynamicActions("planning-search", trackedDynamicActions);
    return () => unregisterDynamicActions("planning-search");
  }, [trackedDynamicActions, registerDynamicActions, unregisterDynamicActions]);

  return (
    <>
      <CommandPalette
        language={language}
        translate={(key, values) => t(key as TranslationKey, values)}
      />
      {children}
    </>
  );
}

export function PlanningCommandPalette(props: PlanningCommandPaletteProps) {
  return (
    <CommandPaletteProvider storageKey="hosanna_planning_cmd_recent_ids">
      <PaletteActions {...props} />
    </CommandPaletteProvider>
  );
}
