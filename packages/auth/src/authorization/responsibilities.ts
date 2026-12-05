// SPDX-License-Identifier: AGPL-3.0-only
export const RESPONSIBILITIES = {
  "pt-PT": [
    { id: "leader", label: "Líder do Culto", icon: "mic", color: "amber" },
    { id: "musicians", label: "Músicos", icon: "music", color: "violet" },
    { id: "sound", label: "Som", icon: "volume", color: "sky" },
    { id: "lighting", label: "Iluminação", icon: "light", color: "rose" },
    { id: "projection", label: "Projeção", icon: "monitor", color: "cyan" },
    { id: "preacher", label: "Pregador", icon: "book", color: "indigo" },
    { id: "welcome", label: "Boas-vindas", icon: "heart", color: "emerald" },
  ],

  en: [
    { id: "leader", label: "Worship Leader", icon: "mic", color: "amber" },
    { id: "musicians", label: "Musicians", icon: "music", color: "violet" },
    { id: "sound", label: "Sound", icon: "volume", color: "sky" },
    { id: "lighting", label: "Lighting", icon: "light", color: "rose" },
    { id: "projection", label: "Projection", icon: "monitor", color: "cyan" },
    { id: "preacher", label: "Preacher", icon: "book", color: "indigo" },
    { id: "welcome", label: "Welcome Team", icon: "heart", color: "emerald" },
  ],

  es: [
    { id: "leader", label: "Líder de Alabanza", icon: "mic", color: "amber" },
    { id: "musicians", label: "Músicos", icon: "music", color: "violet" },
    { id: "sound", label: "Sonido", icon: "volume", color: "sky" },
    { id: "lighting", label: "Iluminación", icon: "light", color: "rose" },
    { id: "projection", label: "Proyección", icon: "monitor", color: "cyan" },
    { id: "preacher", label: "Predicador", icon: "book", color: "indigo" },
    { id: "welcome", label: "Bienvenida", icon: "heart", color: "emerald" },
  ],
} as const;

export type ResponsibilityLocale = keyof typeof RESPONSIBILITIES;

export function resolveResponsibilityLocale(locale?: string | null): ResponsibilityLocale {
  const normalized = (locale ?? "").toLowerCase();
  if (normalized.startsWith("en")) return "en";
  if (normalized.startsWith("es")) return "es";
  return "pt-PT";
}

export interface DefaultResponsibilityDefinition {
  label: string;
  icon: string;
  color: string;
  sortOrder: number;
  teamIds: string[];
  memberIds: string[];
  strategy: "manual";
  strategyConfig: Record<string, never>;
}

export function defaultResponsibilityDefinitions(
  locale?: string | null,
): DefaultResponsibilityDefinition[] {
  return RESPONSIBILITIES[resolveResponsibilityLocale(locale)].map((entry, index) => ({
    label: entry.label,
    icon: entry.icon,
    color: entry.color,
    sortOrder: index,
    teamIds: [],
    memberIds: [],
    strategy: "manual" as const,
    strategyConfig: {},
  }));
}
