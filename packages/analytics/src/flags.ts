// SPDX-License-Identifier: AGPL-3.0-only
export const FEATURE_FLAGS = {
  ccliReports: "ccli-reports",
  serviceItemAssignee: "service-item-assigne",
} as const;

export type FeatureFlagKey = (typeof FEATURE_FLAGS)[keyof typeof FEATURE_FLAGS];
