import {
  DEFAULT_PERSONAL_SETTINGS,
  clearPersonalSettingsCache,
  configurePersonalSettings,
  getPersistedSettingsJson,
  getPersonalSettings,
  reloadPersonalSettingsFromCache,
  resetPersonalSettings,
  subscribePersonalSettings,
  syncSettingsFromMetadata,
  updatePersonalSetting,
  type PersonalSettings,
  type PersonalTheme,
} from "@hosanna/auth";
import { useCallback, useSyncExternalStore } from "react";
import { CACHED_USER_KEY } from "../lib/authSessionCache";
import { authClient } from "../lib/authClient";

export type { PersonalSettings, PersonalTheme };
export {
  clearPersonalSettingsCache,
  getPersistedSettingsJson,
  reloadPersonalSettingsFromCache,
  syncSettingsFromMetadata,
};

let configured = false;

function ensureConfigured() {
  if (configured || typeof window === "undefined") return;
  configured = true;
  configurePersonalSettings({
    cachedUserKey: CACHED_USER_KEY,
    updateUserMetadata: async (metadataJson) => {
      await authClient.updateUser({ metadata: metadataJson });
    },
  });
}

ensureConfigured();

export function usePersonalSettings() {
  ensureConfigured();
  const settings = useSyncExternalStore(
    subscribePersonalSettings,
    getPersonalSettings,
    () => DEFAULT_PERSONAL_SETTINGS,
  );

  const updateSetting = useCallback(
    <K extends keyof PersonalSettings>(key: K, value: PersonalSettings[K]) => {
      updatePersonalSetting(key, value);
    },
    [],
  );

  const resetSettings = useCallback(() => resetPersonalSettings(), []);

  return { settings, updateSetting, resetSettings };
}
