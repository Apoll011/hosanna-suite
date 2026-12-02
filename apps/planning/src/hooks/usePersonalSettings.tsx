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

export { usePersonalSettings };
