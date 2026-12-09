/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { navigateToAuthAccount } from "@/src/lib/authAccountHandoff";
import { useSync } from "@/src/contexts/SyncContext";
import { useI18n } from "@/src/lib/i18n";
import { PageHeader, Tabs, useOnline } from "@hosanna/ui";

import { isDemoMode } from "@hosanna/demo";
import { AppWindow, CloudOff, Info, Zap } from "lucide-react";
import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AboutTab } from "../components/settings/AboutTab";
import { AppearanceTab } from "../components/settings/AppearanceTab";
import { FeaturesTab } from "../components/settings/FeaturesTab";

type TabType = "app" | "features" | "about";

const VALID_TABS: TabType[] = ["app", "features", "about"];

/** Old bookmarks whose tabs now live under Hosanna Planning or another Settings tab. */
const SETTINGS_TAB_ALIASES: Record<string, TabType> = {
  durations: "app",
  services: "app",
  responsibilities: "app",
};

/** Legacy Settings bookmarks that now live on auth. */
const MOVED_TO_AUTH: Record<string, string> = {
  account: "/account",
  workspace: "/account/organization/profile",
  members: "/account/organization/members",
  billing: "/account/organization/billing",
  general: "/account/organization/regional",
  loginActivity: "/account/organization/activity",
  notifications: "/account/organization/notifications",
  ai: "/account/organization/ai",
  printing: "/account/organization/printing",
};

export const SettingsPage: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useSync();
  const isOnline = useOnline();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (VALID_TABS.includes(initialTab as TabType)) return initialTab as TabType;
    return "app";
  });

  const [prevSearchParams1, setPrevSearchParams1] = useState(searchParams);
  if (searchParams !== prevSearchParams1) {
    setPrevSearchParams1(searchParams);
    const tab = searchParams.get("tab");
    if (tab) {
      const alias = SETTINGS_TAB_ALIASES[tab];
      if (alias) {
        const next = new URLSearchParams(searchParams);
        next.set("tab", alias);
        setSearchParams(next, { replace: true });
        setActiveTab(alias);
      } else {
        const authPath = MOVED_TO_AUTH[tab];
        if (authPath) {
          if (isDemoMode()) {
            setActiveTab("app");
            const next = new URLSearchParams(searchParams);
            next.set("tab", "app");
            setSearchParams(next, { replace: true });
          } else {
            navigateToAuthAccount({
              path: authPath,
              returnUrl: typeof window !== "undefined" ? window.location.href : undefined,
            });
          }
        }
      }
    }
  }

  const [prevSearchParams2, setPrevSearchParams2] = useState(searchParams);
  const [prevActiveTab, setPrevActiveTab] = useState(activeTab);
  if (searchParams !== prevSearchParams2 || activeTab !== prevActiveTab) {
    setPrevSearchParams2(searchParams);
    setPrevActiveTab(activeTab);
    const tab = searchParams.get("tab");
    if (VALID_TABS.includes(tab as TabType) && tab !== activeTab) {
      setActiveTab(tab as TabType);
    }
  }

  const tabs = [
    {
      id: "app" as const,
      label: t("settings.tabs.app"),
      icon: <AppWindow className="w-4 h-4" />,
      requiresNetwork: false,
      show: true,
    },
    {
      id: "features" as const,
      label: t("settings.tabs.features"),
      icon: <Zap className="w-4 h-4" />,
      requiresNetwork: false,
      show: true,
    },
    {
      id: "about" as const,
      label: t("settings.tabs.about"),
      icon: <Info className="w-4 h-4" />,
      requiresNetwork: false,
      show: true,
    },
  ];

  const tabItems = tabs
    .filter((tab) => tab.show)
    .map((tab) => ({
      id: tab.id,
      label: tab.label,
      icon: tab.icon,
      disabled: !isOnline && tab.requiresNetwork,
    }));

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

        <Tabs
          items={tabItems}
          value={activeTab}
          onChange={(id) => {
            const nextId = id as TabType;
            setActiveTab(nextId);
            const next = new URLSearchParams(searchParams);
            next.set("tab", nextId);
            setSearchParams(next, { replace: true });
          }}
          aria-label={t("common.settings")}
        />

        <div className="pt-2 pb-12">
          <AppearanceTab active={activeTab === "app"} showToast={showToast} />
          <FeaturesTab active={activeTab === "features"} />
          <AboutTab active={activeTab === "about"} />
        </div>
      </div>
    </div>
  );
};
