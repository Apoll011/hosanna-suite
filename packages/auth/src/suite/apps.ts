/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Canonical suite product catalog for auth home, app switchers, and deep links.
 * Adding an app = one registry entry (+ env URL when it goes live).
 */

import type { SuiteAppId } from "../authorization/domains.js";

export type SuiteAppStatus = "live" | "coming_soon";

/** Which product origin hosts a relative `logoUrl`. */
export type SuiteAppLogoHost =
  "auth" | "studio" | "planning" | "finance" | "presenter" | "community";

/** Env / runtime inputs used to resolve absolute home URLs. */
export type SuiteAppUrlEnv = {
  /** Auth site origin (e.g. https://auth.hosanna.live). */
  authOrigin: string;
  /** Today's Music web (Studio) origin. */
  studioUrl: string;
  planningUrl?: string;
  financeUrl?: string;
  presenterUrl?: string;
  communityUrl?: string;
  /** When set, Music opens `/{slug}` on Studio. */
  organizationSlug?: string | null;
};

export type SuiteAppPalette = {
  /** Pressed / darker shade. */
  dark: string;
  /** Brighter shade, also used for dark-mode primary. */
  bright: string;
  /** Soft container tint. */
  container: string;
  onDark?: string;
  onDarkPressed?: string;
  onDarkContainer?: string;
  onDarkText?: string;
};

export type SuiteAppDefinition = {
  id: SuiteAppId;
  name: string;
  shortName: string;
  description: string;
  /** i18n key for localized name (e.g. suite.apps.music.name). */
  nameKey?: string;
  shortNameKey?: string;
  descriptionKey?: string;
  logoUrl?: string;
  logoHost?: SuiteAppLogoHost;
  status: SuiteAppStatus;
  sortOrder: number;
  /** App chrome accent (CSS hex). Drives tiles + host `--brand-*` via suite/accent. */
  accent: string;
  /** Explicit brand shades. When omitted, shades are mixed from `accent`. */
  palette?: SuiteAppPalette;
  categories?: readonly string[];
};

export type SuiteAppDto = {
  id: SuiteAppId;
  name: string;
  shortName: string;
  description: string;
  nameKey?: string;
  shortNameKey?: string;
  descriptionKey?: string;
  logoUrl: string | null;
  homeUrl: string | null;
  /** Entry point that keeps the destination app in its demo workspace. */
  demoUrl: string | null;
  status: SuiteAppStatus;
  sortOrder: number;
  accent: string;
  categories?: string[];
  /**
   * Hook for future app-role / entitlement filtering.
   * v1: true for live apps, false for coming_soon.
   */
  accessible: boolean;
};

