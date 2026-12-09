import {
  isWidgetEligible,
  normalizeLayout,
  type DashboardContext,
  type DashboardLayout,
} from "@hosanna/dashboard/core";
import { authDashboardRegistry } from "@hosanna/dashboard/catalogs/auth";

export type AuthDashboardPresetGroup = "organization" | "planning" | "personal" | "worship";

export type AuthDashboardPreset = {
  id: string;
  role: "owner" | "admin" | "member";
  group: AuthDashboardPresetGroup;
  titleKey: string;
  descriptionKey: string;
  widgets: readonly string[];
};

export const authDashboardPresets: readonly AuthDashboardPreset[] = [
  {
    id: "owner-overview",
    role: "owner",
    group: "organization",
    titleKey: "home.dashboard.presets.ownerOverview.title",
    descriptionKey: "home.dashboard.presets.ownerOverview.description",
    widgets: [
      "auth.organization-overview",
      "auth.subscription",
      "auth.workspace-usage",
      "auth.members",
      "auth.invitations",
      "auth.todo",
    ],
  },
  {
    id: "owner-worship",
    role: "owner",
    group: "planning",
    titleKey: "home.dashboard.presets.ownerWorship.title",
    descriptionKey: "home.dashboard.presets.ownerWorship.description",
    widgets: [
      "auth.next-event",
      "auth.month-overview",
      "auth.upcoming-activity",
      "auth.schedule-chart",
      "auth.open-roles",
      "auth.todo",
    ],
  },
  {
    id: "owner-personal",
    role: "owner",
    group: "personal",
    titleKey: "home.dashboard.presets.ownerPersonal.title",
    descriptionKey: "home.dashboard.presets.ownerPersonal.description",
    widgets: [
      "auth.app-launcher",
      "auth.favorites",
      "auth.inbox",
      "auth.profile",
      "auth.security",
      "auth.todo",
    ],
  },
  {
    id: "admin-operations",
    role: "admin",
    group: "organization",
    titleKey: "home.dashboard.presets.adminOperations.title",
    descriptionKey: "home.dashboard.presets.adminOperations.description",
    widgets: [
      "auth.organization-overview",
      "auth.members",
      "auth.invitations",
      "auth.teams",
      "auth.workspace-usage",
      "auth.send-notification",
    ],
  },
  {
    id: "admin-worship",
    role: "admin",
    group: "planning",
    titleKey: "home.dashboard.presets.adminWorship.title",
    descriptionKey: "home.dashboard.presets.adminWorship.description",
    widgets: [
      "auth.next-event",
      "auth.month-overview",
      "auth.upcoming-activity",
      "auth.schedule-chart",
      "auth.open-roles",
      "auth.todo",
    ],
  },
  {
    id: "admin-personal",
    role: "admin",
    group: "personal",
    titleKey: "home.dashboard.presets.adminPersonal.title",
    descriptionKey: "home.dashboard.presets.adminPersonal.description",
    widgets: [
      "auth.app-launcher",
      "auth.favorites",
      "auth.inbox",
      "auth.send-notification",
      "auth.profile",
      "auth.todo",
    ],
  },
  {
    id: "member-personal",
    role: "member",
    group: "personal",
    titleKey: "home.dashboard.presets.memberPersonal.title",
    descriptionKey: "home.dashboard.presets.memberPersonal.description",
    widgets: [
      "auth.app-launcher",
      "auth.favorites",
      "auth.inbox",
      "auth.profile",
      "auth.security",
      "auth.todo",
    ],
  },
  {
    id: "member-worship",
    role: "member",
    group: "planning",
    titleKey: "home.dashboard.presets.memberWorship.title",
    descriptionKey: "home.dashboard.presets.memberWorship.description",
    widgets: [
      "auth.next-event",
      "auth.upcoming-activity",
      "auth.schedule-chart",
      "auth.open-roles",
      "auth.todo",
    ],
  },
  {
    id: "member-library",
    role: "member",
    group: "worship",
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
  let leftRow = 0;
  let rightRow = 0;
  const items = preset.widgets.flatMap((id) => {
    const definition = authDashboardRegistry.get(id);
    if (!definition || !isWidgetEligible(definition, context)) return [];
    const left = leftRow <= rightRow;
    const x = left ? 0 : 6;
    const y = left ? leftRow : rightRow;
    const w = 6;
    const h = definition.defaultSize.h;
    if (left) leftRow = y + h;
    else rightRow = y + h;
    return [
      {
        instanceId: `${id}:${preset.id}`,
        widget: id,
        x,
        y,
        w,
        h,
        ...(definition.config?.defaults
          ? { config: structuredClone(definition.config.defaults) }
          : {}),
        ...(definition.defaultData ? { data: structuredClone(definition.defaultData) } : {}),
        ...(definition.config?.version ? { configVersion: definition.config.version } : {}),
      },
    ];
  });
  return normalizeLayout(
    { version: 1, items, hidden: [], seen: preset.widgets },
    authDashboardRegistry,
  );
}
