/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ActivityTab } from "@/src/components/analytics/ActivityTab";
import { LibraryHealthTab } from "@/src/components/analytics/LibraryHealthTab";
import { RepertoireTab } from "@/src/components/analytics/RepertoireTab";
import { UsageOverviewTab } from "@/src/components/analytics/UsageOverviewTab";
import { useI18n } from "@/src/lib/i18n";
import { PageHeader, Tabs, useCan } from "@hosanna/ui";

import { CalendarClock, Gauge, HeartPulse, ListMusic } from "lucide-react";
import React, { useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";

type TabType = "usage" | "libraryHealth" | "repertoire" | "activity";

const VALID_TABS: TabType[] = ["usage", "libraryHealth", "repertoire", "activity"];

export const AnalyticsPage: React.FC = () => {
  const { t } = useI18n();
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { granted: canViewHealth, loading: permLoading } = useCan("library.health");

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabType>(
    VALID_TABS.includes(initialTab as TabType) ? (initialTab as TabType) : "usage",
  );

  const [prevSearchParamsAnalytics, setPrevSearchParamsAnalytics] = useState(searchParams);
  if (searchParams !== prevSearchParamsAnalytics) {
    setPrevSearchParamsAnalytics(searchParams);
    const tab = searchParams.get("tab");
    if (VALID_TABS.includes(tab as TabType) && tab !== activeTab) {
      setActiveTab(tab as TabType);
    }
  }

  if (permLoading) {
    return null;
  }

  if (!canViewHealth) {
    return <Navigate to={slug ? `/${slug}/folders` : "/"} replace />;
  }

  const tabItems = [
    {
      id: "usage",
      label: t("analytics.tabs.usage"),
      icon: <Gauge className="w-4 h-4" />,
    },
    {
      id: "libraryHealth",
      label: t("analytics.tabs.libraryHealth"),
      icon: <HeartPulse className="w-4 h-4" />,
    },
    {
      id: "repertoire",
      label: t("analytics.tabs.repertoire"),
      icon: <ListMusic className="w-4 h-4" />,
    },
    {
      id: "activity",
      label: t("analytics.tabs.activity"),
      icon: <CalendarClock className="w-4 h-4" />,
    },
  ];

  return (
    <div className="h-full w-full overflow-y-auto bg-m3-bg text-m3-text p-4 sm:p-6">
      <div className="w-full space-y-6">
        <PageHeader title={t("analytics.title")} description={t("analytics.desc")} />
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
          aria-label={t("analytics.title")}
        />

        <div className="pt-2 pb-12">
          <UsageOverviewTab active={activeTab === "usage"} />
          <LibraryHealthTab active={activeTab === "libraryHealth"} />
          <RepertoireTab active={activeTab === "repertoire"} />
          <ActivityTab active={activeTab === "activity"} />
        </div>
      </div>
    </div>
  );
};
