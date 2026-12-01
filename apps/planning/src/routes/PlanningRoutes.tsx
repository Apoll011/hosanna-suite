import { Spinner, usePreloadPermissions } from "@hosanna/ui";
import { lazy, Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../../studio/src/contexts/AuthContext";
import { ExternalAuthRedirect } from "../../../studio/src/components/ExternalAuthRedirect";
import { ProtectedRoute } from "../../../studio/src/routes/ProtectedRoute";
import { useI18n } from "../../../studio/src/lib/i18n";
import { PlanningLayout } from "../layouts/PlanningLayout";

const AgendaPage = lazy(() =>
  import("../../../studio/src/pages/AgendaPage").then((module) => ({
    default: module.AgendaPage,
  })),
);
const CalendarPage = lazy(() =>
  import("../../../studio/src/pages/CalendarPage").then((module) => ({
    default: module.CalendarPage,
  })),
);
const ServicesPage = lazy(() =>
  import("../../../studio/src/pages/Services/ServicesPage").then((module) => ({
    default: module.ServicesPage,
  })),
);
const ServiceDetailPage = lazy(() =>
  import("../../../studio/src/pages/Services/ServiceDetailPage").then((module) => ({
    default: module.ServiceDetailPage,
  })),
);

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
  return <Navigate to={`/${organization.slug}/calendar`} replace />;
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
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/:slug" element={<OrganizationGuard />}>
              <Route element={<PlanningLayout />}>
                <Route index element={<Navigate to="calendar" replace />} />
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
                      <AgendaPage />
                    </ErrorBoundary>
                  }
                />
                <Route path="agenda" element={<Navigate to="../events" replace />} />
                <Route
                  path="services"
                  element={
                    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
                      <ServicesPage />
                    </ErrorBoundary>
                  }
                />
                <Route path="services/:id" element={<ServiceDetailPage />} />
                <Route path="*" element={<Navigate to="calendar" replace />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
