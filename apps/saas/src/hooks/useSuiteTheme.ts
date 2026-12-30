// SPDX-License-Identifier: AGPL-3.0-only
import { applyDocumentTheme, resolveDarkMode, syncThemeFromSharedCookie } from "@hosanna/auth";
import { usePersonalSettings } from "@hosanna/ui";
import { useEffect } from "react";

export function useSuiteTheme(): void {
  const { settings } = usePersonalSettings();

  useEffect(() => {
    const sync = () => {
      syncThemeFromSharedCookie();
    };
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    const apply = () => applyDocumentTheme(resolveDarkMode(settings.theme));
    apply();
    if (settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings.theme]);
}
