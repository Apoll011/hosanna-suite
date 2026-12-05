// SPDX-License-Identifier: AGPL-3.0-only
import type {
  AvailabilityBlockout,
  AvailabilityRecurrence,
  AvailabilityRecurrenceConfig,
  AvailabilitySettings,
} from "../types";
import { unwrapApiResult } from "./client";
import { getApiClient } from "./http";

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
    params: {
      memberId?: string;
      from?: string;
      to?: string;
    } = {},
  ): Promise<AvailabilityBlockout[]> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.GET("/availability", {
        params: { query: params },
      }),
    );
    return (data?.blockouts ?? []) as unknown as AvailabilityBlockout[];
  },

  create: async (input: AvailabilityBlockoutInput): Promise<AvailabilityBlockout> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.POST("/availability", {
        body: input as never,
      }),
    );
    return data as unknown as AvailabilityBlockout;
  },

  update: async (id: string, input: AvailabilityBlockoutUpdate): Promise<AvailabilityBlockout> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.PUT("/availability/{id}", {
        params: { path: { id } },
        body: input as never,
      }),
    );
    return data as unknown as AvailabilityBlockout;
  },

  remove: async (id: string): Promise<void> => {
    await unwrapApiResult(
      await getApiClient().openapi.DELETE("/availability/{id}", {
        params: { path: { id } },
      }),
    );
  },

  getSettings: async (memberId?: string): Promise<AvailabilitySettings> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.GET("/availability/settings", {
        params: { query: memberId ? { memberId } : {} },
      }),
    );
    return data as unknown as AvailabilitySettings;
  },

  updateSettings: async (input: AvailabilitySettingsInput): Promise<AvailabilitySettings> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.PUT("/availability/settings", {
        body: input as never,
      }),
    );
    return data as unknown as AvailabilitySettings;
  },
};
