import { useMemo, type ReactNode } from "react";
import { useCallback } from "react";
import {
  PrintProvider,
  mergeOrgPrintSettingsMetadata,
  resolveOrgPrintSettings,
  type PrintOptions,
  type PrintRuntime,
} from "@hosanna/print";
import { useCan } from "@hosanna/ui";
import { useAgenda, useOrgSettings } from "@hosanna/workspace-data/react";
import { loadSongPitchOverlay } from "@hosanna/print";
import { authClient } from "../lib/authClient";
import { useAuth } from "./AuthContext";
import { useSync } from "./SyncContext";
import { useI18n, type TranslationKey, type TranslationPluralKey } from "../lib/i18n";
import { track, trackCustom } from "../lib/posthog";

export function PrintRuntimeProvider({ children }: { children: ReactNode }) {
  const { organization, refetch } = useAuth();
  const { events, categories } = useAgenda();
  const { settings } = useOrgSettings();
  const { language, locale, t, tc } = useI18n();
  const { showToast } = useSync();
  const { granted: canSave } = useCan("organization.update");
  const metadata = useMemo(
    () => (organization?.metadata as Record<string, unknown>) ?? {},
    [organization?.metadata],
  );
  const settingsMetadata = useMemo(
    () => (metadata.settings as Record<string, unknown> | undefined) ?? {},
    [metadata],
  );
  const defaults = resolveOrgPrintSettings(settingsMetadata.print);
  const save = useCallback(
    async (options: PrintOptions) => {
      if (!organization) return;
      await authClient.organization.update({
        data: {
          metadata: mergeOrgPrintSettingsMetadata(metadata, options),
        },
      });
      await refetch();
      track("print_defaults_saved");
    },
    [metadata, organization, refetch],
  );

  const runtime = useMemo<PrintRuntime>(
    () => ({
      t: (key, vars) => t(key as TranslationKey, vars),
      tc: (key, count, vars) => tc(key as TranslationPluralKey, count, vars),
      language,
      locale,
      organization,
      agendaEvents: events,
      responsibilityCategories: categories,
      usualStartTime: settings.services.usualStartTime,
      printDefaults: {
        defaults,
        canSave,
        save,
      },
      loadSongPitchOverlay,
      showToast: (message, type) => {
        showToast(message, type);
      },
      track: (event, properties) => {
        if (event === "print_initiated") {
          track("print_initiated", {
            kind: typeof properties?.kind === "string" ? properties.kind : "unknown",
            item_count: typeof properties?.item_count === "number" ? properties.item_count : 0,
          });
          return;
        }
        trackCustom(event, properties);
      },
    }),
    [
      t,
      tc,
      language,
      locale,
      organization,
      events,
      categories,
      settings.services.usualStartTime,
      defaults,
      canSave,
      save,
      showToast,
    ],
  );

  return <PrintProvider runtime={runtime}>{children}</PrintProvider>;
}
