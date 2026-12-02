import { DEFAULT_LANGUAGE } from "./languages";
import { sharedMessages } from "./messages";
import { resolveString } from "./translate";
import type { Language } from "./types";

type OrganizationRoleLabelKey =
  | "settings.roles.owner"
  | "settings.roles.admin"
  | "settings.roles.orgAdmin"
  | "settings.roles.orgMember"
  | "settings.roles.orgMemberViewer"
  | "settings.roles.orgInviter"
  | "settings.roles.teamViewer"
  | "settings.roles.teamEditor"
  | "settings.roles.teamManager"
  | "settings.roles.musicContributor"
  | "settings.roles.musicEditor"
  | "settings.roles.musicLibrarian"
  | "settings.roles.planningParticipant"
  | "settings.roles.planningCoordinator"
  | "settings.roles.planningAdministrator"
  | "settings.roles.platformAiUser"
  | "settings.roles.platformNotifier"
  | "settings.roles.teamLeader"
  | "settings.roles.editor"
  | "settings.roles.musician"
  | "settings.roles.member"
  | "settings.roles.guest"
  | "settings.roles.roleUnavailable";

const roleLabelKeys: Readonly<Record<string, OrganizationRoleLabelKey>> = {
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
  "planning.administrator": "settings.roles.planningAdministrator",
  "platform.ai-user": "settings.roles.platformAiUser",
  "platform.notifier": "settings.roles.platformNotifier",
  teamleader: "settings.roles.teamLeader",
  team_leader: "settings.roles.teamLeader",
  leader: "settings.roles.teamLeader",
  editor: "settings.roles.editor",
  musician: "settings.roles.musician",
  member: "settings.roles.member",
  guest: "settings.roles.guest",
};

export function organizationRoleLabel(
  role: string | null | undefined,
  language: Language,
): string {
  const tokens = role
    ?.split(",")
    .map((token) => token.trim())
    .filter(Boolean);
  const labels = [
    ...new Set(
      (tokens ?? []).flatMap((token) => {
        const key = roleLabelKeys[token] ?? roleLabelKeys[token.toLowerCase()];
        return key ? [key] : [];
      }),
    ),
  ];

  if (labels.length === 0) {
    labels.push(tokens?.length ? "settings.roles.roleUnavailable" : "settings.roles.orgMember");
  }

  const messages = sharedMessages[language] ?? sharedMessages[DEFAULT_LANGUAGE];
  const fallback = sharedMessages[DEFAULT_LANGUAGE];
  return labels
    .map((key) => resolveString(messages, key) ?? resolveString(fallback, key) ?? key)
    .join(" + ");
}
