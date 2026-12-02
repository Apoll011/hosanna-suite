import { WorkspaceDataProvider } from "@hosanna/workspace-data/react";
import React from "react";
import { useSync } from "./SyncContext";
import { useI18n, type TranslationKey } from "../lib/i18n";
import { track } from "../lib/posthog";

export const WorkspaceDataBindingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { t } = useI18n();
  const { showToast } = useSync();

  return (
    <WorkspaceDataProvider
      value={{
        t: (key, variables) => t(key as TranslationKey, variables),
        showToast: (message, type) => {
          showToast(message, type);
        },
        track: (event, properties) => track(event as Parameters<typeof track>[0], properties),
      }}
    >
      {children}
    </WorkspaceDataProvider>
  );
};
