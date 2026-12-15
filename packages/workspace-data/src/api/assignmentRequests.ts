// SPDX-License-Identifier: AGPL-3.0-only
import type { ResponsibilityStatus } from "../types";
import { unwrapApiResult } from "./client";
import { getApiClient } from "./http";

export type AssignmentRequestStatus = ResponsibilityStatus;

export type AssignmentRequest = {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  serviceId: string | null;
  serviceName: string | null;
  responsibilityId: string;
  responsibilityName: string;
  responseStatus: ResponsibilityStatus;
  responseAt: string | null;
  createdAt: string;
  assignedByUserId: string | null;
  assignedByName: string | null;
};

export const assignmentRequestsApi = {
  list: async (): Promise<AssignmentRequest[]> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.GET("/assignment-requests", {}),
    );
    return (data ?? []) as unknown as AssignmentRequest[];
  },

  respond: async (
    eventId: string,
    responsibilityId: string,
    responseStatus: "accepted" | "declined",
  ): Promise<{
    eventId: string;
    responsibilityId: string;
    responseStatus: ResponsibilityStatus;
  }> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.POST(
        "/assignment-requests/{eventId}/{responsibilityId}/respond",
        {
          params: { path: { eventId, responsibilityId } },
          body: { responseStatus },
        },
      ),
    );
    return data as unknown as {
      eventId: string;
      responsibilityId: string;
      responseStatus: ResponsibilityStatus;
    };
  },
};
