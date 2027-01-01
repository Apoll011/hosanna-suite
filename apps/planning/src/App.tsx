import { useEffect } from "react";
import { BrowserRouter, useLocation } from "react-router-dom";
import { AnalyticsProvider } from "@hosanna/analytics";
import { AuthProvider } from "./contexts/AuthContext";
import { NavigationTransitionProvider } from "./contexts/NavigationTransitionContext";
import { PrintRuntimeProvider } from "./contexts/PrintRuntimeProvider";
import { PlanningPermissionsProvider } from "./contexts/PlanningPermissionsProvider";
import { SyncProvider } from "./contexts/SyncContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { WorkspaceDataBindingsProvider } from "./contexts/WorkspaceDataBindingsProvider";
import { planningAnalytics, trackPageview } from "./lib/posthog";
import { I18nProvider } from "./lib/i18n";
import { NavigationProgressBar } from "./components/NavigationProgressBar";
import { PlanningRoutes } from "./routes/PlanningRoutes";
import { DemoPage } from "./pages/DemoPage";

const isDemoEntryPath = () =>
  typeof window !== "undefined" && /^\/demo\/?$/.test(window.location.pathname);

function PageviewTracker() {
  const location = useLocation();
  useEffect(() => {
    trackPageview(window.location.href);
  }, [location.pathname, location.search]);
  return null;
}

export default function App() {
  if (isDemoEntryPath()) {
    return <DemoPage />;
  }

  return (
    <AnalyticsProvider client={planningAnalytics}>
      <AuthProvider>
        <PlanningPermissionsProvider>
          <I18nProvider>
            <ThemeProvider>
              <SyncProvider>
                <WorkspaceDataBindingsProvider>
                  <PrintRuntimeProvider>
                    <BrowserRouter>
                      <NavigationTransitionProvider>
                        <PageviewTracker />
                        <NavigationProgressBar />
                        <PlanningRoutes />
                      </NavigationTransitionProvider>
                    </BrowserRouter>
                  </PrintRuntimeProvider>
                </WorkspaceDataBindingsProvider>
              </SyncProvider>
            </ThemeProvider>
          </I18nProvider>
        </PlanningPermissionsProvider>
      </AuthProvider>
    </AnalyticsProvider>
  );
}
