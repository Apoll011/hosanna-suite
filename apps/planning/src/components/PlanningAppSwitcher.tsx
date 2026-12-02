import { AppSwitcher } from "@hosanna/ui";
import { useAuth } from "../contexts/AuthContext";
import { useI18n } from "../lib/i18n";
import { getAuthOrigin } from "../lib/authOrigin";

export function PlanningAppSwitcher() {
  const { language } = useI18n();
  const { user } = useAuth();
  const authOrigin = getAuthOrigin();

  return (
    <AppSwitcher
      language={language}
      displayName={user?.name || user?.email || ""}
      appsUrl={`${authOrigin}/api/suite/apps`}
      homeHubUrl={`${authOrigin}/home`}
      currentAppId="planning"
    />
  );
}
