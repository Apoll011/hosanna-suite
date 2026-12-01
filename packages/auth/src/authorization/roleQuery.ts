// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Prisma filter for a comma-separated `member.role` / `invitation.role` value.
 * Matches whole tokens only; never `contains` a bare role (that would match
 * `music.editor` inside another key).
 */
export function whereMemberHasAnyRole(role: string | readonly string[]) {
  const tokens = (Array.isArray(role) ? role : [role])
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    OR: tokens.flatMap((token) => [
      { role: token },
      { role: { startsWith: `${token},` } },
      { role: { endsWith: `,${token}` } },
      { role: { contains: `,${token},` } },
    ]),
  };
}
