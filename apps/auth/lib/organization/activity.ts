// SPDX-License-Identifier: AGPL-3.0-only

export type OrganizationActivityEventKind =
  | "memberRoleUpdated"
  | "memberAdded"
  | "memberRemoved"
  | "memberInvited"
  | "inviteAccepted"
  | "inviteCanceled"
  | "organizationUpdated";

const EVENT_KINDS: Record<string, OrganizationActivityEventKind> = {
  organization_member_role_updated: "memberRoleUpdated",
  organization_member_added: "memberAdded",
  organization_member_removed: "memberRemoved",
  organization_member_invited: "memberInvited",
  organization_member_invite_accepted: "inviteAccepted",
  organization_member_invite_canceled: "inviteCanceled",
  organization_updated: "organizationUpdated",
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
