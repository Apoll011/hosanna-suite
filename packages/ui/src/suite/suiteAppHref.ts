// SPDX-License-Identifier: AGPL-3.0-only

const ROOT_DOMAIN = "hosanna.live";

function currentHostname(): string {
  return typeof window === "undefined" ? "" : window.location.hostname;
}

function isDevHosannaHost(host: string): boolean {
  return (
    host.startsWith("dev.") ||
    host.includes(".dev.") ||
    host.startsWith("dev-") ||
    host.includes(".dev-")
  );
}

/**
 * Keeps suite links on the current deploy stage: from a `dev.*` host,
 * `studio.hosanna.live` becomes `dev.studio.hosanna.live`.
 */
export function resolveSuiteAppHref(href: string, hostname = currentHostname()): string {
  const currentHost = hostname.trim().toLowerCase();
  if (!href.trim() || !currentHost || !isDevHosannaHost(currentHost)) return href;

  let url: URL;
  try {
    url = new URL(href, `https://${ROOT_DOMAIN}`);
  } catch {
    return href;
  }

  const targetHost = url.hostname.toLowerCase();
  if (targetHost === ROOT_DOMAIN || !targetHost.endsWith(`.${ROOT_DOMAIN}`)) return href;
  if (isDevHosannaHost(targetHost)) return href;

  url.hostname =
    targetHost === `api.${ROOT_DOMAIN}` ? `dev-api.${ROOT_DOMAIN}` : `dev.${targetHost}`;
  return url.toString();
}
