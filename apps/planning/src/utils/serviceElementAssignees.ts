/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Assignee, ServiceElementAssignee } from "@hosanna/workspace-data/types";

export const MAX_SERVICE_ELEMENT_ASSIGNEES = 20;

function normalizeExternalName(name: string | undefined): string {
  return (name ?? "").trim().replace(/\s+/g, " ");
}

export function serviceElementAssigneeKey(assignee: ServiceElementAssignee): string {
  const memberId = assignee.memberId?.trim();
  if (memberId) return `member:${memberId}`;
  return `external:${normalizeExternalName(assignee.name).toLowerCase()}`;
}

function assigneeValueKey(assignee: Assignee): string {
  return assignee.type === "member"
    ? `member:${assignee.memberId.trim()}`
    : `external:${normalizeExternalName(assignee.name).toLowerCase()}`;
}

export function serviceElementAssigneesSignature(
  assignees: readonly ServiceElementAssignee[] | undefined,
): string {
  return JSON.stringify(
    (assignees ?? []).map((assignee) => [
      assignee.id ?? null,
      assignee.memberId ?? null,
      assignee.name ?? null,
      assignee.role ?? null,
      assignee.notified === true,
      assignee.status ?? "pending",
    ]),
  );
}

export function serviceElementAssigneesMatch(
  a: readonly ServiceElementAssignee[] | undefined,
  b: readonly ServiceElementAssignee[] | undefined,
): boolean {
  return serviceElementAssigneesSignature(a) === serviceElementAssigneesSignature(b);
}

export function toAssigneeValues(
  assignees: readonly ServiceElementAssignee[] | undefined,
): Assignee[] {
  const seen = new Set<string>();
  const values: Assignee[] = [];
  for (const assignee of assignees ?? []) {
    const memberId = assignee.memberId?.trim();
    const name = normalizeExternalName(assignee.name);
    if (!memberId && !name) continue;
    const value: Assignee = memberId ? { type: "member", memberId } : { type: "external", name };
    const key = assigneeValueKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    values.push(value);
  }
  return values;
}

export function mergeServiceElementAssignees(
  previous: readonly ServiceElementAssignee[] | undefined,
  values: readonly Assignee[],
  options: {
    memberNameById: ReadonlyMap<string, string>;
    createId?: () => string;
    maxAssignees?: number;
  },
): ServiceElementAssignee[] {
  const createId = options.createId ?? (() => crypto.randomUUID());
  const maxAssignees = options.maxAssignees ?? MAX_SERVICE_ELEMENT_ASSIGNEES;
  const previousByKey = new Map<string, ServiceElementAssignee>();
  for (const assignee of previous ?? []) {
    const key = serviceElementAssigneeKey(assignee);
    if (!previousByKey.has(key)) previousByKey.set(key, assignee);
  }

  const seen = new Set<string>();
  const next: ServiceElementAssignee[] = [];
  for (const value of values) {
    if (next.length >= maxAssignees) break;
    const memberId = value.type === "member" ? value.memberId.trim() : "";
    const name = value.type === "external" ? normalizeExternalName(value.name) : "";
    if (value.type === "member" ? !memberId : !name) continue;
    const key = assigneeValueKey(value);
    if (seen.has(key)) continue;
    seen.add(key);

    const existing = previousByKey.get(key);
    if (existing) {
      next.push(existing);
      continue;
    }

    if (value.type === "member") {
      next.push({
        id: createId(),
        memberId,
        name: options.memberNameById.get(memberId) ?? memberId,
        status: "pending",
        notified: false,
      });
    } else {
      next.push({
        id: createId(),
        name,
        status: "pending",
        notified: false,
      });
    }
  }
  return next;
}
