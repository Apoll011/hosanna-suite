// SPDX-License-Identifier: AGPL-3.0-only
import type { TranslateFn, TranslationKey } from "@/lib/ui/i18n";

export function orgInitials(name?: string | null): string {
  if (!name?.trim()) return "·";
  return name
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const ROLE_LABEL_KEYS: Record<string, TranslationKey> = {
  owner: "settings.roles.owner",
  admin: "settings.roles.admin",
  "org.admin": "settings.roles.orgAdmin",
  "org.member": "settings.roles.orgMember",
  "org.member-viewer": "settings.roles.orgMemberViewer",
  "org.inviter": "settings.roles.orgInviter",
  "team.viewer": "settings.roles.teamViewer",
  "team.editor": "settings.roles.teamEditor",
  "team.manager": "settings.roles.teamManager",
  "music.contributor": "settings.roles.musicContributor",
  "music.editor": "settings.roles.musicEditor",
  "music.librarian": "settings.roles.musicLibrarian",
  "planning.participant": "settings.roles.planningParticipant",
  "planning.coordinator": "settings.roles.planningCoordinator",
  "planning.lead": "settings.roles.planningLead",
  "planning.manager": "settings.roles.planningManager",
  "platform.ai-user": "settings.roles.platformAiUser",
  "platform.notifier": "settings.roles.platformNotifier",
  // Removed keys stay readable on old invitations and cached rows.
  teamleader: "settings.roles.teamLeader",
  team_leader: "settings.roles.teamLeader",
  leader: "settings.roles.teamLeader",
  editor: "settings.roles.editor",
  musician: "settings.roles.musician",
  guest: "settings.roles.guest",
  member: "settings.roles.member",
};

const ROLE_DESCRIPTION_KEYS: Record<string, TranslationKey> = {
  owner: "settings.roleDescriptions.owner",
  admin: "settings.roleDescriptions.admin",
  "org.admin": "settings.roleDescriptions.orgAdmin",
  "org.member": "settings.roleDescriptions.orgMember",
  "org.member-viewer": "settings.roleDescriptions.orgMemberViewer",
  "org.inviter": "settings.roleDescriptions.orgInviter",
  "team.viewer": "settings.roleDescriptions.teamViewer",
  "team.editor": "settings.roleDescriptions.teamEditor",
  "team.manager": "settings.roleDescriptions.teamManager",
  "music.contributor": "settings.roleDescriptions.musicContributor",
  "music.editor": "settings.roleDescriptions.musicEditor",
  "music.librarian": "settings.roleDescriptions.musicLibrarian",
  "planning.participant": "settings.roleDescriptions.planningParticipant",
  "planning.coordinator": "settings.roleDescriptions.planningCoordinator",
  "planning.lead": "settings.roleDescriptions.planningLead",
  "planning.manager": "settings.roleDescriptions.planningManager",
  "platform.ai-user": "settings.roleDescriptions.platformAiUser",
  "platform.notifier": "settings.roleDescriptions.platformNotifier",
};

const ROLE_GROUP_KEYS: Record<string, TranslationKey> = {
  general: "settings.roleGroups.general",
  music: "settings.roleGroups.music",
  planning: "settings.roleGroups.planning",
  teams: "settings.roleGroups.teams",
  platform: "settings.roleGroups.platform",
};

export function roleDescription(role: string, t: TranslateFn): string {
  const key = ROLE_DESCRIPTION_KEYS[role] ?? ROLE_DESCRIPTION_KEYS[role.toLowerCase()];
  return key ? t(key) : "";
}

export function roleGroupLabel(group: string, t: TranslateFn): string {
  return t(ROLE_GROUP_KEYS[group] ?? ROLE_GROUP_KEYS.general);
}

export function roleLabel(role: string, t: TranslateFn): string {
  const tokens = role
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
  const labels = tokens.map((token) => {
    const key = ROLE_LABEL_KEYS[token] ?? ROLE_LABEL_KEYS[token.toLowerCase()];
    return key ? t(key) : token;
  });

  if (labels.length > 0) return labels.join(" + ");
  return t("settings.roles.orgMember");
}

export const DEFAULT_ACCENT_COLOR = "#0284c7";

export const PRESET_COLORS = [
  { name: "Sky", hex: "#0284c7" },
  { name: "Ocean", hex: "#5babdb" },
  { name: "Indigo", hex: "#4f46e5" },
  { name: "Emerald", hex: "#059669" },
  { name: "Amber", hex: "#d97706" },
  { name: "Rose", hex: "#e11d48" },
  { name: "Violet", hex: "#7c3aed" },
  { name: "Slate", hex: "#475569" },
] as const;

export type OrgAppearance = {
  accentColor: string;
  showBranding: boolean;
};

export type OrgGeneralSettings = {
  locale: string;
  timezone: string;
  weekStartsOn: number;
};

export const DEFAULT_GENERAL: OrgGeneralSettings = {
  locale: "pt-PT",
  timezone: "Europe/Lisbon",
  weekStartsOn: 1,
};

export function readOrgAppearance(metadata: Record<string, unknown>): OrgAppearance {
  const settings = (metadata.settings as Record<string, unknown> | undefined) || {};
  const appearance = (settings.appearance as Record<string, unknown> | undefined) || {};
  return {
    accentColor:
      typeof appearance.accentColor === "string" && appearance.accentColor
        ? appearance.accentColor
        : DEFAULT_ACCENT_COLOR,
    showBranding: appearance.showBranding !== false,
  };
}

export function readOrgGeneral(metadata: Record<string, unknown>): OrgGeneralSettings {
  const settings = (metadata.settings as Record<string, unknown> | undefined) || {};
  const general = (settings.general as Record<string, unknown> | undefined) || {};
  return {
    locale: typeof general.locale === "string" ? general.locale : DEFAULT_GENERAL.locale,
    timezone: typeof general.timezone === "string" ? general.timezone : DEFAULT_GENERAL.timezone,
    weekStartsOn:
      typeof general.weekStartsOn === "number"
        ? general.weekStartsOn
        : DEFAULT_GENERAL.weekStartsOn,
  };
}

export const selectClass =
  "w-full rounded-md border border-m3-border bg-m3-card text-m3-text text-sm px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary disabled:opacity-60 disabled:bg-m3-sidebar transition-colors cursor-pointer";
