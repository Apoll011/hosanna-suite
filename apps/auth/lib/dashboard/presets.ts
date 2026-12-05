import {
  isWidgetEligible,
  normalizeLayout,
  type DashboardContext,
  type DashboardLayout,
} from "@hosanna/dashboard/core";
import { authDashboardRegistry } from "@hosanna/dashboard/catalogs/auth";

export type AuthDashboardPreset = {
  id: string;
  role: "owner" | "admin" | "member";
  titleKey: string;
  descriptionKey: string;
  widgets: readonly string[];
};

export const authDashboardPresets: readonly AuthDashboardPreset[] = [
  {
    id: "owner-overview",
    role: "owner",
    titleKey: "home.dashboard.presets.ownerOverview.title",
    descriptionKey: "home.dashboard.presets.ownerOverview.description",
    widgets: [
      "auth.organization-overview",
      "auth.subscription",
      "auth.workspace-usage",
      "auth.members",
      "auth.invitations",
    ],
  },
  {
    id: "owner-worship",
    role: "owner",
    titleKey: "home.dashboard.presets.ownerWorship.title",
    descriptionKey: "home.dashboard.presets.ownerWorship.description",
    widgets: [
      "auth.app-launcher",
      "music.service-trends",
      "music.upcoming-plan-chart",
      "music.library-health",
      "music.most-played-songs",
    ],
  },
  {
    id: "owner-personal",
    role: "owner",
    titleKey: "home.dashboard.presets.ownerPersonal.title",
    descriptionKey: "home.dashboard.presets.ownerPersonal.description",
    widgets: [
      "auth.favorites",
      "auth.inbox",
      "auth.profile",
      "auth.security",
      "auth.organization-overview",
    ],
  },
  {
    id: "admin-operations",
    role: "admin",
    titleKey: "home.dashboard.presets.adminOperations.title",
    descriptionKey: "home.dashboard.presets.adminOperations.description",
    widgets: [
      "auth.organization-overview",
      "auth.members",
      "auth.invitations",
      "auth.teams",
      "auth.workspace-usage",
    ],
  },
  {
    id: "admin-worship",
    role: "admin",
    titleKey: "home.dashboard.presets.adminWorship.title",
    descriptionKey: "home.dashboard.presets.adminWorship.description",
    widgets: [
      "auth.next-service",
      "music.service-trends",
      "music.upcoming-plan-chart",
      "music.library-health",
      "music.repertoire-keys",
    ],
  },
  {
    id: "admin-personal",
    role: "admin",
    titleKey: "home.dashboard.presets.adminPersonal.title",
    descriptionKey: "home.dashboard.presets.adminPersonal.description",
    widgets: [
      "auth.app-launcher",
      "auth.favorites",
      "auth.inbox",
      "auth.send-notification",
      "auth.profile",
    ],
  },
  {
    id: "member-personal",
    role: "member",
    titleKey: "home.dashboard.presets.memberPersonal.title",
    descriptionKey: "home.dashboard.presets.memberPersonal.description",
    widgets: ["auth.app-launcher", "auth.favorites", "auth.inbox", "auth.profile", "auth.security"],
  },
  {
    id: "member-worship",
    role: "member",
    titleKey: "home.dashboard.presets.memberWorship.title",
    descriptionKey: "home.dashboard.presets.memberWorship.description",
    widgets: [
      "auth.next-service",
      "music.upcoming-services",
      "music.upcoming-plan-chart",
      "music.recent-songs",
    ],
  },
  {
    id: "member-library",
    role: "member",
    titleKey: "home.dashboard.presets.memberLibrary.title",
    descriptionKey: "home.dashboard.presets.memberLibrary.description",
    widgets: [
      "auth.library-summary",
      "music.library-health",
      "music.repertoire-keys",
      "music.collections",
      "music.most-played-songs",
    ],
  },
];

export function dashboardPresetsForRoles(roles: readonly string[]): readonly AuthDashboardPreset[] {
  const role = roles.includes("owner") ? "owner" : roles.includes("org.admin") ? "admin" : "member";
  return authDashboardPresets.filter((preset) => preset.role === role);
}

export function buildAuthDashboardPreset(
  preset: AuthDashboardPreset,
  context: DashboardContext,
): DashboardLayout {
  const items = preset.widgets.flatMap((id, index) => {
    const definition = authDashboardRegistry.get(id);
    if (!definition || !isWidgetEligible(definition, context)) return [];
    const { w, h } = definition.defaultSize;
    const x = index % 2 === 0 ? 0 : 6;
    const y = Math.floor(index / 2) * 4;
    return [
      {
        instanceId: `${id}:${preset.id}`,
        widget: id,
        x,
        y,
        w: Math.min(w, x === 6 ? 6 : 6),
        h,
        ...(definition.config?.defaults
          ? { config: structuredClone(definition.config.defaults) }
          : {}),
        ...(definition.config?.version ? { configVersion: definition.config.version } : {}),
      },
    ];
  });
  return normalizeLayout(
    { version: 1, items, hidden: [], seen: preset.widgets },
    authDashboardRegistry,
  );
}
