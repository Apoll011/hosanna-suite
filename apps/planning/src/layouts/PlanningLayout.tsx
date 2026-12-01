import {
  AccountMenu,
  InboxButton,
  WorkspaceAddressBar,
  WorkspaceFrame,
  WorkspaceMain,
  WorkspaceSidebar,
  WorkspaceSurface,
  type WorkspaceBreadcrumbItem,
  type WorkspaceSidebarItem,
} from "@hosanna/ui";
import { Building2, CalendarDays, CalendarRange, Church, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { navigateToAuthAccount } from "../../../studio/src/lib/authUrl";
import { authClient } from "../../../studio/src/lib/authClient";
import { useAuth } from "../../../studio/src/contexts/AuthContext";
import { useTheme } from "../../../studio/src/contexts/ThemeContext";
import { useSync } from "../../../studio/src/contexts/SyncContext";
import { ToastContainer } from "../../../studio/src/components/Toast";
import { SyncStatusBadge } from "../../../studio/src/components/SyncStatusBadge";
import { useI18n } from "../../../studio/src/lib/i18n";
import { useService } from "../../../studio/src/hooks/useServices";
import { PlanningAppSwitcher } from "../components/PlanningAppSwitcher";

export function PlanningLayout() {
  const { t, language } = useI18n();
  const { user, organization, organizations, switchOrganization, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useSync();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const page = location.pathname.slice(slugPrefix.length).split("/").filter(Boolean);
  const activePage = page[0] ?? "calendar";
  const serviceDetail = activePage === "services" && page.length > 1;
  const { data: service } = useService(serviceDetail ? page[1] : null);

  useEffect(() => {
    if (activePage !== "services") setSearchQuery("");
  }, [activePage]);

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
    };
    const icons = {
      calendar: <CalendarDays className="h-4 w-4" />,
      events: <CalendarRange className="h-4 w-4" />,
      services: <Church className="h-4 w-4" />,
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

  return (
    <>
      <WorkspaceFrame>
        <WorkspaceSidebar
          data-testid="planning-sidebar"
          appName="Hosanna Planning"
          logo={
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-m3-primary/10 text-m3-primary">
              <CalendarDays className="h-6 w-6" aria-hidden />
            </span>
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
            user ? (
              <div className="mt-auto border-t border-m3-border pt-2">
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
                        navigateToAuthAccount({
                          path:
                            link.href === "#organization"
                              ? "/account/organization/profile"
                              : undefined,
                          returnUrl: window.location.href,
                        });
                      }}
                    >
                      {link.icon}
                      {link.label}
                    </button>
                  )}
                />
              </div>
            ) : null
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
                  <SyncStatusBadge showText={false} />
                  <InboxButton client={authClient} language={language} className="shrink-0" />
                  <PlanningAppSwitcher />
                </div>
              }
            />
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-m3-bg">
              <Outlet
                context={{
                  viewMode: "grid",
                  density: "comfortable",
                  searchQuery,
                }}
              />
            </div>
          </WorkspaceSurface>
        </WorkspaceMain>
      </WorkspaceFrame>
      <ToastContainer />
    </>
  );
}
