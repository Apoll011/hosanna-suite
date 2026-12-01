import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "../../studio/src/contexts/AuthContext";
import { CacheHydrationProvider } from "../../studio/src/contexts/CacheHydrationProvider";
import { NavigationTransitionProvider } from "../../studio/src/contexts/NavigationTransitionContext";
import { PrintProvider } from "../../studio/src/contexts/PrintContext";
import { StudioPermissionsProvider } from "../../studio/src/contexts/StudioPermissionsProvider";
import { SyncProvider } from "../../studio/src/contexts/SyncContext";
import { ThemeProvider } from "../../studio/src/contexts/ThemeContext";
import { I18nProvider } from "../../studio/src/lib/i18n";
import { NavigationProgressBar } from "../../studio/src/components/NavigationProgressBar";
import { PlanningRoutes } from "./routes/PlanningRoutes";

export default function App() {
  return (
    <AuthProvider>
      <StudioPermissionsProvider>
        <I18nProvider>
          <ThemeProvider>
            <SyncProvider>
              <CacheHydrationProvider>
                <PrintProvider>
                  <BrowserRouter>
                    <NavigationTransitionProvider>
                      <NavigationProgressBar />
                      <PlanningRoutes />
                    </NavigationTransitionProvider>
                  </BrowserRouter>
                </PrintProvider>
              </CacheHydrationProvider>
            </SyncProvider>
          </ThemeProvider>
        </I18nProvider>
      </StudioPermissionsProvider>
    </AuthProvider>
  );
}
