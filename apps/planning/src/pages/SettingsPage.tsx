/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ApplicationTab } from "@/src/components/settings/ApplicationTab";
import { EventTypesTab } from "@/src/components/settings/EventTypesTab";
import { ResponsibilitiesTab } from "@/src/components/settings/ResponsibilitiesTab";
import { ServiceBehaviorTab } from "@/src/components/settings/ServiceBehaviorTab";
import { useAuth } from "@/src/contexts/AuthContext";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import {
  isPlanningSettingsTabDisabled,
  resolvePlanningSettingsTab,
  type PlanningSettingsTabId,
} from "@/src/utils/settingsAccess";
import {
  SettingsAboutTab,
  Tabs,
  useCan,
  useOnline,
  type SettingsAboutDependency,
} from "@hosanna/ui";
import { AppWindow, CalendarDays, Church, CloudOff, Info, Users } from "lucide-react";
import { useSearchParams } from "react-router-dom";

export function SettingsPage() {
  const { t, language } = useI18n();
  const planningDependencies: SettingsAboutDependency[] = [
    { name: "Better Auth", license: "MIT", type: t("settings.aboutDeps.auth") },
    { name: "React Router Dom", license: "MIT", type: t("settings.aboutDeps.routing") },
    { name: "Lucide React", license: "ISC", type: t("settings.aboutDeps.icons") },
    { name: "Preact", license: "MIT", type: t("settings.aboutDeps.uiFramework") },
    { name: "Tailwind CSS", license: "MIT", type: t("settings.aboutDeps.styling") },
    { name: "@hosanna/calendar", license: "AGPL-3.0-only", type: t("settings.aboutDeps.calendar") },
    { name: "@hosanna/chordpro", license: "Apache-2.0", type: t("settings.aboutDeps.chordpro") },
    {
      name: "@hosanna/workspace-data",
      license: "AGPL-3.0-only",
      type: t("settings.aboutDeps.sharedData"),
    },
  ];
  const { organization } = useAuth();
  const isOnline = useOnline();
  const { granted: canManage } = useCan("settings.manage");
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");

  const activeTab = resolvePlanningSettingsTab(requestedTab, {
    canManage,
    online: isOnline,
  });

  const selectTab = (id: PlanningSettingsTabId) => {
    if (isPlanningSettingsTabDisabled(id, { online: isOnline })) return;
    if (id !== activeTab) track("settings_tab_changed", { tab: id });
    const next = new URLSearchParams(searchParams);
    if (id === "app") next.delete("tab");
    else next.set("tab", id);
    setSearchParams(next, { replace: true });
  };

  const tabs = [
    {
      id: "app" as const,
      label: t("settings.tabs.app"),
      icon: <AppWindow className="w-4 h-4" />,
    },
    {
      id: "services" as const,
      label: t("settings.tabs.services"),
      icon: <Church className="w-4 h-4" />,
    },
    {
      id: "eventTypes" as const,
      label: t("settings.tabs.eventTypes"),
      icon: <CalendarDays className="w-4 h-4" />,
    },
    {
      id: "responsibilities" as const,
      label: t("settings.tabs.responsibilities"),
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: "about" as const,
      label: t("settings.tabs.about"),
      icon: <Info className="w-4 h-4" />,
    },
  ];

  const tabItems = tabs.map((tab) => ({
    id: tab.id,
    label: tab.label,
    icon: tab.icon,
    disabled: isPlanningSettingsTabDisabled(tab.id, { online: isOnline }),
  }));

  const orgTabReadOnly =
    !canManage &&
    (activeTab === "services" || activeTab === "eventTypes" || activeTab === "responsibilities");

  return (
    <div className="h-full w-full overflow-y-auto bg-m3-bg text-m3-text p-6">
      <div className="w-full space-y-6">
        {!isOnline && (
          <div className="flex items-center gap-3 p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-700 dark:text-amber-300 text-xs">
            <CloudOff className="w-5 h-5 shrink-0 text-amber-500" />
            <div>
              <span className="font-semibold block">{t("settings.offlineTitle")}</span>
              <span className="opacity-90">{t("settings.offlineDesc")}</span>
            </div>
          </div>
        )}

        {orgTabReadOnly && (
          <div className="flex items-center gap-3 p-3.5 bg-sky-500/10 border border-sky-500/30 rounded-lg text-sky-700 dark:text-sky-300 text-xs">
            <Info className="w-5 h-5 shrink-0 text-sky-500" />
            <div>
              <span className="font-semibold block">{t("settings.readOnlyTitle")}</span>
              <span className="opacity-90">{t("settings.readOnlyDesc")}</span>
            </div>
          </div>
        )}

        <Tabs
          items={tabItems}
          value={activeTab}
          onChange={(id) => selectTab(id as PlanningSettingsTabId)}
          aria-label={t("common.settings")}
        />

        <div className="pt-2 pb-12">
          <ApplicationTab active={activeTab === "app"} />
          <ServiceBehaviorTab active={activeTab === "services"} />
          <EventTypesTab active={activeTab === "eventTypes"} />
          <ResponsibilitiesTab active={activeTab === "responsibilities"} />
          <SettingsAboutTab
            active={activeTab === "about"}
            appName="Hosanna Planning"
            appVersion={APP_VERSION}
            organizationName={organization?.name}
            repoUrl="https://github.com/Apoll011/hosanna-suite"
            language={language}
            dependencies={planningDependencies}
          />
        </div>
      </div>
    </div>
  );
}
