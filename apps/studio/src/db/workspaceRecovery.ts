// SPDX-License-Identifier: AGPL-3.0-only
import type { SyncErrorRecovery } from "@hosanna/replication";

const RESERVED_TOP_LEVEL_SEGMENTS = new Set([
  "login",
  "register",
  "auth",
  "oauth",
  "two-factor",
  "new",
  "verify-email",
  "forgot-password",
  "demo",
  "hosanna-demo",
]);

export function isWorkspaceRequiredError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { status?: unknown; code?: unknown };
  return (
    candidate.status === 403 &&
    typeof candidate.code === "string" &&
    candidate.code.toLowerCase() === "workspace_required"
  );
}

export function getOrgSlugFromPathname(pathname: string): string | null {
  const firstSegment = pathname.split("/").filter(Boolean)[0]?.trim();
  if (!firstSegment || RESERVED_TOP_LEVEL_SEGMENTS.has(firstSegment)) {
    return null;
  }
  return firstSegment;
}

export interface WorkspaceSyncRecoveryParams {
  error: unknown;
  canRetry: boolean;
  urlOrgSlug: string | null;
  setActiveOrganization: (organizationSlug: string) => Promise<{ error?: unknown } | void>;
  onOrgRequired: () => void;
}

export async function recoverActiveOrganizationForSync({
  error,
  canRetry,
  urlOrgSlug,
  setActiveOrganization,
  onOrgRequired,
}: WorkspaceSyncRecoveryParams): Promise<SyncErrorRecovery> {
  if (!isWorkspaceRequiredError(error)) {
    return "unhandled";
  }

  if (!canRetry || !urlOrgSlug) {
    onOrgRequired();
    return "handled";
  }

  try {
    const result = await setActiveOrganization(urlOrgSlug);
    if (result && typeof result === "object" && "error" in result && result.error) {
      onOrgRequired();
      return "handled";
    }
    return "retry";
  } catch {
    onOrgRequired();
    return "handled";
  }
}
