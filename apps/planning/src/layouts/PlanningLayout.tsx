import { AiChatDock, AiChatToggle } from "@hosanna/logos-ai";
import { usePrint } from "@hosanna/print";
import {
  AccountMenu,
  InboxButton,
  WorkspaceAddressBar,
  WorkspaceFrame,
  WorkspaceMain,
  WorkspaceNavItem,
  WorkspaceSidebar,
  WorkspaceSurface,
  useCanAny,
  type WorkspaceBreadcrumbItem,
  type WorkspaceSidebarItem,
} from "@hosanna/ui";
import { Building2, CalendarDays, CalendarRange, Church, Trash2, UserRound } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { authClient } from "../lib/authClient";
import { getAuthOrigin } from "../lib/authOrigin";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useSync } from "../contexts/SyncContext";
import { ToastContainer } from "../components/Toast";
import { SyncStatusBadge } from "../components/SyncStatusBadge";
import { useService } from "../hooks/useServices";
import { useI18n } from "../lib/i18n";
import { useAppNavigate } from "../hooks/useAppNavigate";
import { PlanningAppSwitcher } from "../components/PlanningAppSwitcher";
import {
  PlanningCommandPalette,
  PlanningCommandPaletteTrigger,
} from "../components/PlanningCommandPalette";
import { PlanningLogosProvider } from "../logos/PlanningLogosProvider";

export function PlanningLayout() {
  const { t, language } = useI18n();
  const { user, organization, organizations, switchOrganization, logout } = useAuth();
  const { theme, setTheme, toggleDarkMode } = useTheme();
  const { showToast } = useSync();
  const location = useLocation();
  const { navigate } = useAppNavigate();
  const { granted: canManageTrash, loading: isTrashPermissionLoading } = useCanAny([
    "service.create",
    "agenda.create",
  ]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const page = location.pathname.slice(slugPrefix.length).split("/").filter(Boolean);
  const activePage = page[0] ?? "calendar";
  const serviceDetail = activePage === "services" && page.length > 1;
  const { data: service } = useService(serviceDetail ? page[1] : null);
  const { printService } = usePrint();

  const select = useCallback(
    (path: string) => {
      navigate(`${slugPrefix}/${path}`);
      if (window.innerWidth < 768) setSidebarOpen(false);
    },
    [navigate, slugPrefix],
  );

  const navItems = useMemo<WorkspaceSidebarItem[]>(
    () => [
      {
        id: "calendar",
        label: t("planningApp.calendar"),
        icon: <CalendarDays className="h-4 w-4" />,
        active: activePage === "calendar",
        onSelect: () => select("calendar"),
      },
      {
        id: "events",
        label: t("planningApp.events"),
        icon: <CalendarRange className="h-4 w-4" />,
        active: activePage === "events" || activePage === "agenda",
        onSelect: () => select("events"),
      },
      {
        id: "services",
        label: t("common.services"),
        icon: <Church className="h-4 w-4" />,
        active: activePage === "services",
        onSelect: () => select("services"),
      },
    ],
    [activePage, select, t],
  );

  const breadcrumbs = useMemo<WorkspaceBreadcrumbItem[]>(() => {
    if (serviceDetail) {
      return [
        {
          id: "services",
          label: t("common.services"),
          icon: <Church className="h-4 w-4" />,
          onSelect: () => select("services"),
        },
        {
          id: "service",
          label: service?.name ?? t("common.services"),
          icon: <Church className="h-4 w-4" />,
          current: true,
        },
      ];
    }

    const id = activePage === "agenda" ? "events" : activePage;
    const labels: Record<string, string> = {
      calendar: t("planningApp.calendar"),
      events: t("planningApp.events"),
      services: t("common.services"),
      trash: t("common.trash"),
    };
    const icons = {
      calendar: <CalendarDays className="h-4 w-4" />,
      events: <CalendarRange className="h-4 w-4" />,
      services: <Church className="h-4 w-4" />,
      trash: <Trash2 className="h-4 w-4" />,
    };

    return [
      {
        id,
        label: labels[id] ?? t("planningApp.calendar"),
        icon: icons[id as keyof typeof icons] ?? icons.calendar,
        current: true,
      },
    ];
  }, [activePage, select, service?.name, serviceDetail, t]);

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
  const authOrigin = getAuthOrigin();

  return (
    <PlanningLogosProvider>
      <PlanningCommandPalette
        slugPrefix={slugPrefix}
        navigate={navigate}
        logout={logout}
        currentService={serviceDetail ? (service ?? null) : null}
        sidebarCollapsed={sidebarCollapsed}
        toggleSidebar={() => setSidebarCollapsed((value) => !value)}
        toggleTheme={toggleDarkMode}
        setViewMode={setViewMode}
        printService={printService}
        showServiceViewActions={activePage === "services" && !serviceDetail}
      >
        <>
          <WorkspaceFrame>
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
              onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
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
                      onClick={() => select("trash")}
                    />
                  ) : null}
                  {user ? (
                    <div className="mt-2 border-t border-m3-border pt-2">
                      <AccountMenu
                        variant="extended"
                        collapsed={sidebarCollapsed}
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
                        hide={{ language: true }}
                        links={accountLinks}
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
            <WorkspaceMain>
              <WorkspaceSurface role="main">
                <WorkspaceAddressBar
                  breadcrumbs={breadcrumbs}
                  breadcrumbLabel={t("sidebar.mainMenu")}
                  mobileMenuLabel={t("sidebar.mainMenu")}
                  onToggleSidebar={() => setSidebarOpen((value) => !value)}
                  backLabel={t("addressBar.back")}
                  backDisabled={activePage === "calendar" && page.length < 2}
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
                      : undefined
                  }
                  actions={
                    <div className="flex w-full items-center justify-end gap-2 md:w-auto">
                      <PlanningCommandPaletteTrigger />
                      <SyncStatusBadge showText={false} />
                      <AiChatToggle />
                      <InboxButton client={authClient} language={language} className="shrink-0" />
                      <PlanningAppSwitcher />
                    </div>
                  }
                />
                <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-m3-bg">
                  <Outlet
                    context={{
                      viewMode,
                      density: "comfortable",
                      searchQuery,
                    }}
                  />
                </div>
              </WorkspaceSurface>
            </WorkspaceMain>
            <AiChatDock />
          </WorkspaceFrame>
          <ToastContainer />
        </>
      </PlanningCommandPalette>
    </PlanningLogosProvider>
  );
}
