import { useCan } from "@hosanna/ui";
import { WorkspaceDataProvider } from "@hosanna/workspace-data/react";
import { useMemo } from "react";
import { authClient } from "../lib/authClient";
import { useI18n, type TranslationKey, type TranslationPluralKey } from "../lib/i18n";
import { track } from "../lib/posthog";
import { useAuth } from "./AuthContext";
import { useSync } from "./SyncContext";

export function WorkspaceDataBindingsProvider({ children }: { children: React.ReactNode }) {
  const { t, tc } = useI18n();
  const { showToast } = useSync();
  const { organization, teams, refetch } = useAuth();
  const { granted: canNotify } = useCan("notification.sent");

  const teamBindings = useMemo(() => {
    const memberIdByUserId = new Map(
      (organization?.members ?? []).map((member) => [member.userId, member.id]),
    );
    return teams.map((team) => ({
      id: team.id,
      name: team.name,
      memberIds: team.userIds
        .map((userId) => memberIdByUserId.get(userId))
        .filter((memberId): memberId is string => Boolean(memberId)),
    }));
  }, [organization?.members, teams]);

  const value = useMemo(
    () => ({
      t: (key: string, variables?: Record<string, string | number>) =>
        t(key as TranslationKey, variables),
      tc: (key: string, count: number, variables?: Record<string, string | number>) =>
        tc(key as TranslationPluralKey, count, variables),
      showToast: (message: string, type?: "success" | "error" | "info" | "warning") => {
        showToast(message, type);
      },
      track,
      organization,
      teams: teamBindings,
      refetchOrganization: refetch,
      updateOrganizationMetadata: async (metadata: Record<string, unknown>) => {
        await authClient.organization.update({ data: { metadata } });
      },
      canNotify,
    }),
    [canNotify, organization, teamBindings, refetch, showToast, t, tc],
  );

  return <WorkspaceDataProvider value={value}>{children}</WorkspaceDataProvider>;
}
