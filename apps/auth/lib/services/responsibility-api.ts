// SPDX-License-Identifier: AGPL-3.0-only
import { apiFetch } from "./api";

export type ResponsibilityDefinitionSummary = {
  id: string;
  label: string;
  color?: string | null;
  icon?: string | null;
  teamIds?: string[];
  memberIds?: string[];
  archivedAt?: string | null;
};

export const responsibilityApi = {
  list: async (organizationId?: string | null): Promise<ResponsibilityDefinitionSummary[]> => {
    const data = await apiFetch<{ responsibilities: ResponsibilityDefinitionSummary[] }>(
      "/responsibilities?includeArchived=true",
      { organizationId },
    );
    return data.responsibilities ?? [];
  },
};
