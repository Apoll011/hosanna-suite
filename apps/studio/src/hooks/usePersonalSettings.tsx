/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Thin React binding over `@hosanna/auth` personal-settings store (core:
 * theme + language). Studio-scoped prefs live in `../lib/studioSettings`.
 */

import {
  DEFAULT_PERSONAL_SETTINGS,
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
import { ensureStudioSettingsRegistered } from "../lib/studioSettings";

export type { PersonalSettings, PersonalTheme };

export {
  DEFAULT_PERSONAL_SETTINGS as DEFAULT_SETTINGS,
  clearPersonalSettingsCache,
  getPersistedSettingsJson,
  reloadPersonalSettingsFromCache,
  syncSettingsFromMetadata,
};

// Re-export Studio scope helpers so existing tour imports keep working.
export {
  DEFAULT_STUDIO_SETTINGS,
  NEW_USER_TOUR_SETTINGS,
  shouldAutoStartProductTour,
  shouldOfferMissedProductTour,
  useStudioSettings,
  type ExplorerDensity,
  type ExplorerOpenBehavior,
  type SongScoreLayout,
  type StudioSettings,
  type ViewMode,
} from "../lib/studioSettings";

let configured = false;
function ensureConfigured() {
  if (configured || typeof window === "undefined") return;
  configured = true;
  ensureStudioSettingsRegistered();
  configurePersonalSettings({
    cachedUserKey: CACHED_USER_KEY,
    updateUserMetadata: async (metadataJson) => {
      await (
        authClient.updateUser as unknown as (params: { metadata: string }) => Promise<unknown>
      )({
        metadata: metadataJson,
      });
    },
  });
}

ensureConfigured();

export { usePersonalSettings };
