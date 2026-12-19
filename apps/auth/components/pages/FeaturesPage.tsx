// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { posthog } from "@/lib/analytics";
import { useI18n } from "@/lib/ui/i18n";
import { PageHeader, SettingsFeaturesTab, type SettingsPostHogClient } from "@hosanna/ui";

export function FeaturesPage() {
  const { t, language } = useI18n();

  return (
    <>
      <PageHeader
        title={t("settings.app.tabs.features")}
        description={t("settings.app.features.pageDesc")}
      />
      <div className="pb-8">
        <SettingsFeaturesTab
          active
          posthog={(posthog as unknown as SettingsPostHogClient | null) ?? null}
          language={language}
        />
      </div>
    </>
  );
}
