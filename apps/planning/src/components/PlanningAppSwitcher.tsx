import { AppSwitcher } from "@hosanna/ui";
import { useAuth } from "../../../studio/src/contexts/AuthContext";
import { getAuthAppUrl } from "../../../studio/src/lib/authUrl";
import { useI18n } from "../../../studio/src/lib/i18n";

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
    />
  );
}
