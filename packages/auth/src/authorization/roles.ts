// SPDX-License-Identifier: AGPL-3.0-only
import { adminAc, ownerAc } from "better-auth/plugins/organization/access";
import { ac } from "./permission.js";

/** Read-only organization baseline. Every non-owner member carries it. */
export const orgMember = ac.newRole({
  song: ["access"],
  folder: ["access"],
  service: ["access"],
  collection: ["access"],
  agenda: ["access"],
  responsibility: ["access"],
  availability: ["self"],
  export: ["pdf"],
});

export const orgMemberViewer = ac.newRole({ member: ["access"], availability: ["self"] });

export const orgInviter = ac.newRole({ invitation: ["create"] });

export const teamViewer = ac.newRole({ team: ["access"] });

export const teamEditor = ac.newRole({
  member: ["access"],
  team: ["access", "update"],
});

export const teamManager = ac.newRole({
  member: ["access"],
  team: ["access", "create", "update", "delete"],
});

/** Governance layer. No content, billing, or backup import. */
const governanceStatements = {
  ...adminAc.statements,
  member: ["access", ...adminAc.statements.member],
  team: ["access", ...adminAc.statements.team],
  responsibility: ["access", "create", "update", "delete"],
  availability: ["self", "view", "manage"],
  reporting: ["access", "manage", "export"],
  settings: ["manage"],
  ai: ["manage", "use"],
  backup: ["export"],
  notification: ["sent"],
} as const;

export const orgAdmin = ac.newRole({ ...governanceStatements });

/** Frozen compatibility key for stored `admin` rows. Same governance set as org.admin. */
export const admin = orgAdmin;

export const owner = ac.newRole({
  song: ["create", "access", "update", "delete", "import"],
  service: ["create", "access", "update", "delete"],
  folder: ["create", "update", "access", "delete"],
  collection: ["create", "update", "access", "delete"],
  agenda: ["create", "access", "update", "delete"],
  responsibility: ["create", "access", "update", "delete"],
  availability: ["self", "view", "manage"],
  reporting: ["access", "manage", "export"],
  settings: ["manage"],
  ai: ["manage", "use"],
  export: ["pdf"],
  library: ["health"],
  billing: ["manage", "access"],
  backup: ["export", "import"],
  notification: ["sent"],
  ...ownerAc.statements,
  member: ["access", ...ownerAc.statements.member],
  team: ["access", ...ownerAc.statements.team],
});

export const musicContributor = ac.newRole({
  song: ["create", "access", "update", "import"],
});

export const musicEditor = ac.newRole({
  song: ["create", "access", "update", "import"],
  folder: ["create", "update", "access"],
  collection: ["create", "update", "access"],
  library: ["health"],
});

export const musicLibrarian = ac.newRole({
  song: ["create", "access", "update", "delete", "import"],
  folder: ["create", "update", "access", "delete"],
  collection: ["create", "update", "access", "delete"],
  library: ["health"],
});

export const planningParticipant = ac.newRole({
  service: ["access", "update"],
  agenda: ["access", "update"],
  availability: ["self", "view"],
});

export const planningCoordinator = ac.newRole({
  service: ["create", "access", "update"],
  agenda: ["create", "access", "update"],
  availability: ["self", "view", "manage"],
});

export const planningAdministrator = ac.newRole({
  service: ["create", "access", "update", "delete"],
  agenda: ["create", "access", "update", "delete"],
  availability: ["self", "view", "manage"],
});

export const platformAiUser = ac.newRole({
  ai: ["use"],
});

export const platformNotifier = ac.newRole({
  notification: ["sent"],
});

export const roles = {
  owner,
  admin,
  "org.admin": orgAdmin,
  "org.member": orgMember,
  "org.member-viewer": orgMemberViewer,
  "org.inviter": orgInviter,
  "team.viewer": teamViewer,
  "team.editor": teamEditor,
  "team.manager": teamManager,
  "music.contributor": musicContributor,
  "music.editor": musicEditor,
  "music.librarian": musicLibrarian,
  "planning.participant": planningParticipant,
  "planning.coordinator": planningCoordinator,
  "planning.administrator": planningAdministrator,
  "platform.ai-user": platformAiUser,
  "platform.notifier": platformNotifier,
} as const;

export type RoleId = keyof typeof roles;

/** @deprecated Use `RoleId`. */
export type AppRole = RoleId;

/** Display / fallback precedence. Index 0 is the most significant held role. */
export const ROLE_PRIORITY: readonly RoleId[] = [
  "owner",
  "admin",
  "org.admin",
  "planning.administrator",
  "team.manager",
  "org.member-viewer",
  "org.inviter",
  "team.editor",
  "team.viewer",
  "music.librarian",
  "music.editor",
  "planning.coordinator",
  "music.contributor",
  "planning.participant",
  "platform.notifier",
  "platform.ai-user",
  "org.member",
];

export const BASELINE_ROLE: RoleId = "org.member";
export const OWNER_ROLE: RoleId = "owner";

export type RolePresetId =
  | "musician"
  | "worship-leader"
  | "team-leader"
  | "song-librarian"
  | "service-planner"
  | "church-administrator"
  | "viewer";

export const ROLE_PRESETS: Readonly<Record<RolePresetId, readonly RoleId[]>> = {
  musician: ["org.member", "music.contributor", "planning.participant", "platform.ai-user"],
  "worship-leader": ["org.member", "music.editor", "planning.coordinator", "platform.ai-user"],
  "team-leader": [
    "org.member",
    "music.editor",
    "planning.coordinator",
    "org.inviter",
    "team.editor",
    "platform.notifier",
    "platform.ai-user",
  ],
  "song-librarian": ["org.member", "music.librarian"],
  "service-planner": ["org.member", "planning.coordinator"],
  "church-administrator": ["org.member", "org.admin"],
  viewer: ["org.member"],
};
