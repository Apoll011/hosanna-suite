// SPDX-License-Identifier: AGPL-3.0-only
import {
  createAppSettingsAccessor,
  defineAppSettingsScope,
  registerAppSettingsScope,
} from "@hosanna/auth";
import type { TCalendarView } from "@hosanna/calendar";
import type { DashboardLayout } from "@hosanna/dashboard/core";
import { useCallback, useSyncExternalStore } from "react";

export type CalendarView = TCalendarView;

export type PlanningSettings = {
  sidebarCollapsed: boolean;
  showEventsInSidebar: boolean;
  calendarView: CalendarView;
  weekStartsOn: number;
  autoCreateEventOnServiceCreate: boolean;
  dashboardLayouts: Record<string, DashboardLayout>;
  dashboardPresets: Record<string, "service-first" | "event-first" | "timeline-first">;
  bibleTranslation: string;
};

export const DEFAULT_PLANNING_SETTINGS: PlanningSettings = {
  sidebarCollapsed: false,
  showEventsInSidebar: true,
  calendarView: "month",
  weekStartsOn: 1,
  autoCreateEventOnServiceCreate: false,
  dashboardLayouts: {},
  dashboardPresets: {},
  bibleTranslation: "ara",
};

export const planningSettingsScope = defineAppSettingsScope<PlanningSettings>({
  id: "planning",
  defaults: DEFAULT_PLANNING_SETTINGS,
});

export function ensurePlanningSettingsRegistered(): void {
  registerAppSettingsScope(planningSettingsScope);
}

ensurePlanningSettingsRegistered();

export const planningSettings = createAppSettingsAccessor(planningSettingsScope);

export function usePlanningSettings() {
  ensurePlanningSettingsRegistered();
  const settings = useSyncExternalStore(
    planningSettings.subscribe,
    planningSettings.get,
    () => DEFAULT_PLANNING_SETTINGS,
  );

  const updateSetting = useCallback(
    <K extends keyof PlanningSettings>(key: K, value: PlanningSettings[K]) => {
      planningSettings.setKey(key, value);
    },
    [],
  );

  const updateSettings = useCallback((patch: Partial<PlanningSettings>) => {
    planningSettings.set(patch);
  }, []);

  return { settings, updateSetting, updateSettings };
}
