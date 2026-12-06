// SPDX-License-Identifier: AGPL-3.0-only
type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function assigneesOf(responsibility: JsonObject): JsonObject[] {
  return Array.isArray(responsibility.assignees)
    ? responsibility.assignees.filter(isJsonObject)
    : [];
}

/**
 * Keep only the responsibilities where `memberId` is assigned, and strip the
 * other assignees so personal calendars never expose someone else's schedule.
 */
export function scopeResponsibilitiesForMember(raw: unknown, memberId: string): JsonObject[] {
  if (!Array.isArray(raw)) return [];

  const scoped: JsonObject[] = [];
  for (const responsibility of raw) {
    if (!isJsonObject(responsibility)) continue;

    const ownAssignees = assigneesOf(responsibility).filter(
      (assignee) => assignee.type === "member" && assignee.memberId === memberId,
    );
    if (ownAssignees.length === 0) continue;

    scoped.push({ ...responsibility, assignees: ownAssignees });
  }
  return scoped;
}
