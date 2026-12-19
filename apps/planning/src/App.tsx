import { BrowserRouter } from "react-router-dom";
import { AnalyticsProvider } from "@hosanna/analytics";
import { AuthProvider } from "./contexts/AuthContext";
import { CacheHydrationProvider } from "./contexts/CacheHydrationProvider";
import { NavigationTransitionProvider } from "./contexts/NavigationTransitionContext";
import { PrintRuntimeProvider } from "./contexts/PrintRuntimeProvider";
import { PlanningPermissionsProvider } from "./contexts/PlanningPermissionsProvider";
import { SyncProvider } from "./contexts/SyncContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { WorkspaceDataBindingsProvider } from "./contexts/WorkspaceDataBindingsProvider";
import { planningAnalytics } from "./lib/posthog";
import { I18nProvider } from "./lib/i18n";
import { NavigationProgressBar } from "./components/NavigationProgressBar";
import { PlanningRoutes } from "./routes/PlanningRoutes";
import { DemoPage } from "./pages/DemoPage";

const isDemoEntryPath = () =>
  typeof window !== "undefined" && /^\/demo\/?$/.test(window.location.pathname);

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
                  <CacheHydrationProvider>
                    <PrintRuntimeProvider>
                      <BrowserRouter>
                        <NavigationTransitionProvider>
                          <NavigationProgressBar />
                          <PlanningRoutes />
                        </NavigationTransitionProvider>
                      </BrowserRouter>
                    </PrintRuntimeProvider>
                  </CacheHydrationProvider>
                </WorkspaceDataBindingsProvider>
              </SyncProvider>
            </ThemeProvider>
          </I18nProvider>
        </PlanningPermissionsProvider>
      </AuthProvider>
    </AnalyticsProvider>
  );
}
