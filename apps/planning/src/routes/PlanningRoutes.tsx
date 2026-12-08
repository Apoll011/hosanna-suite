import { ExternalAuthRedirect, Spinner, usePreloadPermissions } from "@hosanna/ui";
import { Suspense, useEffect } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { ProtectedRoute } from "./ProtectedRoute";
import { useI18n } from "../lib/i18n";
import { PlanningLayout } from "../layouts/PlanningLayout";
import { planningHomePath } from "./routePaths";
import {
  AnalyticsPage,
  AssignmentRequestsPage,
  AvailabilityPage,
  CalendarPage,
  EventDetailPage,
  EventsPage,
  HomePage,
  ServiceDetailPage,
  ServicesPage,
  SettingsPage,
  TrashPage,
  prefetchQueue,
} from "./routePreloader";
import { DemoPage } from "../pages/DemoPage";

type NetworkConnectionLike = {
  saveData?: boolean;
  effectiveType?: string;
};

function canPrefetch(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  if (!connection) return true;
  if (connection.saveData) return false;
  return !["slow-2g", "2g"].includes(connection.effectiveType || "");
}

function runWhenIdle(cb: () => void, timeout = 2000): number {
  if (typeof window === "undefined") return 0;
  if ("requestIdleCallback" in window) {
    return window.requestIdleCallback(cb, { timeout });
  }
  return globalThis.setTimeout(cb, 1) as unknown as number;
}

function cancelIdle(id: number): void {
  if (typeof window === "undefined") return;
  if ("cancelIdleCallback" in window) {
    window.cancelIdleCallback(id);
  } else {
    globalThis.clearTimeout(id);
  }
}

function prefetchRemainingRoutes(): () => void {
  if (!canPrefetch()) return () => {};

  let index = 0;
  let idleId = 0;
  let cancelled = false;

  const step = () => {
    if (cancelled || index >= prefetchQueue.length) return;
    const load = prefetchQueue[index++];
    void load().catch(() => {});
    idleId = runWhenIdle(step);
  };

  idleId = runWhenIdle(step);
  return () => {
    cancelled = true;
    cancelIdle(idleId);
  };
}

function PageLoader() {
  const { t } = useI18n();
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-m3-bg">
      <Spinner size="lg" label={t("common.loading")} />
    </div>
  );
}

function RouteErrorFallback({ resetErrorBoundary }: { resetErrorBoundary: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-75 flex-1 flex-col items-center justify-center p-6 text-center">
      <h2 className="mb-2 text-title font-semibold">{t("routes.errorBoundary.title")}</h2>
      <p className="mb-4 text-muted">{t("routes.errorBoundary.desc")}</p>
      <button
        type="button"
        onClick={resetErrorBoundary}
        className="min-h-10 rounded-md bg-m3-primary px-4 py-2 text-white hover:bg-m3-primary-dark"
      >
        {t("routes.errorBoundary.reloadBtn")}
      </button>
    </div>
  );
}

function HomeRedirect() {
  const { organization, isLoading } = useAuth();
  if (isLoading || !organization?.slug) return <PageLoader />;
  return <Navigate to={planningHomePath(organization.slug)} replace />;
}

function UnknownPlanningPathRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={slug ? planningHomePath(slug) : "/"} replace />;
}

function OrganizationGuard() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { organization, isLoading } = useAuth();

  if (isLoading) return <PageLoader />;
  if (!organization) return <Navigate to="/" replace />;
  if (slug !== organization.slug) {
    const correctedPath = location.pathname.replace(
      new RegExp(`^/${slug}`),
      `/${organization.slug}`,
    );
    return <Navigate to={`${correctedPath}${location.search}${location.hash}`} replace />;
  }
  return <Outlet />;
}

export function PlanningRoutes() {
  usePreloadPermissions();

  useEffect(() => prefetchRemainingRoutes(), []);

  return (
    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<ExternalAuthRedirect path="/login" />} />
          <Route path="/register" element={<ExternalAuthRedirect path="/register" />} />
          <Route path="/onboarding" element={<ExternalAuthRedirect path="/onboarding" />} />
          <Route path="/two-factor" element={<ExternalAuthRedirect path="/two-factor" />} />
          <Route path="/auth/error" element={<ExternalAuthRedirect path="/auth/error" />} />
          <Route path="/verify-email" element={<ExternalAuthRedirect path="/verify-email" />} />
          <Route
            path="/forgot-password"
            element={<ExternalAuthRedirect path="/forgot-password" />}
          />
          <Route path="/reset-password" element={<ExternalAuthRedirect path="/reset-password" />} />
          <Route
            path="/accept-invitation"
            element={<ExternalAuthRedirect path="/accept-invitation" />}
          />
          <Route path="/demo" element={<DemoPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/:slug" element={<OrganizationGuard />}>
              <Route element={<PlanningLayout />}>
                <Route index element={<Navigate to="home" replace />} />
                <Route
                  path="home"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <HomePage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="calendar"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <CalendarPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="events"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <EventsPage />
                    </ErrorBoundary>
                  }
                />
                <Route path="agenda" element={<Navigate to="../events" replace />} />
                <Route
                  path="events/:id"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <EventDetailPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="services"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <ServicesPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="services/:id"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <ServiceDetailPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="assignments"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <AssignmentRequestsPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="availability"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <AvailabilityPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="availability/:memberId"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <AvailabilityPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="analytics"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <AnalyticsPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="trash"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <TrashPage />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <SettingsPage />
                    </ErrorBoundary>
                  }
                />
                <Route path="*" element={<UnknownPlanningPathRedirect />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
