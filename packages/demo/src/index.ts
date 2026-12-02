import {
  DEMO_CHECKPOINT_LS_PREFIX,
  DEMO_DATABASE_NAMES,
  DEMO_EPOCH_LS_KEY,
  deleteIndexedDbByName,
} from "@hosanna/workspace-data/db/dbNames";
import { getDatabase, resetDatabase } from "@hosanna/workspace-data/db/database";
import { resetReplication } from "@hosanna/workspace-data/db/replicationConfig";
import {
  captureOnboardingQueryParams,
  disableInteractiveOnboardingSession,
} from "./interactiveSession";
import { disableDemoMode, enableDemoMode } from "./flags";
import { seedDemoDatabase } from "./seedDemoDatabase";

export * from "./demoAuth";
export { generateDemoData, type DemoData } from "./demoData";
export * from "./flags";
export * from "./interactiveSession";
export { seedDemoDatabase } from "./seedDemoDatabase";

export async function clearDemoData(): Promise<void> {
  disableDemoMode();
  disableInteractiveOnboardingSession();
  resetDatabase();
  resetReplication();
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
  } catch {}
}

export async function startDemoSession(locale: string, search?: string): Promise<void> {
  await clearDemoData();
  captureOnboardingQueryParams(search);
  enableDemoMode();
  await seedDemoDatabase(await getDatabase(), locale);
}
