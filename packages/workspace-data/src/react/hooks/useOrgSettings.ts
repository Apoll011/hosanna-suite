// SPDX-License-Identifier: AGPL-3.0-only
import { useState } from "react";
import { useWorkspaceDataBindings } from "../context";

export interface OrgServicesSettings {
  sermonDuration: number;
  songDuration: number;
  usualStartTime: string;
  defaultEventType?: string;
  showNotes: boolean;
  showServiceDuration: boolean;
  autoSave: boolean;
}

export interface OrgGeneralSettings {
  locale: string;
  timezone: string;
  weekStartsOn: number;
}

export interface OrgSettings {
  general: OrgGeneralSettings;
  services: OrgServicesSettings;
  agenda: {
    eventTypes?: string[];
  };
}

interface OrgMetadataStructure {
  settings?: {
    general?: Partial<OrgGeneralSettings>;
    services?: {
      defaultDurations?: { sermon?: number; song?: number };
      usualStartTime?: string;
      defaultEventType?: string;
      showNotes?: boolean;
      showServiceDuration?: boolean;
      autoSave?: boolean;
    };
    agenda?: {
      eventTypes?: unknown;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export const DEFAULT_ORG_SETTINGS: OrgSettings = {
  general: {
    locale: "pt-PT",
    timezone: "Europe/Lisbon",
    weekStartsOn: 1,
  },
  services: {
    sermonDuration: 2400,
    songDuration: 300,
    usualStartTime: "10:00",
    showNotes: true,
    showServiceDuration: true,
    autoSave: true,
  },
  agenda: {},
};

export function normalizeUsualStartTime(value: unknown, fallback = "10:00"): string {
  if (typeof value !== "string") return fallback;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?/.exec(value.trim());
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return fallback;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function parseOrgSettings(metadata: OrgMetadataStructure): OrgSettings {
  const s = metadata.settings || {};
  const g = s.general || {};
  const svc = s.services || {};
  const dur = svc.defaultDurations || {};
  const eventTypes = s.agenda?.eventTypes;

  return {
    general: {
      locale: g.locale ?? DEFAULT_ORG_SETTINGS.general.locale,
      timezone: g.timezone ?? DEFAULT_ORG_SETTINGS.general.timezone,
      weekStartsOn: g.weekStartsOn ?? DEFAULT_ORG_SETTINGS.general.weekStartsOn,
    },
    services: {
      sermonDuration: dur.sermon ?? DEFAULT_ORG_SETTINGS.services.sermonDuration,
      songDuration: dur.song ?? DEFAULT_ORG_SETTINGS.services.songDuration,
      usualStartTime: normalizeUsualStartTime(
        svc.usualStartTime,
        DEFAULT_ORG_SETTINGS.services.usualStartTime,
      ),
      ...(typeof svc.defaultEventType === "string"
        ? { defaultEventType: svc.defaultEventType }
        : {}),
      showNotes: svc.showNotes ?? DEFAULT_ORG_SETTINGS.services.showNotes,
      showServiceDuration:
        svc.showServiceDuration ?? DEFAULT_ORG_SETTINGS.services.showServiceDuration,
      autoSave: svc.autoSave ?? DEFAULT_ORG_SETTINGS.services.autoSave,
    },
    agenda: {
      ...(Array.isArray(eventTypes) &&
      eventTypes.every((eventType) => typeof eventType === "string")
        ? { eventTypes }
        : {}),
    },
  };
}

export interface UseOrgSettingsReturn {
  settings: OrgSettings;
  savedSettings: OrgSettings;
  isDirty: boolean;
  isSaving: boolean;
  update: <S extends keyof OrgSettings, K extends keyof OrgSettings[S]>(
    section: S,
    key: K,
    value: OrgSettings[S][K],
  ) => void;
  set: (next: OrgSettings) => void;
  reset: () => void;
  save: () => Promise<void>;
}

export function useOrgSettings(): UseOrgSettingsReturn {
  const { organization, refetchOrganization, updateOrganizationMetadata } =
    useWorkspaceDataBindings();

  const [settings, setSettings] = useState<OrgSettings>(() =>
    organization
      ? parseOrgSettings((organization.metadata as OrgMetadataStructure) ?? {})
      : DEFAULT_ORG_SETTINGS,
  );
  const [savedSettings, setSavedSettings] = useState<OrgSettings>(settings);
  const [isSaving, setIsSaving] = useState(false);
  const [prevOrganization, setPrevOrganization] = useState(organization);
  if (organization !== prevOrganization) {
    setPrevOrganization(organization);
    if (organization) {
      const parsed = parseOrgSettings((organization.metadata as OrgMetadataStructure) ?? {});
      setSettings(parsed);
      setSavedSettings(parsed);
    }
  }

  const isDirty = JSON.stringify(settings) !== JSON.stringify(savedSettings);

  const update = <S extends keyof OrgSettings, K extends keyof OrgSettings[S]>(
    section: S,
    key: K,
    value: OrgSettings[S][K],
  ) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const set = (next: OrgSettings) => setSettings(next);

  const reset = () => setSettings(savedSettings);

  const save = async () => {
    if (!organization) return;
    if (!updateOrganizationMetadata) {
      throw new Error("useOrgSettings().save() requires updateOrganizationMetadata binding");
    }
    setIsSaving(true);
    try {
      const currentMetadata = (organization.metadata as OrgMetadataStructure) ?? {};

      await updateOrganizationMetadata({
        ...currentMetadata,
        settings: {
          ...currentMetadata.settings,
          general: {
            ...currentMetadata.settings?.general,
            locale: settings.general.locale,
            timezone: settings.general.timezone,
            weekStartsOn: settings.general.weekStartsOn,
          },
          services: {
            ...currentMetadata.settings?.services,
            defaultDurations: {
              sermon: settings.services.sermonDuration,
              song: settings.services.songDuration,
            },
            usualStartTime: normalizeUsualStartTime(settings.services.usualStartTime),
            ...(settings.services.defaultEventType !== undefined
              ? { defaultEventType: settings.services.defaultEventType }
              : {}),
            showNotes: settings.services.showNotes,
            showServiceDuration: settings.services.showServiceDuration,
            autoSave: settings.services.autoSave,
          },
          agenda: {
            ...currentMetadata.settings?.agenda,
            ...(settings.agenda.eventTypes !== undefined
              ? { eventTypes: settings.agenda.eventTypes }
              : {}),
          },
        },
      });

      await refetchOrganization?.();
    } finally {
      setIsSaving(false);
    }
  };

  return {
    settings,
    savedSettings,
    isDirty,
    isSaving,
    update,
    set,
    reset,
    save,
  };
}
