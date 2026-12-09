// SPDX-License-Identifier: AGPL-3.0-only
import { apiFetch } from "./api";

export type CalendarSubscription = {
  id: string;
  url: string;
  createdAt: string;
  updatedAt: string;
};

export const calendarSubscriptionApi = {
  get: async (organizationId?: string | null): Promise<CalendarSubscription | null> => {
    const data = await apiFetch<{ subscription: CalendarSubscription | null }>(
      "/calendar/subscription",
      { organizationId },
    );
    return data.subscription;
  },
  create: async (organizationId?: string | null): Promise<CalendarSubscription> => {
    const data = await apiFetch<{ subscription: CalendarSubscription }>("/calendar/subscription", {
      method: "POST",
      organizationId,
    });
    return data.subscription;
  },
  rotate: async (organizationId?: string | null): Promise<CalendarSubscription> => {
    const data = await apiFetch<{ subscription: CalendarSubscription }>(
      "/calendar/subscription/rotate",
      { method: "POST", organizationId },
    );
    return data.subscription;
  },
  revoke: async (organizationId?: string | null): Promise<{ revoked: boolean }> =>
    apiFetch<{ revoked: boolean }>("/calendar/subscription", {
      method: "DELETE",
      organizationId,
    }),
};
