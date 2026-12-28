import { getAuthAppUrl, redirectToAuthApp } from "@hosanna/auth/client";
import { AiChatDock, AiChatToggle } from "@hosanna/logos-ai";
import { usePrint } from "@hosanna/print";
import {
  AccountMenu,
  Badge,
  InboxButton,
  Spinner,
  SyncStatusBadge,
  ToastContainer,
  WorkspaceAddressBar,
  WorkspaceFrame,
  WorkspaceMain,
  WorkspaceNavItem,
  WorkspaceSidebar,
  WorkspaceSurface,
  useCanAny,
  type WorkspaceSidebarItem,
} from "@hosanna/ui";
import { useService } from "@hosanna/workspace-data/react";
import {
  Building2,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Church,
  Home,
  Settings,
  Trash2,
  UserRound,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useRegisterSW } from "virtual:pwa-register/react";
import { authClient } from "../lib/authClient";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useSync } from "../contexts/SyncContext";
import { useAgendaEvent } from "../hooks/useAgendaEvent";
import { usePlanningSettings } from "../hooks/usePersonalSettings";
import { usePlanningNavCounts } from "../hooks/usePlanningNavCounts";
import { useI18n } from "../lib/i18n";
import { useAppNavigate } from "../hooks/useAppNavigate";
import { PlanningAppSwitcher } from "../components/PlanningAppSwitcher";
import { PlanningCommandPalette } from "../components/PlanningCommandPalette";
import { PlanningCreateMenu } from "../components/PlanningCreateMenu";
import { PlanningLogosProvider } from "../logos/PlanningLogosProvider";
import { resolvePlanningBreadcrumbs, type PlanningBreadcrumbRoute } from "../routes/breadcrumbs";
import { planningHomePath, planningPagePath, type PlanningPagePath } from "../routes/routePaths";
import { PLANNING_ANALYTICS_PERMISSIONS } from "../utils/planningAnalyticsAccess";

function NavCountBadge({
  active,
  value,
  isLoading,
}: {
  active: boolean;
  value: number | null;
  isLoading: boolean;
}) {
  if (value !== null) {
    return (
      <Badge
        variant={active ? "accent" : "neutral"}
        className="min-w-6 justify-center tabular-nums"
      >
        {value}
      </Badge>
    );
  }
  if (!isLoading) return null;
  return (
    <span aria-hidden="true">
      <Badge variant="neutral" className="min-w-6 justify-center tabular-nums">
        &ndash;
      </Badge>
    </span>
  );
}

function OutletLoader() {
  const { t } = useI18n();
  return (
    <div className="flex flex-1 items-center justify-center bg-m3-bg">
      <Spinner size="lg" label={t("common.loading")} />
    </div>
  );
}

