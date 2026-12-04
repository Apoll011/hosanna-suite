// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useEffect, useState } from "react";
import {
  responsibilitiesApi,
  type ResponsibilityDefinitionInput,
  type ResponsibilityDefinitionUpdate,
} from "../../api";
import type { ResponsibilityDefinition } from "../../types";

const bySortOrder = (a: ResponsibilityDefinition, b: ResponsibilityDefinition) =>
  a.sortOrder === b.sortOrder ? a.label.localeCompare(b.label) : a.sortOrder - b.sortOrder;

export function useResponsibilities(options: { includeArchived?: boolean } = {}) {
  const includeArchived = options.includeArchived ?? false;
  const [responsibilities, setResponsibilities] = useState<ResponsibilityDefinition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const next = await responsibilitiesApi.list(includeArchived);
      setResponsibilities([...next].sort(bySortOrder));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      setIsSaving(true);
      setError(null);
      try {
        return await action();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [],
  );

  const create = useCallback(
    async (input: ResponsibilityDefinitionInput) => {
      const created = await run(() => responsibilitiesApi.create(input));
      setResponsibilities((current) => [...current, created].sort(bySortOrder));
      return created;
    },
    [run],
  );

  const update = useCallback(
    async (id: string, patch: Omit<ResponsibilityDefinitionUpdate, "updatedAt">) => {
      const current = responsibilities.find((entry) => entry.id === id);
      if (!current?.updatedAt) throw new Error("Responsibility is missing updatedAt");
      const updated = await run(() =>
        responsibilitiesApi.update(id, { ...patch, updatedAt: current.updatedAt as string }),
      );
      setResponsibilities((entries) =>
        entries
          .map((entry) => (entry.id === id ? updated : entry))
          .filter((entry) => includeArchived || !entry.archivedAt)
          .sort(bySortOrder),
      );
      return updated;
    },
    [includeArchived, responsibilities, run],
  );

  const archive = useCallback(
    async (id: string) => {
      const archived = await run(() => responsibilitiesApi.archive(id));
      setResponsibilities((entries) =>
        includeArchived
          ? entries.map((entry) => (entry.id === id ? archived : entry))
          : entries.filter((entry) => entry.id !== id),
      );
      return archived;
    },
    [includeArchived, run],
  );

  const restore = useCallback(
    async (id: string) => {
      const current = responsibilities.find((entry) => entry.id === id);
      if (!current?.updatedAt) throw new Error("Responsibility is missing updatedAt");
      const restored = await run(() =>
        responsibilitiesApi.restore(id, current.updatedAt as string),
      );
      setResponsibilities((entries) =>
        entries.map((entry) => (entry.id === id ? restored : entry)).sort(bySortOrder),
      );
      return restored;
    },
    [responsibilities, run],
  );

  const reorder = useCallback(
    async (orderedIds: string[]) => {
      const next = await run(() => responsibilitiesApi.reorder(orderedIds));
      setResponsibilities([...next].sort(bySortOrder));
      return next;
    },
    [run],
  );

  return {
    responsibilities,
    isLoading,
    isSaving,
    error,
    reload: load,
    create,
    update,
    archive,
    restore,
    reorder,
  };
}
