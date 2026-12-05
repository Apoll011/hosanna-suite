import {
  clearPersonalSettingsCache,
  configurePersonalSettings,
  getPersistedSettingsJson,
  reloadPersonalSettingsFromCache,
  syncSettingsFromMetadata,
  type PersonalSettings,
  type PersonalTheme,
} from "@hosanna/auth";
import { usePersonalSettings } from "@hosanna/ui";
import { CACHED_USER_KEY } from "@hosanna/auth/client";
import { authClient } from "../lib/authClient";
import { ensurePlanningSettingsRegistered } from "../lib/planningSettings";

export type { PersonalSettings, PersonalTheme };
export {
  clearPersonalSettingsCache,
  getPersistedSettingsJson,
  reloadPersonalSettingsFromCache,
  syncSettingsFromMetadata,
};

export {
  DEFAULT_PLANNING_SETTINGS,
  usePlanningSettings,
  type CalendarView,
  type PlanningSettings,
} from "../lib/planningSettings";

let configured = false;

function ensureConfigured() {
  if (configured || typeof window === "undefined") return;
  configured = true;
  ensurePlanningSettingsRegistered();
  configurePersonalSettings({
    cachedUserKey: CACHED_USER_KEY,
    updateUserMetadata: async (metadataJson) => {
      await authClient.updateUser({ metadata: metadataJson });
    },
  });
}

ensureConfigured();

export { usePersonalSettings };
