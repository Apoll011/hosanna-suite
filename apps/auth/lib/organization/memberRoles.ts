// SPDX-License-Identifier: AGPL-3.0-only
import {
  ROLE_PRESETS,
  can,
  canAssignRole,
  isOwner,
  normalizeAssignedRoles,
  permissionsForRole,
  serializeAssignedRoles,
  type RoleId,
  type RolePresetId,
} from "@hosanna/auth";

export type RoleArea = "general" | "music" | "planning" | "teams" | "platform";

export const ROLE_GROUPS: ReadonlyArray<{ id: RoleArea; roles: readonly RoleId[] }> = [
  {
    id: "general",
    roles: ["org.member", "org.member-viewer", "org.inviter", "org.admin"],
  },
  {
    id: "teams",
    roles: ["team.viewer", "team.editor", "team.manager"],
  },
  {
    id: "music",
    roles: ["music.contributor", "music.editor", "music.librarian"],
  },
  {
    id: "planning",
    roles: ["planning.participant", "planning.coordinator", "planning.administrator"],
  },
  { id: "platform", roles: ["platform.ai-user", "platform.notifier"] },
];

export const INVITE_ROLE_IDS: readonly RoleId[] = ROLE_GROUPS.flatMap((group) => group.roles);

export const PRESET_IDS: readonly RolePresetId[] = [
  "musician",
  "worship-leader",
  "team-leader",
  "song-librarian",
  "service-planner",
  "church-administrator",
  "viewer",
];

export type MemberRoleSource = string | readonly string[] | null | undefined;

export function memberRoleIds(source: MemberRoleSource): RoleId[] {
  return normalizeAssignedRoles(source);
}

export function isGrantable(actor: MemberRoleSource, role: RoleId): boolean {
  if (role === "owner") return false;
  return canAssignRole(actor, [role]);
}

export function grantableRoles(actor: MemberRoleSource): RoleId[] {
  return INVITE_ROLE_IDS.filter((role) => isGrantable(actor, role));
}

export function presetRoles(id: RolePresetId): RoleId[] {
  return normalizeAssignedRoles(ROLE_PRESETS[id]);
}

export function availablePresets(actor: MemberRoleSource): RolePresetId[] {
  return PRESET_IDS.filter((id) =>
    presetRoles(id).every((role) => role === "org.member" || isGrantable(actor, role)),
  );
}

/**
 * Roles whose permissions are fully covered by roles already selected. They
 * are display-only (checked + disabled) because the higher role grants them.
 */
export function inheritedRoles(source: MemberRoleSource): Set<RoleId> {
  const selected = new Set(memberRoleIds(source));
  const inherited = new Set<RoleId>();
  if (selected.has("owner")) {
    for (const role of INVITE_ROLE_IDS) if (role !== "owner") inherited.add(role);
    return inherited;
  }

  const covered = new Set<string>();
  for (const role of selected) {
    for (const permission of permissionsForRole(role)) covered.add(permission);
  }

  for (const role of INVITE_ROLE_IDS) {
    if (role === "owner" || role === "org.member" || selected.has(role)) continue;
    const permissions = permissionsForRole(role);
    if (permissions.length > 0 && permissions.every((permission) => covered.has(permission))) {
      inherited.add(role);
    }
  }
  return inherited;
}

export function matchingPreset(source: MemberRoleSource): RolePresetId | null {
  const key = serializeAssignedRoles(source);
  return PRESET_IDS.find((id) => serializeAssignedRoles(ROLE_PRESETS[id]) === key) ?? null;
}

export function toggleRole(current: MemberRoleSource, role: RoleId, enabled: boolean): RoleId[] {
  if (role === "owner" || role === "org.member") return memberRoleIds(current);
  const held = new Set(memberRoleIds(current));
  if (enabled) held.add(role);
  else held.delete(role);
  return memberRoleIds([...held]);
}

export type MemberLike = { id: string; role: string };

export type OwnershipTransferMember = { id: string; userId: string; role: string };

export type OwnershipTransferPlan<
  TMember extends OwnershipTransferMember = OwnershipTransferMember,
> = {
  currentOwner: TMember;
  targetOwner: TMember;
  currentOwnerNextRole: string;
};

export type OwnershipTransferPlanResult<
  TMember extends OwnershipTransferMember = OwnershipTransferMember,
> =
  | { ok: true; plan: OwnershipTransferPlan<TMember> }
  | { ok: false; reason: "not_owner" | "not_sole_owner" | "invalid_target" };

export function planOrganizationOwnershipTransfer<TMember extends OwnershipTransferMember>(
  members: readonly TMember[],
  currentUserId: string,
  targetMemberId: string,
): OwnershipTransferPlanResult<TMember> {
  const currentOwner = members.find(
    (member) => member.userId === currentUserId && isOwner(member.role),
  );
  if (!currentOwner) return { ok: false, reason: "not_owner" };

  const owners = members.filter((member) => isOwner(member.role));
  if (owners.length !== 1 || owners[0]?.id !== currentOwner.id) {
    return { ok: false, reason: "not_sole_owner" };
  }

  const targetOwner = members.find(
    (member) => member.id === targetMemberId && member.userId !== currentUserId,
  );
  if (!targetOwner || isOwner(targetOwner.role)) {
    return { ok: false, reason: "invalid_target" };
  }

  return {
    ok: true,
    plan: {
      currentOwner,
      targetOwner,
      currentOwnerNextRole: serializeAssignedRoles(["org.admin"]),
    },
  };
}

export function isOnlyOrganizationOwner(
  members: readonly { userId: string; role: string }[],
  userId: string,
): boolean {
  return (
    Boolean(userId) &&
    members.some((member) => member.userId === userId && isOwner(member.role)) &&
    members.filter((member) => isOwner(member.role)).length === 1
  );
}

export function isLastMemberManager(members: readonly MemberLike[], memberId: string): boolean {
  const target = members.find((member) => member.id === memberId);
  if (!target || !can(target.role, "member.update")) return false;
  return members.every((member) => member.id === memberId || !can(member.role, "member.update"));
}

export function wouldLoseMemberManagement(
  current: MemberRoleSource,
  next: MemberRoleSource,
): boolean {
  return can(current, "member.update") && !can(next, "member.update");
}

/** Whether the role can be switched off without locking the org out of member management. */
export function canRemoveRole(
  members: readonly MemberLike[],
  memberId: string,
  current: MemberRoleSource,
  role: RoleId,
): boolean {
  if (role === "owner" || role === "org.member") return false;
  const next = toggleRole(current, role, false);
  if (!wouldLoseMemberManagement(current, next)) return true;
  return !isLastMemberManager(members, memberId);
}

export function canSaveAccess(actor: MemberRoleSource, roles: MemberRoleSource): boolean {
  return canAssignRole(actor, roles);
}
