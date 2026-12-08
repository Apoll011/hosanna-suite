// SPDX-License-Identifier: AGPL-3.0-only
import type { ResponsibilityDefinition } from "../types";
import { unwrapApiResult } from "./client";
import { getApiClient } from "./http";

export type ResponsibilityDefinitionInput = {
  label: string;
  icon?: string;
  color?: string;
  description?: string | null;
  instructions?: string | null;
  teamIds?: string[];
  memberIds?: string[];
  strategy?: string;
  strategyConfig?: Record<string, unknown>;
  assignmentRules?: ResponsibilityDefinition["assignmentRules"];
  incompatibleDefinitionIds?: string[];
};

export type ResponsibilityDefinitionUpdate = Partial<ResponsibilityDefinitionInput> & {
  updatedAt: string;
  archived?: boolean;
};

function asDefinition(data: unknown): ResponsibilityDefinition {
  return data as ResponsibilityDefinition;
}

export const responsibilitiesApi = {
  list: async (includeArchived = false): Promise<ResponsibilityDefinition[]> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.GET("/responsibilities", {
        params: { query: { includeArchived } },
      }),
    );
    return (data?.responsibilities ?? []) as unknown as ResponsibilityDefinition[];
  },

  create: async (input: ResponsibilityDefinitionInput): Promise<ResponsibilityDefinition> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.POST("/responsibilities", {
        body: input as never,
      }),
    );
    return asDefinition(data);
  },

  update: async (
    id: string,
    input: ResponsibilityDefinitionUpdate,
  ): Promise<ResponsibilityDefinition> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.PUT("/responsibilities/{id}", {
        params: { path: { id } },
        body: input as never,
      }),
    );
    return asDefinition(data);
  },

  reorder: async (ids: string[]): Promise<ResponsibilityDefinition[]> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.PUT("/responsibilities/reorder", {
        body: { ids },
      }),
    );
    return (data?.responsibilities ?? []) as unknown as ResponsibilityDefinition[];
  },

  archive: async (id: string): Promise<ResponsibilityDefinition> => {
    const data = await unwrapApiResult(
      await getApiClient().openapi.DELETE("/responsibilities/{id}", {
        params: { path: { id } },
      }),
    );
    return asDefinition(data);
  },

  restore: async (id: string, updatedAt: string): Promise<ResponsibilityDefinition> => {
    return responsibilitiesApi.update(id, { archived: false, updatedAt } as never);
  },
};
