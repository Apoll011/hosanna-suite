// SPDX-License-Identifier: AGPL-3.0-only
import {
  DEFAULT_PERSONAL_SETTINGS,
  getPersonalSettings,
  resetPersonalSettings,
  subscribePersonalSettings,
  updatePersonalSetting,
  type PersonalSettings,
} from "@hosanna/auth";
import { useCallback, useSyncExternalStore } from "react";

export function usePersonalSettings() {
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
