// SPDX-License-Identifier: AGPL-3.0-only
/**
 * App-aware demo resource registration.
 *
 * Apps seed only the collections they actually read. Add a new app by
 * registering its resources in `DEMO_APP_RESOURCES` (or pass an explicit
 * resource list to `startDemoSession`).
 */

export const DEMO_RESOURCES = [
  "folders",
  "songs",
  "collections",
  "services",
  "agendaEvents",
  "responsibilityDefinitions",
  "availabilityBlockouts",
] as const;

export type DemoResource = (typeof DEMO_RESOURCES)[number];

export interface DemoAppConfig {
  /** Human label used in diagnostics and docs. */
  label: string;
  resources: readonly DemoResource[];
  /** Route the demo entry point lands on after seeding. */
  landingPath: string;
}

export const DEMO_APP_CONFIGS = {
  studio: {
    label: "Studio",
    resources: ["folders", "songs", "collections"],
    landingPath: "folders",
  },
  planning: {
    label: "Planning",
    resources: [
      "folders",
      "songs",
      "services",
      "agendaEvents",
      "responsibilityDefinitions",
      "availabilityBlockouts",
    ],
    landingPath: "calendar",
  },
} as const satisfies Record<string, DemoAppConfig>;

export type DemoAppId = keyof typeof DEMO_APP_CONFIGS;

/** Resources inherited by dependent collections (kept explicit for clarity). */
export const DEMO_RESOURCE_DEPENDENCIES: Partial<Record<DemoResource, readonly DemoResource[]>> = {
  songs: ["folders"],
  collections: ["songs"],
  services: ["songs"],
  agendaEvents: ["services"],
  responsibilityDefinitions: [],
  availabilityBlockouts: [],
};

export function isDemoResource(value: string): value is DemoResource {
  return (DEMO_RESOURCES as readonly string[]).includes(value);
}

export function resolveDemoResources(
  app: DemoAppId,
  extra: readonly DemoResource[] = [],
): DemoResource[] {
  const configured = DEMO_APP_CONFIGS[app].resources;
  return Array.from(new Set([...configured, ...extra]));
}

export function getDemoAppConfig(app: DemoAppId): DemoAppConfig {
  return DEMO_APP_CONFIGS[app];
}