function appKeys(
  id: SuiteAppId,
): Pick<SuiteAppDefinition, "nameKey" | "shortNameKey" | "descriptionKey"> {
  if (id === "platform") {
    return {
      nameKey: "suite.apps.auth.name",
      shortNameKey: "suite.apps.auth.shortName",
      descriptionKey: "suite.apps.auth.description",
    };
  }
  return {
    nameKey: `suite.apps.${id}.name`,
    shortNameKey: `suite.apps.${id}.shortName`,
    descriptionKey: `suite.apps.${id}.description`,
  };
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * Hosanna Suite — Application Brand Colors
 *
 * Each application has an independent accent color and visual identity.
 * Shared design philosophy: bold geometry, distinctive silhouettes,
 * carefully designed negative space, and consistent UI craftsmanship.
 *
 * Applications:
 *
 * Auth
 *      Primary:       #0F766E  (-)
 *      Dark:          -
 *      Bright:        -
 *      Container:     -
 *
 * Planning
 *      Primary:       #167C62  (Rich Emerald)
 *      Dark:          #104638
 *      Bright:        #39A889
 *      Container:     #D9EEE6
 *
 * Presenter
 *      Primary:       #244A78  (Midnight Navy)
 *      Dark:          #142B45
 *      Bright:        #3975A8
 *      Container:     #DCEAF5
 *
 * Community
 *      Primary:       #D46F61  (Warm Coral)
 *      Dark:          #814238
 *      Bright:        #E99A85
 *      Container:     #F3D0C5
 *
 * Finance
 *      Primary:       #C49A3A  (Golden Amber)
 *      Dark:          #8B6928
 *      Bright:        #D8B76D
 *      Container:     #F3E8CC
 *
 * Note:
 * These are application-specific brand accents, not global
 * semantic colors. Shared semantic tokens (success, warning,
 * error, etc.) should remain independent of application branding.
 */

/**
 * Static product registry. Account, Music, and Planning are live today;
 * Music still launches on the Studio origin until the Music rename ships.
 */
export const SUITE_APP_REGISTRY: readonly SuiteAppDefinition[] = [
  {
    id: "auth",
    name: "Account",
    shortName: "Account",
    description: "Profile, organization, billing, and security.",
    ...appKeys("auth"),
    logoUrl: "/favicon.png",
    logoHost: "auth",
    status: "live",
    sortOrder: 10,
    accent: "#0F766E",
    categories: ["platform"],
  },
  {
    id: "music",
    name: "Music",
    shortName: "Music",
    description: "Songs, collections, ChordPro charts, and stage tools.",
    ...appKeys("music"),
    logoUrl: "/favicon.png",
    logoHost: "studio",
    status: "live",
    sortOrder: 20,
    accent: "#0369a1",
    categories: ["worship"],
  },
  {
    id: "planning",
    name: "Planning",
    shortName: "Planning",
    description: "Services, events, teams, rooms, and resources.",
    ...appKeys("planning"),
    status: "live",
    logoUrl: "brand/planning-source.jpeg",
    logoHost: "auth",
    sortOrder: 30,
    accent: "#167C62",
    palette: {
      dark: "#104638",
      bright: "#39A889",
      container: "#D9EEE6",
      onDark: "#25836B",
      onDarkPressed: "#1C705C",
      onDarkContainer: "#102A24",
      onDarkText: "#FFFFFF",
    },
    categories: ["operations"],
  },
  {
    id: "presenter",
    name: "Presenter",
    shortName: "Presenter",
    description: "Booth show control, lyrics, media, and stream feed.",
    ...appKeys("presenter"),
    status: "coming_soon",
    logoUrl: "brand/presenter-source.jpeg",
    logoHost: "auth",
    sortOrder: 40,
    accent: "#d97706",
    categories: ["worship"],
  },
  {
    id: "community",
    name: "Community",
    shortName: "Community",
    description: "People, posts, sermons, forms, prayer, and check-in.",
    ...appKeys("community"),
    status: "coming_soon",
    logoUrl: "brand/comunity-source.jpeg",
    logoHost: "auth",
    sortOrder: 50,
    accent: "#D46F61",
    categories: ["people"],
  },
  {
    id: "finance",
    name: "Finance",
    shortName: "Finance",
    description: "Giving, funds, budgets, expenses, and statements.",
    ...appKeys("finance"),
    status: "coming_soon",
    logoUrl: "brand/finance-source.jpeg",
    logoHost: "auth",
    sortOrder: 60,
    accent: "#C49A3A",
    palette: {
      dark: "#8B6928",
      bright: "#D8B76D",
      container: "#F3E8CC",
    },
    categories: ["stewardship"],
  },
] as const;

function resolveHomeUrl(app: SuiteAppDefinition, env: SuiteAppUrlEnv): string | null {
  const authOrigin = stripTrailingSlash(env.authOrigin);
  const studioUrl = stripTrailingSlash(env.studioUrl);
  const slug = env.organizationSlug?.trim() || null;

  switch (app.id) {
    case "auth":
      return `${authOrigin}/account`;
    case "music":
      return slug ? `${studioUrl}/${slug}` : studioUrl;
    case "planning":
      return env.planningUrl ? stripTrailingSlash(env.planningUrl) : null;
    case "finance":
      return env.financeUrl ? stripTrailingSlash(env.financeUrl) : null;
    case "presenter":
      return env.presenterUrl ? stripTrailingSlash(env.presenterUrl) : null;
    case "community":
      return env.communityUrl ? stripTrailingSlash(env.communityUrl) : null;
    case "platform":
      return `${authOrigin}/account`;
    default:
      return null;
  }
}

/**
 * Demo entry for apps that ship a demo workspace. The query flag tells the
 * destination `/demo` page to reuse an existing demo workspace instead of
 * reseeding, so switching apps preserves edits made during the session.
 */
function resolveDemoUrl(app: SuiteAppDefinition, env: SuiteAppUrlEnv): string | null {
  switch (app.id) {
    case "music":
      return `${stripTrailingSlash(env.studioUrl)}/demo?keep=1`;
    case "planning":
      return env.planningUrl ? `${stripTrailingSlash(env.planningUrl)}/demo?keep=1` : null;
    default:
      return null;
  }
}

function originForLogoHost(host: SuiteAppLogoHost, env: SuiteAppUrlEnv): string {
  switch (host) {
    case "studio":
      return stripTrailingSlash(env.studioUrl);
    case "planning":
      return stripTrailingSlash(env.planningUrl || env.authOrigin);
    case "finance":
      return stripTrailingSlash(env.financeUrl || env.authOrigin);
    case "presenter":
      return stripTrailingSlash(env.presenterUrl || env.authOrigin);
    case "community":
      return stripTrailingSlash(env.communityUrl || env.authOrigin);
    case "auth":
    default:
      return stripTrailingSlash(env.authOrigin);
  }
}

function resolveLogoUrl(app: SuiteAppDefinition, env: SuiteAppUrlEnv): string | null {
  const logoUrl = app.logoUrl?.trim();
  if (!logoUrl) return null;
  if (logoUrl.startsWith("http://") || logoUrl.startsWith("https://")) return logoUrl;
  const path = logoUrl.startsWith("/") ? logoUrl : `/${logoUrl}`;
  return `${originForLogoHost(app.logoHost ?? "auth", env)}${path}`;
}

/** Resolve the catalog into DTOs for HTTP / UI consumers. */
export function listSuiteApps(env: SuiteAppUrlEnv): SuiteAppDto[] {
  return [...SUITE_APP_REGISTRY]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((app) => {
      const homeUrl = resolveHomeUrl(app, env);
      const live = app.status === "live" && Boolean(homeUrl);
      return {
        id: app.id,
        name: app.name,
        shortName: app.shortName,
        description: app.description,
        nameKey: app.nameKey,
        shortNameKey: app.shortNameKey,
        descriptionKey: app.descriptionKey,
        logoUrl: resolveLogoUrl(app, env),
        homeUrl,
        demoUrl: resolveDemoUrl(app, env),
        status: app.status,
        sortOrder: app.sortOrder,
        accent: app.accent,
        categories: app.categories ? [...app.categories] : undefined,
        accessible: live,
      };
    });
}

/** Look up a single resolved app, or null. */
export function getSuiteApp(id: SuiteAppId, env: SuiteAppUrlEnv): SuiteAppDto | null {
  return listSuiteApps(env).find((app) => app.id === id) ?? null;
}

/** Convenience: resolved home URL for an app id. */
export function getSuiteAppUrl(id: SuiteAppId, env: SuiteAppUrlEnv): string | null {
  return getSuiteApp(id, env)?.homeUrl ?? null;
}