export function PlanningLayout() {
  const { t, tc, language, setPersonalLanguage } = useI18n();
  const { user, organization, organizations, switchOrganization, logout } = useAuth();
  const { theme, setTheme, toggleDarkMode } = useTheme();
  const { showToast, toasts, removeToast, syncStatus, triggerSyncCheck, lastSyncedAt } = useSync();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const location = useLocation();
  const leaderMode = new URLSearchParams(location.search).get("leader") === "1";
  const { navigate } = useAppNavigate();
  const { granted: canManageTrash, loading: isTrashPermissionLoading } = useCanAny([
    "service.create",
    "agenda.create",
  ]);
  const { granted: canViewAnalytics, loading: isAnalyticsPermissionLoading } = useCanAny([
    ...PLANNING_ANALYTICS_PERMISSIONS,
  ]);
  const { granted: canViewAvailability } = useCanAny(["availability.view", "availability.manage"]);
  const { settings, updateSetting } = usePlanningSettings();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarCollapsed = settings.sidebarCollapsed;
  const toggleSidebarCollapsed = useCallback(() => {
    updateSetting("sidebarCollapsed", !sidebarCollapsed);
  }, [sidebarCollapsed, updateSetting]);
  const [searchQuery, setSearchQuery] = useState("");
  const organizationSlug = organization?.slug ?? null;
  const slugPrefix = organizationSlug ? `/${organizationSlug}` : "";
  const page = location.pathname.slice(slugPrefix.length).split("/").filter(Boolean);
  const activePage = page[0] ?? "home";
  const prevActivePageRef = useRef(activePage);
  useEffect(() => {
    if (prevActivePageRef.current !== activePage) {
      prevActivePageRef.current = activePage;
      setSearchQuery("");
    }
  }, [activePage]);
  const serviceId = activePage === "services" ? (page[1] ?? null) : null;
  const serviceDetail = serviceId !== null;
  const { data: service, isLoading: isServiceLoading } = useService(serviceId);
  const availabilityMemberId = activePage === "availability" ? (page[1] ?? null) : null;
  const eventRouteId = activePage === "events" ? (page[1] ?? null) : null;
  const eventId =
    eventRouteId ??
    (activePage === "events" || activePage === "calendar"
      ? new URLSearchParams(location.search).get("event")
      : null);
  const { data: event, isLoading: isEventLoading } = useAgendaEvent(
    eventId,
    organization?.id ?? null,
  );
  const { printService } = usePrint();
  const { counts, isLoading: isCountsLoading } = usePlanningNavCounts();

  useEffect(() => {
    if (!needRefresh) return;
    showToast({
      id: "pwa-update",
      type: "info",
      title: t("layout.newVersionTitle"),
      description: t("layout.newVersionDesc"),
      duration: 0,
      action: {
        label: t("layout.reload"),
        onClick: () => {
          void updateServiceWorker(true);
        },
      },
    });
  }, [needRefresh, showToast, updateServiceWorker, t]);

  const select = useCallback(
    (path: PlanningPagePath) => {
      if (!organizationSlug) return;
      navigate(planningPagePath(organizationSlug, path));
      if (window.innerWidth < 768) setSidebarOpen(false);
    },
    [navigate, organizationSlug],
  );

  const navItems = useMemo<WorkspaceSidebarItem[]>(
    () => [
      {
        id: "home",
        label: t("planningApp.home"),
        icon: <Home className="h-4 w-4" />,
        active: activePage === "home",
        onSelect: () => select("home"),
      },
      {
        id: "calendar",
        label: t("planningApp.calendar"),
        icon: <CalendarDays className="h-4 w-4" />,
        active: activePage === "calendar",
        badge: (
          <NavCountBadge
            active={activePage === "calendar"}
            value={counts?.calendar ?? null}
            isLoading={isCountsLoading}
          />
        ),
        ariaLabel: counts
          ? `${t("planningApp.calendar")}, ${tc("sidebar.countCalendar", counts.calendar)}`
          : undefined,
        onSelect: () => select("calendar"),
      },
      ...(settings.showEventsInSidebar
        ? [
            {
              id: "events",
              label: t("planningApp.events"),
              icon: <CalendarRange className="h-4 w-4" />,
              active: activePage === "events",
              badge: (
                <NavCountBadge
                  active={activePage === "events"}
                  value={counts?.events ?? null}
                  isLoading={isCountsLoading}
                />
              ),
              ariaLabel: counts
                ? `${t("planningApp.events")}, ${tc("sidebar.countEvents", counts.events)}`
                : undefined,
              onSelect: () => select("events"),
            },
          ]
        : []),
      {
        id: "services",
        label: t("common.services"),
        icon: <Church className="h-4 w-4" />,
        active: activePage === "services",
        badge: (
          <NavCountBadge
            active={activePage === "services"}
            value={counts?.services ?? null}
            isLoading={isCountsLoading}
          />
        ),
        ariaLabel: counts
          ? `${t("common.services")}, ${tc("sidebar.countServices", counts.services)}`
          : undefined,
        onSelect: () => select("services"),
      },
      ...(canViewAvailability
        ? [
            {
              id: "availability",
              label: t("availability.navLabel"),
              icon: <CalendarClock className="h-4 w-4" />,
              active: activePage === "availability",
              onSelect: () => select("availability"),
            },
          ]
        : []),
    ],
    [
      activePage,
      canViewAvailability,
      counts,
      isCountsLoading,
      select,
      settings.showEventsInSidebar,
      t,
      tc,
    ],
  );

  const breadcrumbRoute = useMemo<PlanningBreadcrumbRoute>(() => {
    if (availabilityMemberId) {
      return {
        kind: "member",
        id: availabilityMemberId,
        label:
          organization?.members?.find((member) => member.id === availabilityMemberId)?.user.name ??
          t("availability.memberFallback"),
      };
    }
    if (serviceId) {
      return {
        kind: "service",
        id: serviceId,
        label:
          service?.name ??
          (isServiceLoading ? t("common.loading") : t("serviceDetailPage.serviceNotFound")),
      };
    }
    if (eventId) {
      return {
        kind: "event",
        id: eventId,
        parent: activePage === "calendar" ? "calendar" : "events",
        label: event?.title ?? (isEventLoading ? t("common.loading") : t("routes.notFound.title")),
      };
    }
    const pageName = activePage;
    const pagePath: PlanningPagePath =
      pageName === "calendar" ||
      pageName === "events" ||
      pageName === "home" ||
      pageName === "services" ||
      pageName === "availability" ||
      pageName === "analytics" ||
      pageName === "trash" ||
      pageName === "settings"
        ? pageName
        : "home";
    return { kind: "page", page: pagePath };
  }, [
    activePage,
    availabilityMemberId,
    event?.title,
    eventId,
    isEventLoading,
    isServiceLoading,
    organization?.members,
    service?.name,
    serviceId,
    t,
  ]);
  const breadcrumbs = useMemo(
    () =>
      resolvePlanningBreadcrumbs({
        route: breadcrumbRoute,
        labels: {
          home: t("planningApp.home"),
          calendar: t("planningApp.calendar"),
          events: t("planningApp.events"),
          services: t("common.services"),
          availability: t("availability.title"),
          analytics: t("analytics.title"),
          trash: t("common.trash"),
          settings: t("common.settings"),
          missingService: t("serviceDetailPage.serviceNotFound"),
          missingEvent: t("routes.notFound.title"),
        },
        paths: {
          home: organizationSlug ? planningPagePath(organizationSlug, "home") : "/home",
          calendar: organizationSlug ? planningPagePath(organizationSlug, "calendar") : "/calendar",
          events: organizationSlug ? planningPagePath(organizationSlug, "events") : "/events",
          services: organizationSlug ? planningPagePath(organizationSlug, "services") : "/services",
          availability: organizationSlug
            ? planningPagePath(organizationSlug, "availability")
            : "/availability",
          analytics: organizationSlug
            ? planningPagePath(organizationSlug, "analytics")
            : "/analytics",
          trash: organizationSlug ? planningPagePath(organizationSlug, "trash") : "/trash",
          settings: organizationSlug ? planningPagePath(organizationSlug, "settings") : "/settings",
        },
        homePath: organizationSlug ? planningHomePath(organizationSlug) : "/",
        navigate,
      }),
    [breadcrumbRoute, navigate, organizationSlug, t],
  );

  const handleSwitchOrganization = useCallback(
    async (org: { id: string }) => {
      const match = organizations.find((item) => item.id === org.id);
      if (!match) return;
      try {
        await switchOrganization(match);
      } catch {
        showToast(t("planningApp.switchWorkspaceError"), "error");
      }
    },
    [organizations, showToast, switchOrganization, t],
  );

  const accountLinks = [
    {
      href: "#account",
      label: t("suite.accountMenu.account"),
      icon: <UserRound className="h-4 w-4 text-m3-secondary" aria-hidden />,
    },
    {
      href: "#organization",
      label: t("suite.accountMenu.organization"),
      icon: <Building2 className="h-4 w-4 text-m3-secondary" aria-hidden />,
    },
  ];
  const authOrigin = getAuthAppUrl();

  return (
    <PlanningLogosProvider>
      <PlanningCommandPalette
        slugPrefix={slugPrefix}
        navigate={navigate}
        logout={logout}
        currentService={serviceDetail ? (service ?? null) : null}
        sidebarCollapsed={sidebarCollapsed}
        toggleSidebar={toggleSidebarCollapsed}
        toggleTheme={toggleDarkMode}
        printService={printService}
      >
        <>
          <WorkspaceFrame>
            {!leaderMode && (
              <WorkspaceSidebar
                data-testid="planning-sidebar"
                appName="Hosanna Planning"
                logo={
                  <img
                    src="/brand/planning-source.jpeg"
                    alt=""
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                }
                logoAlt="Hosanna Planning"
                open={sidebarOpen}
                collapsed={sidebarCollapsed}
                onDismiss={() => setSidebarOpen(false)}
                onToggleCollapse={toggleSidebarCollapsed}
                collapseLabel={t("sidebar.collapse")}
                expandLabel={t("sidebar.expand")}
                navigationLabel={t("sidebar.mainMenu")}
                navItems={navItems}
                headerContent={
                  organization ? (
                    <span className="truncate text-caption text-m3-secondary">
                      {organization.metadata?.shortName || organization.name}
                    </span>
                  ) : null
                }
                footerContent={
                  <div className="mt-auto shrink-0">
                    {!isTrashPermissionLoading && canManageTrash ? (
                      <WorkspaceNavItem
                        icon={<Trash2 className="h-4 w-4" />}
                        label={t("sidebar.trash")}
                        active={activePage === "trash"}
                        collapsed={sidebarCollapsed}
                        badge={
                          <NavCountBadge
                            active={activePage === "trash"}
                            value={counts?.trash ?? null}
                            isLoading={isCountsLoading}
                          />
                        }
                        aria-label={
                          counts
                            ? `${t("sidebar.trash")}, ${tc("sidebar.countTrash", counts.trash)}`
                            : undefined
                        }
                        onClick={() => select("trash")}
                      />
                    ) : null}
                    {user ? (
                      <div className="mt-2 border-t border-m3-border pt-2">
                        <AccountMenu
                          variant="extended"
                          collapsed={sidebarCollapsed}
                          organizationRole={user.role}
                          user={{
                            name: user.name,
                            email: user.email,
                            image: typeof user.image === "string" ? user.image : null,
                          }}
                          organization={
                            organization
                              ? {
                                  id: organization.id,
                                  name: organization.name,
                                  slug: organization.slug,
                                  logo: organization.logo ?? null,
                                }
                              : null
                          }
                          organizations={organizations.map((org) => ({
                            id: org.id,
                            name: org.name,
                            slug: org.slug,
                            logo: org.logo ?? null,
                          }))}
                          onSwitchOrganization={(org) => handleSwitchOrganization(org)}
                          onSignOut={logout}
                          language={language}
                          theme={{ value: theme, onChange: setTheme }}
                          languageControl={
                            <div className="flex items-center gap-1" role="group" aria-label={t("suite.accountMenu.language")}>
                              {(["pt", "en", "es"] as const).map((code) => (
                                <button
                                  key={code}
                                  type="button"
                                  aria-pressed={language === code}
                                  onClick={() => setPersonalLanguage(code)}
                                  className={`min-h-7 px-2 rounded-[var(--radius-sm)] text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                                    language === code
                                      ? "bg-m3-primary text-m3-on-primary"
                                      : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                                  }`}
                                >
                                  {code}
                                </button>
                              ))}
                            </div>
                          }
                          links={accountLinks}
                          sections={(close) => (
                            <>
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-m3-text transition-colors hover:bg-m3-hover"
                                onClick={() => {
                                  close();
                                  select("settings");
                                }}
                              >
                                <Settings className="h-4 w-4 text-m3-secondary" aria-hidden />
                                {t("common.settings")}
                              </button>
                              {!isAnalyticsPermissionLoading && canViewAnalytics ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-m3-text transition-colors hover:bg-m3-hover"
                                  onClick={() => {
                                    close();
                                    select("analytics");
                                  }}
                                >
                                  <BarChart3 className="h-4 w-4 text-m3-secondary" aria-hidden />
                                  {t("sidebar.openAnalytics")}
                                </button>
                              ) : null}
                            </>
                          )}
                          renderLink={(link, className, onNavigate) => (
                            <button
                              key={link.href}
                              type="button"
                              role="menuitem"
                              className={`${className} w-full cursor-pointer text-left`}
                              onClick={() => {
                                onNavigate();
                                const destination =
                                  link.href === "#organization"
                                    ? "/account/organization/profile"
                                    : "/account";
                                const url = new URL(destination, `${authOrigin}/`);
                                url.searchParams.set("returnUrl", window.location.href);
                                window.location.assign(url.toString());
                              }}
                            >
                              {link.icon}
                              {link.label}
                            </button>
                          )}
                        />
                      </div>
                    ) : null}
                  </div>
                }
              />
            )}
            <WorkspaceMain>
              <WorkspaceSurface role="main">
                {!leaderMode && (
                  <WorkspaceAddressBar
                    breadcrumbs={breadcrumbs}
                    breadcrumbLabel={t("sidebar.mainMenu")}
                    mobileMenuLabel={t("sidebar.mainMenu")}
                    onToggleSidebar={() => setSidebarOpen((value) => !value)}
                    backLabel={t("addressBar.back")}
                    backDisabled={activePage === "calendar" && page.length < 2 && !eventId}
                    onBack={() => navigate(-1)}
                    search={
                      activePage === "services" && !serviceDetail
                        ? {
                            value: searchQuery,
                            placeholder: t("addressBar.searchServices"),
                            label: t("addressBar.searchServices"),
                            clearLabel: t("addressBar.clearSearch"),
                            onChange: setSearchQuery,
                          }
                        : activePage === "events" && !eventRouteId
                          ? {
                              value: searchQuery,
                              placeholder: t("addressBar.searchEvents"),
                              label: t("addressBar.searchEvents"),
                              clearLabel: t("addressBar.clearSearch"),
                              onChange: setSearchQuery,
                            }
                          : undefined
                    }
                    actions={
                      <div className="flex items-center justify-end gap-2">
                        <AiChatToggle />
                        <PlanningCreateMenu slugPrefix={slugPrefix} navigate={navigate} />
                      </div>
                    }
                    secondaryActions={
                      <>
                        <SyncStatusBadge
                          syncStatus={syncStatus}
                          lastSyncedAt={lastSyncedAt}
                          onSync={triggerSyncCheck}
                          onOrgRequired={() =>
                            redirectToAuthApp("/home", { returnUrl: window.location.href })
                          }
                          language={language}
                          showText={false}
                        />
                        <InboxButton client={authClient} language={language} className="shrink-0" />
                        <PlanningAppSwitcher />
                      </>
                    }
                    moreLabel={t("addressBar.moreActions")}
                  />
                )}
                <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-m3-bg">
                  <Suspense fallback={<OutletLoader />}>
                    <div
                      key={`${activePage}:${serviceId ?? eventRouteId ?? ""}`}
                      className="planning-page-enter flex min-h-0 flex-1 flex-col overflow-hidden"
                    >
                      <Outlet context={{ searchQuery, setSearchQuery }} />
                    </div>
                  </Suspense>
                </div>
              </WorkspaceSurface>
            </WorkspaceMain>
            {!leaderMode && <AiChatDock />}
          </WorkspaceFrame>
          <ToastContainer toasts={toasts} onRemove={removeToast} />
        </>
      </PlanningCommandPalette>
    </PlanningLogosProvider>
  );
}
