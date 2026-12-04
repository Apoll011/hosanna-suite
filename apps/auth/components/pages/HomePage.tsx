"use client";
import { authDashboardRegistry, authDashboardRenderers } from "@/components/dashboard/registry";
import { WidgetGalleryModal } from "@/components/dashboard/WidgetGalleryModal";
import { PendingInvitationsPanel } from "@/components/invitations/PendingInvitationsPanel";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { useAuthUser } from "@/hooks/useAuthUser";
import { usePendingInvitations } from "@/hooks/usePendingInvitations";
import { homeSettings, migrateLegacyFavorites } from "@/lib/dashboard/settings";
import { buildAuthDashboardPreset, dashboardPresetsForRoles } from "@/lib/dashboard/presets";
import { useI18n } from "@/lib/ui/i18n";
import { resolveEffectivePermissions } from "@hosanna/auth";
import {
  addWidget,
  buildDefaultLayout,
  isWidgetEligible,
  mergeNewEligibleWidgets,
  normalizeLayout,
  removeWidget,
  type DashboardLayout,
} from "@hosanna/dashboard/core";
import { Dashboard, listRenderableWidgets } from "@hosanna/dashboard/react";
import {
  Button,
  loadSuiteApps,
  peekSuiteAppsCache,
  Spinner,
  Surface,
  type SuiteCatalogApp,
} from "@hosanna/ui";
import { Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

const GridstackAdapter = dynamic(
  () => import("@hosanna/dashboard/gridstack").then((module) => module.GridstackAdapter),
  { ssr: false },
);
const APPS_URL = "/api/suite/apps";

export function HomePage() {
  const { t } = useI18n();
  const { user, isLoading: userLoading } = useAuthUser({ loginRedirect: "/login?redirect=/home" });
  const pendingInvitations = usePendingInvitations(!userLoading && Boolean(user));
  const {
    organization,
    organizations,
    activeRoles,
    activeRole,
    isLoading: orgLoading,
  } = useActiveOrganization();
  const settings = useSyncExternalStore(homeSettings.subscribe, homeSettings.get, homeSettings.get);
  const [apps, setApps] = useState<SuiteCatalogApp[]>([]);
  const [appsLoading, setAppsLoading] = useState(true);
  const [layout, setLayout] = useState<DashboardLayout | null>(null);
  const [presetSelectionRequired, setPresetSelectionRequired] = useState(false);
  const [draft, setDraft] = useState<DashboardLayout | null>(null);
  const [editing, setEditing] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [error, setError] = useState(false);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const orgId = organization?.id ?? null;
  const permissionResolution = useMemo(
    () => resolveEffectivePermissions({ roles: activeRoles }),
    [activeRoles],
  );
  const context = useMemo(
    () => ({
      permissions: permissionResolution.allowed,
      orgRole: activeRole,
      roles: activeRoles,
      apps: apps.map(({ id, status, accessible }) => ({ id, status, accessible })),
    }),
    [permissionResolution.allowed, activeRole, activeRoles, apps],
  );

  useEffect(() => {
    migrateLegacyFavorites();
  }, []);

  useEffect(() => {
    const update = () => setMobile(window.matchMedia("(max-width: 767px)").matches);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (orgLoading) return;
    if (!organization && organizations.length === 0) window.location.assign("/onboarding");
  }, [orgLoading, organization, organizations.length]);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    setApps([]);
    setAppsLoading(true);
    setError(false);
    setLayout(null);
    setPresetSelectionRequired(false);
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
    const scopedUrl = APPS_URL + "?organizationId=" + encodeURIComponent(orgId);
    const cached = peekSuiteAppsCache(scopedUrl);
    if (cached && active) setApps(cached);
    void loadSuiteApps(scopedUrl, { force: !cached })
      .then((next) => {
        if (active) {
          setApps(next);
          setError(next.length === 0);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setAppsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId, catalogRevision]);

  useEffect(() => {
    if (!orgId || appsLoading || apps.length === 0) return;
    const saved = settings.layouts[orgId];
    if (!saved) {
      setLayout(null);
      setPresetSelectionRequired(true);
      return;
    }
    setPresetSelectionRequired(false);
    const initial = mergeNewEligibleWidgets(
      normalizeLayout(saved, authDashboardRegistry),
      context,
      authDashboardRegistry,
    );
    if (initial.items.length === 0) {
      setLayout(null);
      setPresetSelectionRequired(true);
      return;
    }
    setLayout(initial);
    if (JSON.stringify(saved) !== JSON.stringify(initial)) {
      homeSettings.set({ layouts: { ...settings.layouts, [orgId]: initial } });
    }
  }, [orgId, appsLoading, apps, context, settings.layouts]);

  const rolePresets = useMemo(() => dashboardPresetsForRoles(activeRoles), [activeRoles]);
  const chooseDashboardPreset = useCallback(
    (presetId: string) => {
      if (!orgId) return;
      const preset = rolePresets.find((candidate) => candidate.id === presetId);
      if (!preset) return;
      const next = buildAuthDashboardPreset(preset, context);
      setLayout(next);
      setPresetSelectionRequired(false);
      homeSettings.set({ layouts: { ...homeSettings.get().layouts, [orgId]: next } });
    },
    [orgId, rolePresets, context],
  );

  const beginEditing = useCallback(() => {
    if (layout) {
      setDraft(structuredClone(layout));
      setEditing(true);
    }
  }, [layout]);
  const cancelEditing = () => {
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };
  const saveEditing = () => {
    if (!orgId || !draft) return;
    const normalized = normalizeLayout(draft, authDashboardRegistry);
    setLayout(normalized);
    homeSettings.set({ layouts: { ...homeSettings.get().layouts, [orgId]: normalized } });
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };
  const resetEditing = () => setDraft(buildDefaultLayout(context, authDashboardRegistry));
  const handleRemove = useCallback((instanceId: string) => {
    setDraft((current) => (current ? removeWidget(current, instanceId) : current));
  }, []);
  const handleAddWidget = useCallback((widgetId: string) => {
    setDraft((current) =>
      current
        ? addWidget(current, widgetId, authDashboardRegistry, widgetId + ":" + crypto.randomUUID())
        : current,
    );
  }, []);

  const currentLayout = editing ? draft : layout;
  const renderLayout = currentLayout
    ? {
        ...currentLayout,
        items: currentLayout.items.filter((item) => {
          const definition = authDashboardRegistry.get(item.widget);
          return !definition || isWidgetEligible(definition, context);
        }),
      }
    : null;
  const usableWidgets = listRenderableWidgets(authDashboardRegistry, authDashboardRenderers);
  const gallery = usableWidgets.filter((definition) => isWidgetEligible(definition, context));

  if ((userLoading && !user) || (orgLoading && !organization)) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="md" label={t("common.loading")} />
      </div>
    );
  }
  if (!user || !orgId) return null;
  if (!appsLoading && error && !layout) {
    return (
      <main className="space-y-4">
        <h1 className="text-display">{t("home.title")}</h1>
        <PendingInvitationsPanel state={pendingInvitations} variant="home" />
        <p role="alert" className="text-sm text-m3-danger">
          {t("home.loadError")}
        </p>
        <Button variant="outline" onClick={() => setCatalogRevision((value) => value + 1)}>
          {t("home.dashboard.retry")}
        </Button>
      </main>
    );
  }

  return (
    <main className="space-y-6 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-display">{t("home.title")}</h1>
          <p className="mt-1 text-muted">{organization?.name}</p>
        </div>
        {editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setGalleryOpen(true)}
              icon={<Plus className="h-4 w-4" aria-hidden />}
            >
              {t("home.dashboard.gallery")}
            </Button>
            <Button variant="ghost" onClick={resetEditing}>
              {t("home.dashboard.reset")}
            </Button>
            <Button variant="outline" onClick={cancelEditing}>
              {t("home.dashboard.cancel")}
            </Button>
            <Button onClick={saveEditing}>{t("home.dashboard.done")}</Button>
          </div>
        ) : (
          <Button variant="outline" onClick={beginEditing}>
            {t("home.dashboard.customize")}
          </Button>
        )}
      </header>

      <PendingInvitationsPanel state={pendingInvitations} variant="home" />

      {error ? (
        <p role="alert" className="text-sm text-m3-danger">
          {t("home.loadError")}
        </p>
      ) : null}
      {appsLoading || (!renderLayout && !presetSelectionRequired) ? (
        <div className="flex justify-center py-12">
          <Spinner size="md" label={t("common.loading")} />
        </div>
      ) : presetSelectionRequired ? (
        <section className="space-y-4" aria-labelledby="dashboard-presets-title">
          <div>
            <h2 id="dashboard-presets-title" className="text-title text-m3-text">
              {t("home.dashboard.choosePreset")}
            </h2>
            <p className="mt-1 text-muted">{t("home.dashboard.choosePresetDescription")}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rolePresets.map((preset) => (
              <Surface key={preset.id} className="flex min-h-44 flex-col">
                <div className="mb-4 flex-1">
                  <h3 className="text-title text-m3-text">
                    {t(preset.titleKey as Parameters<typeof t>[0])}
                  </h3>
                  <p className="mt-1 text-sm text-m3-secondary">
                    {t(preset.descriptionKey as Parameters<typeof t>[0])}
                  </p>
                  <p className="mt-3 text-caption">
                    {t("home.dashboard.presetWidgetCount", {
                      count: preset.widgets.filter((id) => {
                        const definition = authDashboardRegistry.get(id);
                        return definition && isWidgetEligible(definition, context);
                      }).length,
                    })}
                  </p>
                </div>
                <Button onClick={() => chooseDashboardPreset(preset.id)}>
                  {t("home.dashboard.usePreset")}
                </Button>
              </Surface>
            ))}
          </div>
        </section>
      ) : (
        <div className="min-w-0 w-full">
          {editing && !mobile ? (
            <GridstackAdapter
              layout={renderLayout!}
              registry={authDashboardRegistry}
              renderers={authDashboardRenderers}
              onChange={setDraft}
              onRemove={handleRemove}
              removeLabel={t("home.dashboard.remove")}
              getTitle={(definition) => t(definition.title as Parameters<typeof t>[0])}
            />
          ) : (
            <Dashboard
              layout={renderLayout!}
              registry={authDashboardRegistry}
              renderers={authDashboardRenderers}
              editable={editing}
              removeLabel={t("home.dashboard.remove")}
              errorLabel={t("home.widgets.error")}
              getTitle={(definition) => t(definition.title as Parameters<typeof t>[0])}
              onRemove={handleRemove}
            />
          )}
        </div>
      )}

      <WidgetGalleryModal
        isOpen={editing && galleryOpen}
        onClose={() => setGalleryOpen(false)}
        widgets={gallery}
        draft={draft}
        apps={apps}
        onAddWidget={handleAddWidget}
      />
    </main>
  );
}
