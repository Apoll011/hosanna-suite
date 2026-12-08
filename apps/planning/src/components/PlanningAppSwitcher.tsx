import { getAuthAppUrl } from "@hosanna/auth/client";
import { isDemoMode } from "@hosanna/demo";
import { AppSwitcher } from "@hosanna/ui";
import { useAuth } from "../contexts/AuthContext";
import { useI18n } from "../lib/i18n";

export function PlanningAppSwitcher() {
  const { language } = useI18n();
  const { user } = useAuth();
  const authOrigin = getAuthAppUrl();

  return (
    <AppSwitcher
      language={language}
      displayName={user?.name || user?.email || ""}
      appsUrl={`${authOrigin}/api/suite/apps`}
      homeHubUrl={`${authOrigin}/home`}
      currentAppId="planning"
      demoMode={isDemoMode()}
    />
  );
}
