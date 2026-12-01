// SPDX-License-Identifier: AGPL-3.0-only

export type UserInvitation = {
  id: string;
  organizationId: string;
  organizationName: string | null;
  email: string;
  role: string;
  status: "pending";
  expiresAt: string | null;
  createdAt: string | null;
};

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function readDate(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  return null;
}

export function parsePendingInvitations(rows: unknown, now = Date.now()): UserInvitation[] {
  if (!Array.isArray(rows)) return [];

  return rows.flatMap((row): UserInvitation[] => {
    if (!row || typeof row !== "object") return [];
    const invitation = row as Record<string, unknown>;
    const id = readString(invitation.id);
    const organizationId = readString(invitation.organizationId);
    if (!id || !organizationId || invitation.status !== "pending") return [];

    const expiresAt = readDate(invitation.expiresAt);
    if (expiresAt && Date.parse(expiresAt) <= now) return [];

    return [
      {
        id,
        organizationId,
        organizationName: readString(invitation.organizationName),
        email: readString(invitation.email) ?? "",
        role: readString(invitation.role) ?? "",
        status: "pending",
        expiresAt,
        createdAt: readDate(invitation.createdAt),
      },
    ];
  });
}

export function invitationOrganizationName(invitation: UserInvitation): string {
  return invitation.organizationName ?? invitation.organizationId;
}
