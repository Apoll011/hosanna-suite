import {
  DEMO_CHECKPOINT_LS_PREFIX,
  DEMO_DATABASE_NAMES,
  DEMO_EPOCH_LS_KEY,
  deleteIndexedDbByName,
} from "@hosanna/workspace-data/db/dbNames";
import {
  closeDatabase,
  getDatabase,
  resetDatabase,
} from "@hosanna/workspace-data/db/database";
import { resetReplication } from "@hosanna/workspace-data/db/replicationConfig";
import {
  captureOnboardingQueryParams,
  disableInteractiveOnboardingSession,
} from "./interactiveSession";
import { disableDemoMode, enableDemoMode } from "./flags";
import {
  clearDemoCollections,
  seedDemoDatabase,
  type DemoSeedResult,
  type DemoSeedTarget,
} from "./seedDemoDatabase";
import {
  DEMO_APP_CONFIGS,
  getDemoAppConfig,
  resolveDemoResources,
  type DemoAppId,
  type DemoResource,
} from "./resources";

export * from "./demoAuth";
export { generateDemoData, getDemoDataCounts, type DemoData } from "./demoData";
export * from "./flags";
export * from "./interactiveSession";
export * from "./people";
export * from "./resources";
export {
  clearDemoCollections,
  DemoSeedError,
  seedDemoDatabase,
  type DemoSeedCollection,
  type DemoSeedCounts,
  type DemoSeedResult,
  type DemoSeedTarget,
} from "./seedDemoDatabase";

function asSeedTarget(db: Awaited<ReturnType<typeof getDatabase>>): DemoSeedTarget {
  return db as unknown as DemoSeedTarget;
}

async function removeDemoStorage(): Promise<void> {
  await Promise.all(DEMO_DATABASE_NAMES.map((name) => deleteIndexedDbByName(name)));
  try {
    const keysToRemove: string[] = [];
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (key === DEMO_EPOCH_LS_KEY || key?.startsWith(`${DEMO_CHECKPOINT_LS_PREFIX}_`)) {
        if (key) keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Storage can be unavailable in private browsing modes.
  }
}

/** Remove every trace of the demo workspace and leave demo mode. */
export async function clearDemoData(): Promise<void> {
  disableDemoMode();
  disableInteractiveOnboardingSession();
  resetReplication();
  await closeDatabase();
  await removeDemoStorage();
}

export interface StartDemoSessionOptions {
  /** Registered app profile that decides which resources to seed. */
  app?: DemoAppId;
  /** Extra resources to seed on top of the app profile. */
  resources?: readonly DemoResource[];
}

/**
 * Start (or restart) an isolated demo workspace.
 *
 * Demo mode is enabled before the database is opened, and the database
 * singleton is reset immediately before that open, so an in-flight live
 * database open can never capture the seed.
 */
export async function startDemoSession(
  locale: string,
  search?: string,
  options: StartDemoSessionOptions = {},
): Promise<DemoSeedResult> {
  const app = options.app ?? "studio";
  const resources = options.resources
    ? Array.from(new Set(options.resources))
    : resolveDemoResources(app);

  await clearDemoData();
  enableDemoMode();
  captureOnboardingQueryParams(search);
  resetReplication();
  resetDatabase();

  const target = asSeedTarget(await getDatabase());
  await clearDemoCollections(target);
  return seedDemoDatabase(target, locale, resources);
}

/** Reset and reseed an already-active demo session without leaving demo mode. */
export async function resetDemoSession(
  locale: string,
  options: StartDemoSessionOptions = {},
): Promise<DemoSeedResult> {
  const app = options.app ?? "studio";
  const resources = options.resources
    ? Array.from(new Set(options.resources))
    : resolveDemoResources(app);

  enableDemoMode();
  resetReplication();
  resetDatabase();
  const target = asSeedTarget(await getDatabase());
  await clearDemoCollections(target);
  return seedDemoDatabase(target, locale, resources);
}

/** Landing path for a registered demo app (slug is supplied by the caller). */
export function getDemoLandingPath(app: DemoAppId): string {
  return getDemoAppConfig(app).landingPath;
}

export { DEMO_APP_CONFIGS };
