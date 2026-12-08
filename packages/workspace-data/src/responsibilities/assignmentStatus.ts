// SPDX-License-Identifier: AGPL-3.0-only
import type { ResponsibilityAssignee, ResponsibilityStatus } from "../types";

export function aggregateResponsibilityStatus(
  assignees: ResponsibilityAssignee[],
  fallback: ResponsibilityStatus = "pending",
): ResponsibilityStatus {
  const memberStatuses = assignees.flatMap((assignee) =>
    assignee.type === "member" ? [assignee.responseStatus ?? "pending"] : [],
  );
  if (memberStatuses.length === 0) return fallback;
  if (memberStatuses.includes("declined")) return "declined";
  return memberStatuses.every((status) => status === "accepted") ? "accepted" : "pending";
}
