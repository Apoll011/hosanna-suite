/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { posthog } from "@/src/lib/posthog";
import { renderHtml } from "@tanstack/markdown/html";
import { SettingsFeaturesTab, type SettingsPostHogClient } from "@hosanna/ui";
import React from "react";

export interface FeaturesTabProps {
  active: boolean;
}

export const FeaturesTab: React.FC<FeaturesTabProps> = ({ active }) => {
  const { language } = useI18n();
  return (
    <SettingsFeaturesTab
      active={active}
      posthog={(posthog as unknown as SettingsPostHogClient | null) ?? null}
      language={language}
      renderMarkdown={renderHtml}
    />
  );
};
