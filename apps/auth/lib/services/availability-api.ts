// SPDX-License-Identifier: AGPL-3.0-only
import { apiFetch } from "./api";

export type AvailabilityRecurrence = "none" | "weekly" | "monthlyNthWeekday";

export type AvailabilityRecurrenceConfig = {
  weekdays?: number[];
  nth?: number;
  weekday?: number;
  until?: string;
};

export type AvailabilityBlockout = {
  id: string;
  memberId: string;
  recurrence: AvailabilityRecurrence;
  recurrenceConfig: AvailabilityRecurrenceConfig;
  startDate: string;
  endDate: string;
  reason?: string | null;
  createdById?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type AvailabilitySettings = {
  memberId: string;
  conflictBehavior: "warn" | "block";
  conflictNotifications: boolean;
  updatedAt?: string | null;
};

export type AvailabilityBlockoutInput = {
  memberId?: string;
  startDate: string;
  endDate: string;
  recurrence?: AvailabilityRecurrence;
  recurrenceConfig?: AvailabilityRecurrenceConfig;
  reason?: string | null;
};

export type AvailabilityBlockoutUpdate = Partial<AvailabilityBlockoutInput> & {
  updatedAt: string;
};

export type AvailabilitySettingsInput = {
  memberId?: string;
  conflictBehavior?: AvailabilitySettings["conflictBehavior"];
  conflictNotifications?: boolean;
};

export const availabilityApi = {
  list: async (
    params: { memberId?: string; from?: string; to?: string } = {},
    organizationId?: string | null,
  ): Promise<AvailabilityBlockout[]> => {
    const query = new URLSearchParams();
    if (params.memberId) query.set("memberId", params.memberId);
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    const search = query.toString();
    const data = await apiFetch<{ blockouts: AvailabilityBlockout[] }>(
      search ? `/availability?${search}` : "/availability",
      { organizationId },
    );
    return data.blockouts ?? [];
  },

  create: async (
    input: AvailabilityBlockoutInput,
    organizationId?: string | null,
  ): Promise<AvailabilityBlockout> =>
    apiFetch<AvailabilityBlockout>("/availability", {
      method: "POST",
      body: JSON.stringify(input),
      organizationId,
    }),

  update: async (
    id: string,
    input: AvailabilityBlockoutUpdate,
    organizationId?: string | null,
  ): Promise<AvailabilityBlockout> =>
    apiFetch<AvailabilityBlockout>(`/availability/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      organizationId,
    }),

  remove: async (id: string, organizationId?: string | null): Promise<void> => {
    await apiFetch<{ id: string; deleted: boolean }>(`/availability/${id}`, {
      method: "DELETE",
      organizationId,
    });
  },

  getSettings: async (organizationId?: string | null): Promise<AvailabilitySettings> =>
    apiFetch<AvailabilitySettings>("/availability/settings", { organizationId }),

  updateSettings: async (
    input: AvailabilitySettingsInput,
    organizationId?: string | null,
  ): Promise<AvailabilitySettings> =>
    apiFetch<AvailabilitySettings>("/availability/settings", {
      method: "PUT",
      body: JSON.stringify(input),
      organizationId,
    }),
};

export type AgendaEventSummary = {
  id: string;
  date: string;
  title: string;
  time: string;
  type?: string | null;
  location?: string | null;
  notes?: string | null;
  durationMinutes?: number | null;
  linkedServiceId?: string | null;
  deleted?: boolean;
  responsibilities?: Array<{
    id?: string;
    definitionId?: string | null;
    assignees?: Array<{ type: "member"; memberId: string } | { type: "external"; name: string }>;
  }>;
};

export const availabilityAgendaApi = {
  listEvents: async (
    params: { from?: string; to?: string } = {},
    organizationId?: string | null,
  ): Promise<AgendaEventSummary[]> => {
    const query = new URLSearchParams();
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    const search = query.toString();
    return apiFetch<AgendaEventSummary[]>(search ? `/agenda-events?${search}` : "/agenda-events", {
      organizationId,
    });
  },
};
