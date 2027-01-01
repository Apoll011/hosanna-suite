/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { DEFAULT_PLANNING_SETTINGS, usePlanningSettings } from "@/src/lib/planningSettings";
import type { CalendarView } from "@/src/lib/planningSettings";
import { SpringDropdown, Surface, useCan, type SpringDropdownOption } from "@hosanna/ui";
import {
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  LayoutPanelLeft,
  RotateCcw,
  Smartphone,
} from "lucide-react";
import React from "react";
import { useSync } from "../../contexts/SyncContext";

export interface ApplicationTabProps {
  active: boolean;
}

const CALENDAR_VIEWS: CalendarView[] = ["month", "week", "day", "agenda", "year"];

const CALENDAR_VIEW_LABEL_KEYS = {
  month: "settings.app.calendarViews.month",
  week: "settings.app.calendarViews.week",
  day: "settings.app.calendarViews.day",
  agenda: "settings.app.calendarViews.agenda",
  year: "settings.app.calendarViews.year",
} as const;

type WeekStartValue = "0" | "1" | "6";

export const ApplicationTab: React.FC<ApplicationTabProps> = ({ active }) => {
  const { t } = useI18n();
  const { showToast } = useSync();
  const { settings, updateSetting, updateSettings } = usePlanningSettings();
  const { granted: canCreateService } = useCan("service.create");
  const { granted: canCreateEvent } = useCan("agenda.create");
  const canAutomateServiceCreation = canCreateService && canCreateEvent;

  if (!active) return null;

  const calendarViewOptions: SpringDropdownOption<CalendarView>[] = CALENDAR_VIEWS.map((view) => ({
    id: view,
    label: t(CALENDAR_VIEW_LABEL_KEYS[view]),
  }));

  const weekStartOptions: SpringDropdownOption<WeekStartValue>[] = [
    { id: "1", label: t("settings.app.weekStartMonday") },
    { id: "0", label: t("settings.app.weekStartSunday") },
    { id: "6", label: t("settings.app.weekStartSaturday") },
  ];

  const save = () => {
    showToast({ type: "success", title: t("settings.saved") });
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Surface>
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="text-title text-m3-text flex items-center gap-2">
                <LayoutPanelLeft className="w-5 h-5 text-m3-primary" />
                {t("settings.app.navigationTitle")}
              </h2>
              <p className="mt-1 text-muted">{t("settings.app.navigationDesc")}</p>
            </div>
            <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 shrink-0">
              <Smartphone className="w-3.5 h-3.5" />
              {t("settings.app.onDevice")}
            </span>
          </div>

          <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
            <div className="flex items-center h-5 mt-0.5">
              <input
                type="checkbox"
                checked={settings.sidebarCollapsed}
                onChange={(e) => {
                  updateSetting("sidebarCollapsed", e.target.checked);
                  track("planning_preference_changed", {
                    setting: "sidebar_collapsed",
                    value: e.target.checked,
                  });
                  save();
                }}
                className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-m3-text">
                {t("settings.app.sidebarCollapsed")}
              </span>
              <p className="text-caption mt-1">{t("settings.app.sidebarCollapsedDesc")}</p>
            </div>
          </label>
          <div className="mt-5 border-t border-m3-border pt-5">
            <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
              <div className="flex items-center h-5 mt-0.5">
                <input
                  type="checkbox"
                  checked={settings.showEventsInSidebar}
                  onChange={(e) => {
                    updateSetting("showEventsInSidebar", e.target.checked);
                    track("planning_preference_changed", {
                      setting: "show_events_in_sidebar",
                      value: e.target.checked,
                    });
                    save();
                  }}
                  className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-m3-text">
                  {t("settings.app.showEventsInSidebar")}
                </span>
                <p className="text-caption mt-1">{t("settings.app.showEventsInSidebarDesc")}</p>
              </div>
            </label>
          </div>
        </Surface>

        <Surface>
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="text-title text-m3-text flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-m3-primary" />
                {t("settings.app.calendarTitle")}
              </h2>
              <p className="mt-1 text-muted">{t("settings.app.calendarDesc")}</p>
            </div>
            <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 shrink-0">
              <Smartphone className="w-3.5 h-3.5" />
              {t("settings.app.onDevice")}
            </span>
          </div>

          <div className="space-y-5">
            <div>
              <span className="block text-label mb-1.5">{t("settings.app.calendarViewLabel")}</span>
              <SpringDropdown<CalendarView>
                mode="single"
                ariaLabel={t("settings.app.calendarViewLabel")}
                options={calendarViewOptions}
                selected={settings.calendarView}
                onChange={(view) => {
                  updateSetting("calendarView", view);
                  track("planning_preference_changed", { setting: "calendar_view", value: view });
                  save();
                }}
                className="max-w-56"
              />
              <p className="text-caption mt-1.5">{t("settings.app.calendarViewHint")}</p>
            </div>

            <div className="border-t border-m3-border pt-5">
              <span className="flex items-center gap-1.5 text-label mb-1.5">
                <CalendarRange className="w-4 h-4 text-m3-secondary" />
                {t("settings.app.weekStartsOn")}
              </span>
              <SpringDropdown<WeekStartValue>
                mode="single"
                ariaLabel={t("settings.app.weekStartsOn")}
                options={weekStartOptions}
                selected={String(settings.weekStartsOn) as WeekStartValue}
                onChange={(value) => {
                  updateSetting("weekStartsOn", Number(value));
                  track("planning_preference_changed", {
                    setting: "week_starts_on",
                    value: Number(value),
                  });
                  save();
                }}
                className="max-w-56"
              />
              <p className="text-caption mt-1.5">{t("settings.app.weekStartsOnDesc")}</p>
            </div>
          </div>
        </Surface>

        {canAutomateServiceCreation ? (
          <Surface className="xl:col-span-2">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 className="text-title text-m3-text flex items-center gap-2">
                  <CalendarPlus className="w-5 h-5 text-m3-primary" />
                  {t("settings.app.serviceCreationTitle")}
                </h2>
                <p className="mt-1 text-muted">{t("settings.app.serviceCreationDesc")}</p>
              </div>
              <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 shrink-0">
                <Smartphone className="w-3.5 h-3.5" />
                {t("settings.app.onDevice")}
              </span>
            </div>

            <label className="flex items-start gap-4 p-4 border border-m3-border rounded-md cursor-pointer hover:bg-m3-sidebar/80 transition-colors">
              <div className="flex items-center h-5 mt-0.5">
                <input
                  type="checkbox"
                  checked={settings.autoCreateEventOnServiceCreate}
                  onChange={(e) => {
                    updateSetting("autoCreateEventOnServiceCreate", e.target.checked);
                    track("planning_preference_changed", {
                      setting: "auto_create_event_on_service_create",
                      value: e.target.checked,
                    });
                    save();
                  }}
                  className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-m3-text">
                  {t("settings.app.autoCreateEvent")}
                </span>
                <p className="text-caption mt-1">{t("settings.app.autoCreateEventDesc")}</p>
              </div>
            </label>
          </Surface>
        ) : null}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            updateSettings(DEFAULT_PLANNING_SETTINGS);
            track("planning_preferences_reset");
            save();
          }}
          className="text-xs text-m3-secondary hover:text-m3-text flex items-center gap-1 font-medium transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t("settings.app.reset")}
        </button>
      </div>
    </div>
  );
};
