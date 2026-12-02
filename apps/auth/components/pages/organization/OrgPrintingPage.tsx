// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { authClient } from "@/lib/auth/client";
import { useI18n } from "@/lib/ui/i18n";
import { Button, PageHeader, Spinner, Surface, useCan } from "@hosanna/ui";
import {
  getTemplateFamilyInfo,
  mergeOrgPrintSettingsMetadata,
  PrintOptionsPanel,
  PrintProvider,
  PRINT_BRAND_ACCENT,
  resolveOrgPrintSettings,
  TemplatePicker,
  toOrgPrintSettings,
  usePrint,
  type OrgPrintSettings,
  type PrintBrand,
  type PrintContextValue,
  type PrintOptions,
  type PrintRuntime,
  type PrintTemplateFamily,
} from "@hosanna/print";
import { Lock, RotateCcw, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

const PRINT_CONTEXT = { hasSongs: true, hasSongContainers: false, canPageBreak: true };

const SAMPLE_SONG = {
  id: "sample-song-preview",
  title: "Quão Grande és Tu",
  artist: "Carl Boberg",
  content:
    "{title: Quão Grande és Tu}\n{artist: Carl Boberg}\n{key: G}\n{tempo: 72}\n{time: 4/4}\n\n{c: Verso 1}\n[G]Senhor meu Deus, quando eu maravilhado\n[G]Fico a pensar nas obras de Tuas mãos\n\n{c: Coro}\n[D]Então minha alma canta a Ti, Senhor\n[G]Quão grande és Tu! Quão grande és Tu!",
  path: "Hinos/Quão Grande és Tu.pro",
  tags: ["Hinos", "Louvor"],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
} satisfies Parameters<PrintContextValue["printSong"]>[0];

function OrgPrintingForm({
  brand,
  options,
  savedOptions,
  isSaving,
  onChange,
  onReset,
  onSave,
}: {
  brand: PrintBrand;
  options: OrgPrintSettings;
  savedOptions: OrgPrintSettings;
  isSaving: boolean;
  onChange: (options: OrgPrintSettings) => void;
  onReset: () => void;
  onSave: () => void;
}) {
  const { t } = useI18n();
  const { printSong } = usePrint();
  const fullOptions: PrintOptions = { ...options, includeSongs: true };
  const isDirty = JSON.stringify(options) !== JSON.stringify(savedOptions);

  const handlePrintChange = (patch: Partial<PrintOptions>) => {
    onChange(
      toOrgPrintSettings({
        ...fullOptions,
        ...patch,
        includeSongs: true,
      }),
    );
  };

  const selectTemplate = (family: PrintTemplateFamily) => {
    handlePrintChange({
      ...getTemplateFamilyInfo(family).presets,
      templateFamily: family,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("accountOrg.printing.title")}
        description={t("accountOrg.printing.description")}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.9fr)]">
        <Surface>
          <div className="mb-6">
            <h2 className="text-title text-m3-text">{t("print.options.groups.template")}</h2>
            <p className="mt-1 text-muted">
              {t(`print.templates.${options.templateFamily}.description`)}
            </p>
          </div>
          <TemplatePicker
            value={options.templateFamily}
            onSelect={selectTemplate}
            brand={brand}
            showChords={options.showChords}
            disabled={isSaving}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          />
        </Surface>

        <Surface>
          <div className="mb-6">
            <h2 className="text-title text-m3-text">{t("accountOrg.printing.optionsTitle")}</h2>
            <p className="mt-1 text-muted">{t("accountOrg.printing.optionsDescription")}</p>
          </div>
          <PrintOptionsPanel
            options={fullOptions}
            onChange={handlePrintChange}
            brand={brand}
            context={PRINT_CONTEXT}
            disabled={isSaving}
            layout="sidebar"
            hideTemplate
          />
        </Surface>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={onReset} disabled={!isDirty || isSaving}>
          <RotateCcw className="h-4 w-4" />
          {t("accountOrg.printing.discard")}
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => printSong(SAMPLE_SONG, fullOptions)}
          >
            {t("print.settingsCard.testModel")}
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!isDirty || isSaving}
            isLoading={isSaving}
            icon={<Save className="h-4 w-4" />}
            onClick={onSave}
          >
            {isSaving ? t("accountOrg.printing.saving") : t("accountOrg.printing.save")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function OrgPrintingPage() {
  const { t, tc, language, locale } = useI18n();
  const { organization, metadata, isLoading, isRefreshing, refresh } = useActiveOrganization();
  const { granted: canEdit, loading: canLoading } = useCan("organization.update");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [settings, setSettings] = useState<OrgPrintSettings>(() =>
    resolveOrgPrintSettings((metadata.settings as Record<string, unknown> | undefined)?.print),
  );
  const [savedSettings, setSavedSettings] = useState(settings);
  const [isSaving, setIsSaving] = useState(false);

  const showToast = useCallback((msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    if (!organization) return;
    const next = resolveOrgPrintSettings(
      (metadata.settings as Record<string, unknown> | undefined)?.print,
    );
    setSettings(next);
    setSavedSettings(next);
  }, [metadata, organization]);

  const saveSettings = useCallback(
    async (options: PrintOptions) => {
      if (!canEdit || !organization) {
        throw new Error(t("accountOrg.printing.noAccessDescription"));
      }
      setIsSaving(true);
      try {
        const { error } = await authClient.organization.update({
          data: { metadata: mergeOrgPrintSettingsMetadata(metadata, options) },
        });
        if (error) throw new Error(error.message ?? t("settings.general.commError"));
        await refresh();
        const next = toOrgPrintSettings(options);
        setSettings(next);
        setSavedSettings(next);
      } finally {
        setIsSaving(false);
      }
    },
    [canEdit, metadata, organization, refresh, t],
  );

  const runtime = useMemo<PrintRuntime>(
    () => ({
      t: (key, vars) => t(key as Parameters<typeof t>[0], vars),
      tc: (key, count, vars) => tc(key as Parameters<typeof tc>[0], count, vars),
      language,
      locale,
      organization: organization
        ? {
            name: organization.name,
            slug: organization.slug,
            logo: organization.logo,
            metadata,
          }
        : null,
      agendaEvents: [],
      responsibilityCategories: [],
      usualStartTime: "10:00",
      printDefaults: {
        defaults: savedSettings,
        canSave: canEdit && !isSaving && !isRefreshing,
        save: saveSettings,
      },
      loadSongPitchOverlay: () => null,
      showToast: (message, type) => showToast(message, type === "error" ? "error" : "success"),
      track: () => {},
    }),
    [
      canEdit,
      isRefreshing,
      isSaving,
      language,
      locale,
      metadata,
      organization,
      saveSettings,
      savedSettings,
      showToast,
      t,
      tc,
    ],
  );

  if (isLoading || canLoading) {
    return (
      <AccountCenter>
        <div className="flex justify-center py-16">
          <Spinner size="md" label={t("common.loading")} />
        </div>
      </AccountCenter>
    );
  }

  if (!organization) {
    return (
      <AccountCenter>
        <Surface>
          <p className="text-sm text-m3-secondary">{t("org.noOrganization")}</p>
        </Surface>
      </AccountCenter>
    );
  }

  if (!canEdit) {
    return (
      <AccountCenter>
        <PageHeader
          title={t("accountOrg.printing.title")}
          description={t("accountOrg.printing.description")}
        />
        <Surface className="mt-6 text-center py-10">
          <Lock className="mx-auto mb-3 h-5 w-5 text-m3-secondary" />
          <h2 className="text-sm font-semibold text-m3-text">
            {t("accountOrg.printing.noAccessTitle")}
          </h2>
          <p className="mt-1 text-sm text-m3-secondary">
            {t("accountOrg.printing.noAccessDescription")}
          </p>
        </Surface>
      </AccountCenter>
    );
  }

  const brand: PrintBrand = {
    churchName: organization.name,
    churchShortName: typeof metadata.shortName === "string" ? metadata.shortName : undefined,
    churchLogo: organization.logo ?? null,
    accentColor: PRINT_BRAND_ACCENT,
    locale,
  };

  const handleSave = async () => {
    try {
      await saveSettings({ ...settings, includeSongs: true });
      showToast(t("settings.toast.orgSaved"), "success");
    } catch (error) {
      showToast(
        t("settings.toast.orgSaveError", {
          error: (error as { message?: string })?.message || t("settings.general.commError"),
        }),
        "error",
      );
    }
  };

  return (
    <PrintProvider runtime={runtime}>
      <AccountCenter toast={toast}>
        <OrgPrintingForm
          brand={brand}
          options={settings}
          savedOptions={savedSettings}
          isSaving={isSaving || isRefreshing}
          onChange={setSettings}
          onReset={() => setSettings(savedSettings)}
          onSave={() => void handleSave()}
        />
      </AccountCenter>
    </PrintProvider>
  );
}
