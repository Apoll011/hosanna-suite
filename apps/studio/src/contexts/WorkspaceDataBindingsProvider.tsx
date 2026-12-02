import { useCan } from "@hosanna/ui";
import { WorkspaceDataProvider } from "@hosanna/workspace-data/react";
import React, { useMemo } from "react";
import { authClient } from "../lib/authClient";
import { useI18n, type TranslationKey, type TranslationPluralKey } from "../lib/i18n";
import { track } from "../lib/posthog";
import { useAuth } from "./AuthContext";
import { useSync } from "./SyncContext";

export const WorkspaceDataBindingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { t, tc } = useI18n();
  const { showToast } = useSync();
  const { organization, refetch } = useAuth();
  const { granted: canNotify } = useCan("notification.sent");

  const value = useMemo(
    () => ({
      t: (key: string, variables?: Record<string, string | number>) =>
        t(key as TranslationKey, variables),
      tc: (key: string, count: number, variables?: Record<string, string | number>) =>
        tc(key as TranslationPluralKey, count, variables),
      showToast: (message: string, type?: "success" | "error" | "info" | "warning") => {
        showToast(message, type);
      },
      track: (event: string, properties?: Record<string, unknown>) =>
        track(event as Parameters<typeof track>[0], properties),
      organization,
      refetchOrganization: refetch,
      updateOrganizationMetadata: async (metadata: Record<string, unknown>) => {
        await authClient.organization.update({ data: { metadata } });
      },
      canNotify,
    }),
    [canNotify, organization, refetch, showToast, t, tc],
  );

  return <WorkspaceDataProvider value={value}>{children}</WorkspaceDataProvider>;
};
