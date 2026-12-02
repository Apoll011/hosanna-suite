// SPDX-License-Identifier: AGPL-3.0-only
import type {
  AgendaEvent,
  Assignee,
  Responsibility,
  ResponsibilityCategory,
} from "./types";

export type AssignmentGroup = {
  memberId: string;
  labels: string[];
};

export const assigneeKey = (a: Assignee): string =>
  a.memberId ? `member:${a.memberId}` : `name:${a.name.trim().toLowerCase()}`;

export const responsibilityLabel = (
  responsibility: Responsibility,
  categoriesById: Record<string, ResponsibilityCategory>,
  fallback: string,
): string => categoriesById[responsibility.categoryId]?.label ?? fallback;

export const bulletList = (labels: string[]): string =>
  labels.map((label) => `• ${label}`).join("\n");

const pushLabel = (map: Map<string, AssignmentGroup>, memberId: string, label: string) => {
  const group = map.get(memberId);
  if (!group) {
    map.set(memberId, { memberId, labels: [label] });
    return;
  }
  if (!group.labels.includes(label)) group.labels.push(label);
};

export function collectUnnotifiedAssignments(
  event: AgendaEvent,
  categoriesById: Record<string, ResponsibilityCategory>,
  fallbackLabel: string,
  isReachable: (memberId: string) => boolean = () => true,
): AssignmentGroup[] {
  const groups = new Map<string, AssignmentGroup>();
  for (const responsibility of event.responsibilities) {
    const label = responsibilityLabel(responsibility, categoriesById, fallbackLabel);
    for (const assignee of responsibility.assignees) {
      if (!assignee.memberId) continue;
      if (assignee.notified === true) continue;
      if (!isReachable(assignee.memberId)) continue;
      pushLabel(groups, assignee.memberId, label);
    }
  }
  return [...groups.values()];
}

export function collectEventMembers(
  event: AgendaEvent,
  isReachable: (memberId: string) => boolean = () => true,
): string[] {
  const members = new Set<string>();
  for (const responsibility of event.responsibilities) {
    for (const assignee of responsibility.assignees) {
      if (!assignee.memberId) continue;
      if (!isReachable(assignee.memberId)) continue;
      members.add(assignee.memberId);
    }
  }
  return [...members];
}

export function groupAssignees(
  assignees: Assignee[],
  label: string,
  isReachable: (memberId: string) => boolean = () => true,
): AssignmentGroup[] {
  const groups = new Map<string, AssignmentGroup>();
  for (const assignee of assignees) {
    if (!assignee.memberId) continue;
    if (!isReachable(assignee.memberId)) continue;
    pushLabel(groups, assignee.memberId, label);
  }
  return [...groups.values()];
}

export function markMembersNotified(
  responsibilities: Responsibility[],
  memberIds: string[],
): Responsibility[] {
  if (memberIds.length === 0) return responsibilities;
  const sent = new Set(memberIds);
  return responsibilities.map((responsibility) => ({
    ...responsibility,
    assignees: responsibility.assignees.map((assignee) =>
      assignee.memberId && sent.has(assignee.memberId) && assignee.notified !== true
        ? { ...assignee, notified: true }
        : assignee,
    ),
  }));
}

export function mergeAssigneeNotificationState(
  previous: Assignee[],
  incoming: Assignee[],
): Assignee[] {
  const stateByKey = new Map(previous.map((a) => [assigneeKey(a), a.notified]));
  return incoming.map((assignee) => {
    const notified = stateByKey.get(assigneeKey(assignee));
    if (notified === undefined) {
      return assignee.notified === undefined ? { ...assignee, notified: false } : assignee;
    }
    return assignee.notified === notified ? assignee : { ...assignee, notified };
  });
}
