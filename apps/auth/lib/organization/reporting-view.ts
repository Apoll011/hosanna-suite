// SPDX-License-Identifier: AGPL-3.0-only
import type { PlannedService, ReportIssue } from "@/lib/services/reporting-api";

const INLINE_SERVICE_ISSUE_CODES = new Set([
  "missing_ccli_number",
  "unconfirmed_service",
  "missing_song",
]);

export function visibleReviewIssues(
  issues: ReportIssue[],
  plannedServices: PlannedService[],
): ReportIssue[] {
  const plannedIds = new Set(plannedServices.map((service) => service.id));
  return issues.filter((issue) => {
    if (!issue.serviceId || !plannedIds.has(issue.serviceId)) return true;
    return !INLINE_SERVICE_ISSUE_CODES.has(issue.code);
  });
}

export function hasInlineServiceNotes(
  issues: ReportIssue[],
  plannedServices: PlannedService[],
): boolean {
  return visibleReviewIssues(issues, plannedServices).length !== issues.length;
}

export function plannedServiceWarnings(service: PlannedService): {
  missingCcli: number;
  unavailable: number;
  isConfirmed: boolean;
} {
  return {
    missingCcli: service.songs.filter((song) => !song.ccliSongNumber).length,
    unavailable: service.songs.filter((song) => !song.songFound).length,
    isConfirmed: service.confirmedCategories.length > 0,
  };
}
