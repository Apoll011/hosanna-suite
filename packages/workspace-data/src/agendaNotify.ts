// SPDX-License-Identifier: AGPL-3.0-only
import type {
  AgendaEvent,
  ResponsibilityAssignment,
  ResponsibilityAssignee,
  ResponsibilityDefinition,
} from "./types";

export type AssignmentGroup = {
  memberId: string;
  labels: string[];
  responsibilityIds?: string[];
};

export function assignmentNotificationData(
  event: Pick<AgendaEvent, "id" | "date" | "title">,
  group: AssignmentGroup,
): Record<string, string> {
  return {
    eventId: event.id,
    date: event.date,
    title: event.title,
    ...(group.responsibilityIds?.length === 1
      ? { responsibilityId: group.responsibilityIds[0] }
      : {}),
  };
}

export const assigneeKey = (assignee: ResponsibilityAssignee): string =>
  assignee.type === "member"
    ? `member:${assignee.memberId}`
    : `name:${assignee.name.trim().toLowerCase()}`;

export const responsibilityLabel = (
  responsibility: ResponsibilityAssignment,
  definitionsById: Record<string, ResponsibilityDefinition>,
  fallback: string,
): string => definitionsById[responsibility.definitionId]?.label ?? fallback;

export const bulletList = (labels: string[]): string =>
  labels.map((label) => `• ${label}`).join("\n");

const pushLabel = (
  map: Map<string, AssignmentGroup>,
  memberId: string,
  label: string,
  responsibilityId?: string,
) => {
  const group = map.get(memberId);
  if (!group) {
    map.set(memberId, {
      memberId,
      labels: [label],
      ...(responsibilityId ? { responsibilityIds: [responsibilityId] } : {}),
    });
    return;
  }
  if (!group.labels.includes(label)) group.labels.push(label);
  if (responsibilityId) {
    group.responsibilityIds ??= [];
    if (!group.responsibilityIds.includes(responsibilityId)) {
      group.responsibilityIds.push(responsibilityId);
    }
  }
};

export function collectUnnotifiedAssignments(
  event: AgendaEvent,
  definitionsById: Record<string, ResponsibilityDefinition>,
  fallbackLabel: string,
  isReachable: (memberId: string) => boolean = () => true,
): AssignmentGroup[] {
  const groups = new Map<string, AssignmentGroup>();
  for (const responsibility of event.responsibilities) {
    const label = responsibilityLabel(responsibility, definitionsById, fallbackLabel);
    for (const assignee of responsibility.assignees) {
      if (assignee.type !== "member") continue;
      if (assignee.responseStatus && assignee.responseStatus !== "pending") continue;
      if (assignee.notified === true) continue;
      if (!isReachable(assignee.memberId)) continue;
      pushLabel(groups, assignee.memberId, label, responsibility.id);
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
      if (assignee.type !== "member") continue;
      if (!isReachable(assignee.memberId)) continue;
      members.add(assignee.memberId);
    }
  }
  return [...members];
}

export function groupAssignees(
  assignees: ResponsibilityAssignee[],
  label: string,
  isReachable: (memberId: string) => boolean = () => true,
): AssignmentGroup[] {
  const groups = new Map<string, AssignmentGroup>();
  for (const assignee of assignees) {
    if (assignee.type !== "member") continue;
    if (!isReachable(assignee.memberId)) continue;
    pushLabel(groups, assignee.memberId, label);
  }
  return [...groups.values()];
}

export function markMembersNotified(
  responsibilities: ResponsibilityAssignment[],
  memberIds: string[],
): ResponsibilityAssignment[] {
  if (memberIds.length === 0) return responsibilities;
  const sent = new Set(memberIds);
  return responsibilities.map((responsibility) => ({
    ...responsibility,
    assignees: responsibility.assignees.map((assignee) =>
      assignee.type === "member" && sent.has(assignee.memberId) && assignee.notified !== true
        ? { ...assignee, notified: true }
        : assignee,
    ),
  }));
}

export function mergeAssigneeNotificationState(
  previous: ResponsibilityAssignee[],
  incoming: ResponsibilityAssignee[],
): ResponsibilityAssignee[] {
  const previousByKey = new Map(previous.map((assignee) => [assigneeKey(assignee), assignee]));
  return incoming.map((assignee) => {
    const prior = previousByKey.get(assigneeKey(assignee));
    const merged: ResponsibilityAssignee = prior
      ? prior.notified === undefined
        ? { ...assignee, notified: assignee.notified ?? false }
        : { ...assignee, notified: prior.notified }
      : assignee.type === "member"
        ? { type: "member", memberId: assignee.memberId, notified: false }
        : { ...assignee, notified: false };
    if (prior?.type !== "member" || merged.type !== "member") return merged;
    return {
      ...merged,
      responseStatus: merged.responseStatus ?? prior.responseStatus,
      responseAt: merged.responseAt ?? prior.responseAt,
      assignedByUserId: merged.assignedByUserId ?? prior.assignedByUserId,
    };
  });
}
