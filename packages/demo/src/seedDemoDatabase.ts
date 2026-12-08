// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Demo database seeding.
 *
 * Writes the generated fixture into the app's isolated demo IndexedDB.
 * Upserts use stable ids, so re-running the seeder never duplicates records.
 * Every write is verified; a partially seeded demo fails loudly instead of
 * presenting an empty-but-successful workspace.
 */

import { generateDemoData, type DemoData } from "./demoData";
import { isDemoSeeded, markDemoSeeded } from "./flags";
import { DEMO_RESOURCES, type DemoResource } from "./resources";

export interface DemoSeedCollection {
  upsert(doc: { id: string } & Record<string, unknown>): Promise<unknown>;
  getAllRaw(): Array<{ id: string }>;
  remove?(): Promise<void>;
}

export type DemoSeedTarget = Record<DemoResource, DemoSeedCollection>;

export interface DemoSeedCounts {
  folders: number;
  songs: number;
  collections: number;
  services: number;
  agendaEvents: number;
  responsibilityDefinitions: number;
  availabilityBlockouts: number;
}

export interface DemoSeedResult {
  locale: string;
  resources: DemoResource[];
  counts: DemoSeedCounts;
  seededIds: Record<DemoResource, string[]>;
  seededAt: string;
}

export class DemoSeedError extends Error {
  readonly issues: string[];
  readonly counts: Partial<DemoSeedCounts>;

  constructor(message: string, issues: string[], counts: Partial<DemoSeedCounts> = {}) {
    super(message);
    this.name = "DemoSeedError";
    this.issues = issues;
    this.counts = counts;
  }
}

function documentsFor(data: DemoData, resource: DemoResource): Array<{ id: string }> {
  return data[resource];
}

function collectionFor(target: DemoSeedTarget, resource: DemoResource): DemoSeedCollection {
  return target[resource];
}

function countsFor(data: DemoData): DemoSeedCounts {
  return {
    folders: data.folders.length,
    songs: data.songs.length,
    collections: data.collections.length,
    services: data.services.length,
    agendaEvents: data.agendaEvents.length,
    responsibilityDefinitions: data.responsibilityDefinitions.length,
    availabilityBlockouts: data.availabilityBlockouts.length,
  };
}

/**
 * Insert or replace every document for the requested resources.
 *
 * Callers that need a pristine workspace should clear the demo collections
 * first (see `clearDemoCollections`). Even without clearing, this function is
 * idempotent because every fixture has a deterministic id.
 */
export async function seedDemoDatabase(
  target: DemoSeedTarget,
  locale: string,
  resources: readonly DemoResource[] = DEMO_RESOURCES,
  options: { data?: DemoData } = {},
): Promise<DemoSeedResult> {
  const selected = Array.from(new Set(resources));
  const data = options.data ?? generateDemoData(locale);
  const counts = countsFor(data);
  const issues: string[] = [];
  const seededIds = {} as Record<DemoResource, string[]>;

  for (const resource of selected) {
    const documents = documentsFor(data, resource);
    seededIds[resource] = documents.map((doc) => doc.id);
    const collection = collectionFor(target, resource);

    const results = await Promise.allSettled(
      documents.map((doc) => collection.upsert(doc as { id: string } & Record<string, unknown>)),
    );

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        const reason =
          result.reason instanceof Error ? result.reason.message : String(result.reason);
        issues.push(`${resource}[${documents[index]?.id ?? index}]: ${reason}`);
      }
    });

    const present = new Set(collection.getAllRaw().map((doc) => doc.id));
    for (const id of seededIds[resource]) {
      if (!present.has(id)) issues.push(`${resource}[${id}]: missing after seed`);
    }
  }

  if (issues.length > 0) {
    throw new DemoSeedError(
      `Demo seed incomplete: ${issues.length} issue(s) across ${selected.join(", ")}.`,
      issues,
      counts,
    );
  }

  markDemoSeeded();

  return {
    locale,
    resources: selected,
    counts,
    seededIds,
    seededAt: new Date().toISOString(),
  };
}

/** Remove every document from the selected demo collections. */
export async function clearDemoCollections(
  target: DemoSeedTarget,
  resources: readonly DemoResource[] = DEMO_RESOURCES,
): Promise<void> {
  await Promise.all(
    Array.from(new Set(resources)).map(async (resource) => {
      const collection = collectionFor(target, resource);
      if (collection.remove) {
        await collection.remove();
        return;
      }
      const ids = collection.getAllRaw().map((doc) => doc.id);
      await Promise.all(
        ids.map((id) =>
          collection
            .upsert({ id, _deleted: true } as { id: string } & Record<string, unknown>)
            .catch(() => undefined),
        ),
      );
    }),
  );
}

export { isDemoSeeded, markDemoSeeded };
