// SPDX-License-Identifier: AGPL-3.0-only
import { configureApiClient } from "@hosanna/workspace-data/api";
import { getAuthAppUrl } from "@hosanna/auth/client";
import { prefetchAuthAccount } from "@/src/lib/authAccountHandoff";
import { captureException } from "./lib/posthog";
import { preloadEditor } from "@hosanna/chordpro/editor";
import { useEffect } from "react";
import { BrowserRouter, useLocation } from "react-router-dom";
import { NavigationProgressBar } from "./components/NavigationProgressBar";
import { InteractiveOnboardingController } from "./components/tour/InteractiveOnboardingController";
import { AuthProvider } from "./contexts/AuthContext";
import { CacheHydrationProvider } from "./contexts/CacheHydrationProvider";
import { NavigationTransitionProvider } from "./contexts/NavigationTransitionContext";
import { PrintRuntimeProvider } from "./contexts/PrintRuntimeProvider";
import { StudioPermissionsProvider } from "./contexts/StudioPermissionsProvider";
import { SyncProvider } from "./contexts/SyncContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { WorkspaceDataBindingsProvider } from "./contexts/WorkspaceDataBindingsProvider";
import { I18nProvider } from "./lib/i18n";
import { trackPageview } from "./lib/posthog";
import { AppRoutes } from "./routes/AppRoutes";
import { DemoPage } from "./pages/DemoPage";

const isDemoEntryPath = () =>
  typeof window !== "undefined" && /^\/demo\/?$/.test(window.location.pathname);

configureApiClient(localStorage.getItem("server_url") || import.meta.env.VITE_API_URL || "/api", {
  identityBaseURL: getAuthAppUrl(),
  reportError: captureException,
});

function PageviewTracker() {
  const location = useLocation();
  useEffect(() => {
    trackPageview(window.location.href);
  }, [location.pathname, location.search]);
  return null;
}

export default function App() {
  useEffect(() => {
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    if (typeof ric === "function") {
      const id = ric(() => void preloadEditor(), { timeout: 1500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => void preloadEditor(), 1500);
    return () => window.clearTimeout(id);
  }, []);

  // Single idle warm for auth origin (TLS only — see authAccountHandoff).
  useEffect(() => {
    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    if (typeof ric === "function") {
      const id = ric(() => prefetchAuthAccount(), { timeout: 5000 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => prefetchAuthAccount(), 2000);
    return () => window.clearTimeout(id);
  }, []);

  if (isDemoEntryPath()) {
    return <DemoPage />;
  }

  return (
    <AuthProvider>
      <StudioPermissionsProvider>
        <I18nProvider>
          <ThemeProvider>
            <SyncProvider>
              <WorkspaceDataBindingsProvider>
                <CacheHydrationProvider>
                  <PrintRuntimeProvider>
                    <BrowserRouter>
                      <NavigationTransitionProvider>
                        <PageviewTracker />
                        <NavigationProgressBar />
                        <InteractiveOnboardingController />
                        <AppRoutes />
                      </NavigationTransitionProvider>
                    </BrowserRouter>
                  </PrintRuntimeProvider>
                </CacheHydrationProvider>
              </WorkspaceDataBindingsProvider>
            </SyncProvider>
          </ThemeProvider>
        </I18nProvider>
      </StudioPermissionsProvider>
    </AuthProvider>
  );
}
