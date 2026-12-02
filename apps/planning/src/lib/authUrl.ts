import { getAuthOrigin } from "./authOrigin";

export function authAppHref(
  path: string,
  options?: { returnUrl?: string; preserveSearch?: boolean },
): string {
  const url = new URL(path.startsWith("/") ? path : `/${path}`, `${getAuthOrigin()}/`);
  if (options?.preserveSearch && typeof window !== "undefined") {
    new URLSearchParams(window.location.search).forEach((value, key) => {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    });
  }
  if (options?.returnUrl) url.searchParams.set("returnUrl", options.returnUrl);
  return url.toString();
}

export function redirectToAuthApp(
  path: string,
  options?: { returnUrl?: string; preserveSearch?: boolean },
): void {
  window.location.replace(authAppHref(path, options));
}
