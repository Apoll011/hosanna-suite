/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import {
  DEFAULT_PLANNING_SETTINGS,
  usePlanningSettings,
} from "@/src/lib/planningSettings";
import type { CalendarView } from "@/src/lib/planningSettings";
import { Surface } from "@hosanna/ui";
import { CalendarDays, LayoutPanelLeft, RotateCcw, Smartphone } from "lucide-react";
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

const inputClass =
  "w-full rounded-md border border-m3-border bg-m3-card text-m3-text text-sm px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary disabled:opacity-60 disabled:bg-m3-sidebar transition-colors";

export const ApplicationTab: React.FC<ApplicationTabProps> = ({ active }) => {
  const { t } = useI18n();
  const { showToast } = useSync();
  const { settings, updateSetting, updateSettings } = usePlanningSettings();

  if (!active) return null;

  const save = () => {
    showToast({ type: "success", title: t("settings.saved") });
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Surface className="h-full">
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
        </Surface>

        <Surface className="h-full">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="text-title text-m3-text flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-m3-primary" />
                {t("settings.app.calendarViewTitle")}
              </h2>
              <p className="mt-1 text-muted">{t("settings.app.calendarViewDesc")}</p>
            </div>
            <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 shrink-0">
              <Smartphone className="w-3.5 h-3.5" />
              {t("settings.app.onDevice")}
            </span>
          </div>

          <label className="block text-label mb-1.5" htmlFor="planning-calendar-view">
            {t("settings.app.calendarViewLabel")}
          </label>
          <select
            id="planning-calendar-view"
            value={settings.calendarView}
            onChange={(e) => {
              updateSetting("calendarView", e.target.value as CalendarView);
              save();
            }}
            className={`${inputClass} max-w-56`}
          >
            {CALENDAR_VIEWS.map((view) => (
              <option key={view} value={view}>
                {t(CALENDAR_VIEW_LABEL_KEYS[view])}
              </option>
            ))}
          </select>
          <p className="text-caption mt-2">{t("settings.app.calendarViewHint")}</p>
        </Surface>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            updateSettings(DEFAULT_PLANNING_SETTINGS);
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
