// SPDX-License-Identifier: AGPL-3.0-only
import { apiFetch } from "./api";

export type AssignmentRequestStatus = "pending" | "accepted" | "declined";

export type AssignmentRequest = {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  serviceId: string | null;
  serviceName: string | null;
  responsibilityId: string;
  responsibilityName: string;
  responseStatus: AssignmentRequestStatus;
  responseAt: string | null;
  createdAt: string;
  assignedByUserId: string | null;
  assignedByName: string | null;
};

export const assignmentRequestsApi = {
  list: (organizationId: string | null): Promise<AssignmentRequest[]> =>
    apiFetch<AssignmentRequest[]>("/assignment-requests", { organizationId }),

  respond: (
    organizationId: string | null,
    eventId: string,
    responsibilityId: string,
    responseStatus: "accepted" | "declined",
  ): Promise<{
    eventId: string;
    responsibilityId: string;
    responseStatus: AssignmentRequestStatus;
  }> =>
    apiFetch(
      `/assignment-requests/${encodeURIComponent(eventId)}/${encodeURIComponent(responsibilityId)}/respond`,
      {
        method: "POST",
        body: JSON.stringify({ responseStatus }),
        organizationId,
      },
    ),
};
