// SPDX-License-Identifier: AGPL-3.0-only
import type { PersonalAgendaEvent } from "@/lib/services/agenda-api";
import type { ResponsibilityDefinitionSummary } from "@/lib/services/responsibility-api";
import type { AssignmentRequest } from "@/lib/services/assignment-requests-api";
import { readJson, writeJson } from "@/lib/utils/local-storage";

export type CachedPersonalCalendar = {
  events: PersonalAgendaEvent[];
  definitions: ResponsibilityDefinitionSummary[];
};

function calendarKey(userId: string, organizationId: string): string {
  return `hosanna.auth.cached_calendar.${userId}.${organizationId}`;
}

export function readCachedPersonalCalendar(
  userId: string,
  organizationId: string,
): CachedPersonalCalendar | null {
  const parsed = readJson<CachedPersonalCalendar>(calendarKey(userId, organizationId));
  if (!parsed || !Array.isArray(parsed.events)) return null;
  return parsed;
}

export function writeCachedPersonalCalendar(
  userId: string,
  organizationId: string,
  value: CachedPersonalCalendar,
): void {
  writeJson(calendarKey(userId, organizationId), value);
}

export type CachedAssignmentRequests = {
  requests: AssignmentRequest[];
};

function assignmentRequestsKey(userId: string, organizationId: string): string {
  return `hosanna.auth.cached_assignment_requests.${userId}.${organizationId}`;
}

export function readCachedAssignmentRequests(
  userId: string,
  organizationId: string,
): CachedAssignmentRequests | null {
  const parsed = readJson<CachedAssignmentRequests>(
    assignmentRequestsKey(userId, organizationId),
  );
  if (!parsed || !Array.isArray(parsed.requests)) return null;
  return parsed;
}

export function writeCachedAssignmentRequests(
  userId: string,
  organizationId: string,
  value: CachedAssignmentRequests,
): void {
  writeJson(assignmentRequestsKey(userId, organizationId), value);
}
