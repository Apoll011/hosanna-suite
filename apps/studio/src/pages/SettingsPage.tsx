// SPDX-License-Identifier: AGPL-3.0-only

import { useSync } from "@/src/contexts/SyncContext";
import { useI18n } from "@/src/lib/i18n";
import { Tabs, useOnline } from "@hosanna/ui";

import { AppWindow, CloudOff, Info } from "lucide-react";
import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AboutTab } from "../components/settings/AboutTab";
import { AppearanceTab } from "../components/settings/AppearanceTab";

type TabType = "app" | "about";

const VALID_TABS: readonly TabType[] = ["app", "about"];

export const SettingsPage: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useSync();
  const isOnline = useOnline();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabType>(() =>
    VALID_TABS.includes(initialTab as TabType) ? (initialTab as TabType) : "app",
  );

  const [prevSearchParams, setPrevSearchParams] = useState(searchParams);
  if (searchParams !== prevSearchParams) {
    setPrevSearchParams(searchParams);
    const tab = searchParams.get("tab");
    if (VALID_TABS.includes(tab as TabType)) {
      setActiveTab(tab as TabType);
    }
  }

  const tabItems = [
    {
      id: "app" as const,
      label: t("settings.tabs.app"),
      icon: <AppWindow className="w-4 h-4" />,
    },
    {
      id: "about" as const,
      label: t("settings.tabs.about"),
      icon: <Info className="w-4 h-4" />,
    },
  ];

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
          <AboutTab active={activeTab === "about"} />
        </div>
      </div>
    </div>
  );
};
