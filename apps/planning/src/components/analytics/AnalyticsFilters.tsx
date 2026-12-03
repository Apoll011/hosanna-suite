/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { CalendarRange } from "lucide-react";
import { SpringDropdown } from "@hosanna/ui";
import type { TranslationKey } from "@/src/lib/i18n";
import {
  PLANNING_ANALYTICS_RANGE_IDS,
  type PlanningAnalyticsRangeId,
} from "@/src/utils/planningAnalytics";

export const ANALYTICS_RANGE_LABEL_KEYS: Record<PlanningAnalyticsRangeId, TranslationKey> = {
  last30: "analytics.ranges.last30",
  last90: "analytics.ranges.last90",
  last6m: "analytics.ranges.last6m",
  last12m: "analytics.ranges.last12m",
  next30: "analytics.ranges.next30",
  next90: "analytics.ranges.next90",
};

export function AnalyticsRangeFilter({
  value,
  onChange,
  label,
  t,
}: {
  value: PlanningAnalyticsRangeId;
  onChange: (value: PlanningAnalyticsRangeId) => void;
  label: string;
  t: (key: TranslationKey) => string;
}) {
  return (
    <SpringDropdown<PlanningAnalyticsRangeId>
      mode="single"
      ariaLabel={label}
      options={PLANNING_ANALYTICS_RANGE_IDS.map((id) => ({
        id,
        label: t(ANALYTICS_RANGE_LABEL_KEYS[id]),
      }))}
      selected={value}
      onChange={onChange}
      startAdornment={<CalendarRange className="h-3.5 w-3.5" />}
    />
  );
}
