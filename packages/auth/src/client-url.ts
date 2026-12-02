// SPDX-License-Identifier: AGPL-3.0-only

type ViteImportMeta = ImportMeta & { env?: Record<string, string | undefined> };

/**
 * Auth app origin (Better Auth UI + `/api/auth`). Never falls back to the API
 * host: session, organization, and subscription calls must hit the auth app.
 */
export function getAuthAppUrl(): string {
  const fromEnv = (import.meta as ViteImportMeta).env?.VITE_AUTH_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return "https://auth.hosanna.live";
}

export interface AuthAppHrefOptions {
  returnUrl?: string;
  preserveSearch?: boolean;
}

/** Build an absolute auth-app URL, preserving query and optional returnUrl. */
export function authAppHref(path: string, options?: AuthAppHrefOptions): string {
  const base = getAuthAppUrl();
  const url = new URL(path.startsWith("/") ? path : `/${path}`, `${base}/`);

  if (options?.preserveSearch && typeof window !== "undefined") {
    new URLSearchParams(window.location.search).forEach((value, key) => {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    });
  }

  if (options?.returnUrl) {
    url.searchParams.set("returnUrl", options.returnUrl);
  }

  return url.toString();
}

/** Hard-navigate to the auth app (external origin). */
export function redirectToAuthApp(path: string, options?: AuthAppHrefOptions): void {
  window.location.replace(authAppHref(path, options));
}
