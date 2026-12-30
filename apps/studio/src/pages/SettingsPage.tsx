// SPDX-License-Identifier: AGPL-3.0-only

import { useSync } from "@/src/contexts/SyncContext";
import { useI18n } from "@/src/lib/i18n";
import { Alert, PageHeader, Tabs, useOnline } from "@hosanna/ui";

import { AppWindow, Info } from "lucide-react";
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
    <div className="h-full w-full overflow-y-auto bg-m3-bg text-m3-text p-4 sm:p-6">
      <div className="w-full space-y-6">
        <PageHeader title={t("common.settings")} />
        {!isOnline && (
          <Alert variant="warning" title={t("settings.offlineTitle")}>
            {t("settings.offlineDesc")}
          </Alert>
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
