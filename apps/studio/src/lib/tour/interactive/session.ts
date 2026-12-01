// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Session flags for interactive onboarding inside an isolated demo tab.
 */

import { roles, type RoleId } from "@hosanna/auth";

export const DEMO_ONBOARDING_KEY = "demo_onboarding";
export const DEMO_ONBOARDING_ROLE_KEY = "demo_onboarding_role";

const LEGACY_DEMO_ROLES: Readonly<Record<string, RoleId>> = {
  owner: "owner",
  admin: "org.admin",
  teamLeader: "planning.lead",
  teamleader: "planning.lead",
  editor: "music.editor",
  musician: "music.contributor",
  member: "org.member",
  guest: "org.member",
};

function resolveDemoRole(value: string | null | undefined): RoleId | null {
  if (!value) return null;
  if (value in roles) return value as RoleId;
  return LEGACY_DEMO_ROLES[value] ?? null;
}

export function isInteractiveOnboardingSession(): boolean {
  try {
    return sessionStorage.getItem(DEMO_ONBOARDING_KEY) === "true";
  } catch {
    return false;
  }
}

export function enableInteractiveOnboardingSession(role?: string): void {
  try {
    sessionStorage.setItem(DEMO_ONBOARDING_KEY, "true");
    const resolved = resolveDemoRole(role);
    if (resolved) {
      sessionStorage.setItem(DEMO_ONBOARDING_ROLE_KEY, resolved);
    }
  } catch {}
}

export function disableInteractiveOnboardingSession(): void {
  try {
    sessionStorage.removeItem(DEMO_ONBOARDING_KEY);
    sessionStorage.removeItem(DEMO_ONBOARDING_ROLE_KEY);
  } catch {}
}

export function getInteractiveOnboardingRole(): RoleId {
  try {
    const raw = sessionStorage.getItem(DEMO_ONBOARDING_ROLE_KEY);
    const resolved = resolveDemoRole(raw);
    if (resolved) return resolved;
  } catch {}
  return "owner";
}

/** Parse `/demo?onboarding=1&role=editor` into session flags (call before enableDemoMode). */
export function captureOnboardingQueryParams(
  search: string = typeof window !== "undefined" ? window.location.search : "",
): void {
  const params = new URLSearchParams(search);
  const onboarding = params.get("onboarding") === "1" || params.get("onboarding") === "true";
  if (!onboarding) return;
  const role = params.get("role") ?? undefined;
  enableInteractiveOnboardingSession(role ?? undefined);
}
