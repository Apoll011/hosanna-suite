import { WorkspaceDataProvider } from "@hosanna/workspace-data/react";
import { useSync } from "./SyncContext";
import { useI18n, type TranslationKey } from "../lib/i18n";
import { track } from "../lib/posthog";

export function WorkspaceDataBindingsProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { showToast } = useSync();

  return (
    <WorkspaceDataProvider
      value={{
        t: (key, variables) => t(key as TranslationKey, variables),
        showToast: (message, type) => {
          showToast(message, type);
        },
        track,
      }}
    >
      {children}
    </WorkspaceDataProvider>
  );
}
