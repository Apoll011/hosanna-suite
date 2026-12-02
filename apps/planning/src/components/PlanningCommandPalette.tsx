/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  CommandPalette,
  CommandPaletteProvider,
  CommandPaletteTrigger,
  useCan,
  useCommandPalette,
  type CommandAction,
} from "@hosanna/ui";
import { useLogosCommandPaletteActions } from "@hosanna/logos-ai";
import { usePrint } from "@hosanna/print";
import type { Service, Song } from "@hosanna/workspace-data/types";
import { useAgenda } from "../hooks/useAgenda";
import { useServices } from "../hooks/useServices";
import { getServiceSongs } from "../utils/serviceSongs";
import {
  CalendarDays,
  CalendarPlus,
  Church,
  ChevronRight,
  LayoutGrid,
  List,
  LogOut,
  Moon,
  Plus,
  Printer,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useI18n, type TranslationKey } from "../lib/i18n";

type PlanningCommandPaletteProps = {
  children: ReactNode;
  slugPrefix: string;
  navigate: (path: string) => void;
  logout: () => void;
  currentService: Service | null;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  toggleTheme: () => void;
  setViewMode: (mode: "grid" | "list") => void;
  printService: (service: Service, songs?: Song[]) => void;
  showServiceViewActions: boolean;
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
  setViewMode,
  printService,
  showServiceViewActions,
}: PlanningCommandPaletteProps) {
  const { t, language } = useI18n();
  const { granted: canCreateAgenda } = useCan("agenda.create");
  const { granted: canCreateService } = useCan("service.create");
  const { servicesQuery } = useServices(true);
  const agenda = useAgenda();
  const { printEvent } = usePrint();
  const location = useLocation();
  const requestedEventId = new URLSearchParams(location.search).get("event");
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
      ...(showServiceViewActions
        ? [
            {
              id: "planning-view-grid",
              name: t("commandPalette.viewGrid"),
              keywords: "grid cards view",
              section: t("commandPalette.sections.visualization"),
              icon: <LayoutGrid className="h-4 w-4 text-m3-secondary" />,
              perform: () => setViewMode("grid"),
            } satisfies CommandAction,
            {
              id: "planning-view-list",
              name: t("commandPalette.viewList"),
              keywords: "list table view",
              section: t("commandPalette.sections.visualization"),
              icon: <List className="h-4 w-4 text-m3-secondary" />,
              perform: () => setViewMode("list"),
            } satisfies CommandAction,
          ]
        : []),
    ],
    [
      canCreateAgenda,
      canCreateService,
      currentService,
      currentEvent,
      agenda.categories,
      logout,
      navigate,
      printEvent,
      printService,
      setViewMode,
      sidebarCollapsed,
      showServiceViewActions,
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
        subtitle: service.date,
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
        perform: () =>
          navigate(
            `${slugPrefix}/events?date=${encodeURIComponent(event.date)}&event=${encodeURIComponent(event.id)}`,
          ),
      }));

    return [...serviceActions, ...eventActions];
  }, [agenda.events, navigate, searchQuery, servicesQuery.data, slugPrefix, t]);

  useEffect(() => {
    registerDynamicActions("planning-static", staticActions);
    return () => unregisterDynamicActions("planning-static");
  }, [registerDynamicActions, staticActions, unregisterDynamicActions]);

  useEffect(() => {
    registerDynamicActions("planning-search", dynamicActions);
    return () => unregisterDynamicActions("planning-search");
  }, [dynamicActions, registerDynamicActions, unregisterDynamicActions]);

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

export function PlanningCommandPaletteTrigger({ className }: { className?: string }) {
  const { language } = useI18n();
  return <CommandPaletteTrigger language={language} className={className} />;
}

export function PlanningCommandPalette(props: PlanningCommandPaletteProps) {
  return (
    <CommandPaletteProvider storageKey="hosanna_planning_cmd_recent_ids">
      <PaletteActions {...props} />
    </CommandPaletteProvider>
  );
}
