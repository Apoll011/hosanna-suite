// SPDX-License-Identifier: AGPL-3.0-only

export type OrganizationActivityEventKind =
  | "memberRoleUpdated"
  | "memberAdded"
  | "memberRemoved"
  | "memberInvited"
  | "inviteAccepted"
  | "inviteCanceled"
  | "inviteRejected"
  | "organizationCreated"
  | "organizationUpdated"
  | "organizationDeleted"
  | "teamCreated"
  | "teamUpdated"
  | "teamDeleted"
  | "teamMemberAdded"
  | "teamMemberRemoved";

const EVENT_KINDS: Record<string, OrganizationActivityEventKind> = {
  organization_member_role_updated: "memberRoleUpdated",
  organization_member_added: "memberAdded",
  organization_member_removed: "memberRemoved",
  organization_member_invited: "memberInvited",
  organization_member_invite_accepted: "inviteAccepted",
  organization_member_invite_canceled: "inviteCanceled",
  organization_member_invite_rejected: "inviteRejected",
  organization_created: "organizationCreated",
  organization_updated: "organizationUpdated",
  organization_deleted: "organizationDeleted",
  organization_team_created: "teamCreated",
  organization_team_updated: "teamUpdated",
  organization_team_deleted: "teamDeleted",
  organization_team_member_added: "teamMemberAdded",
  organization_team_member_removed: "teamMemberRemoved",
};

export function organizationActivityKind(eventType: string): OrganizationActivityEventKind | null {
  return EVENT_KINDS[eventType] ?? null;
}

export function splitActivityRoles(roles: string | null): string[] {
  return (
    roles
      ?.split(",")
      .map((role) => role.trim())
      .filter(Boolean) ?? []
  );
}

export function diffActivityRoles(previous: string | null, current: string | null) {
  const previousRoles = splitActivityRoles(previous);
  const currentRoles = splitActivityRoles(current);
  const previousSet = new Set(previousRoles);
  const currentSet = new Set(currentRoles);

  return {
    added: currentRoles.filter((role) => !previousSet.has(role)),
    removed: previousRoles.filter((role) => !currentSet.has(role)),
  };
}
