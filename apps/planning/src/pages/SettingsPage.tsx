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
import {
  isPlanningSettingsTabDisabled,
  resolvePlanningSettingsTab,
  type PlanningSettingsTabId,
} from "@/src/utils/settingsAccess";
import {
  PageHeader,
  SettingsAboutTab,
  SettingsFeaturesTab,
  Tabs,
  useCan,
  useOnline,
  type SettingsAboutDependency,
} from "@hosanna/ui";
import { AppWindow, CalendarDays, Church, CloudOff, Info, Users, Zap } from "lucide-react";
import { useSearchParams } from "react-router-dom";

const PLANNING_DEPENDENCIES: SettingsAboutDependency[] = [
  { name: "Better Auth", license: "MIT", type: "Autenticação & RBAC" },
  { name: "React Router Dom", license: "MIT", type: "Navegação" },
  { name: "Lucide React", license: "ISC", type: "Ícones" },
  { name: "Preact", license: "MIT", type: "Framework UI" },
  { name: "Tailwind CSS", license: "MIT", type: "Estilização" },
  { name: "@hosanna/calendar", license: "AGPL-3.0-only", type: "Calendário" },
  { name: "@hosanna/chordpro", license: "Apache-2.0", type: "ChordPro" },
  { name: "@hosanna/workspace-data", license: "AGPL-3.0-only", type: "Dados partilhados" },
];

export function SettingsPage() {
  const { t, language } = useI18n();
  const { organization } = useAuth();
  const isOnline = useOnline();
  const { granted: canManage } = useCan("settings.manage");
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = resolvePlanningSettingsTab(searchParams.get("tab"), {
    canManage,
    online: isOnline,
  });

  const selectTab = (id: PlanningSettingsTabId) => {
    if (isPlanningSettingsTabDisabled(id, { online: isOnline })) return;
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
      id: "features" as const,
      label: t("settings.tabs.features"),
      icon: <Zap className="w-4 h-4" />,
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
        <PageHeader title={t("common.settings")} description={t("settings.pageDesc")} />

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
          <SettingsFeaturesTab
            active={activeTab === "features"}
            posthog={null}
            language={language}
          />
          <SettingsAboutTab
            active={activeTab === "about"}
            appName="Hosanna Planning"
            appVersion={APP_VERSION}
            organizationName={organization?.name}
            repoUrl="https://github.com/Apoll011/hosanna-suite"
            language={language}
            dependencies={PLANNING_DEPENDENCIES}
          />
        </div>
      </div>
    </div>
  );
}
