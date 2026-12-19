// SPDX-License-Identifier: AGPL-3.0-only

const MAX_IMAGE_URL_LENGTH = 2_048;
const MAX_DISPLAY_NAME_LENGTH = 200;
const SENTINEL_LITERALS = new Set(["undefined", "null"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const BROKEN_MEDIA_PATH_SUFFIX = /\/api\/media\/(?:user|organization)\/(?:undefined|null)(?:$|[/?#])/i;

export interface SanitizeImageUrlOptions {
  /** Allow `http:` for loopback origins (e.g. local dev media URLs). */
  allowLoopbackHttp?: boolean;
  /** Maximum accepted URL length (defaults to 2048). */
  maxLength?: number;
}

/**
 * Normalizes an externally supplied text field (e.g. OAuth display name).
 * Trims whitespace and rejects non-strings, empty strings, and literal `"undefined"` / `"null"`.
 */
export function normalizeExternalString(
  value: unknown,
  options?: { maxLength?: number },
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || SENTINEL_LITERALS.has(trimmed.toLowerCase())) return null;
  const maxLength = options?.maxLength;
  if (maxLength && trimmed.length > maxLength) {
    return trimmed.slice(0, maxLength).trim() || null;
  }
  return trimmed;
}

/**
 * Normalizes an externally supplied email string (trimmed, lowercased, basic shape check).
 */
export function normalizeExternalEmail(value: unknown): string | null {
  const normalized = normalizeExternalString(value, { maxLength: 320 });
  if (!normalized) return null;
  const lower = normalized.toLowerCase();
  const atIndex = lower.indexOf("@");
  if (atIndex <= 0 || atIndex === lower.length - 1 || /\s/.test(lower)) {
    return null;
  }
  return lower;
}

/**
 * Validates and normalizes an image URL from an external provider or persisted user/org record.
 * Rejects non-strings, empty strings, `"undefined"` / `"null"`, `data:` / `javascript:` / non-HTTPS
 * schemes (except optional loopback HTTP in local dev), malformed URLs, and broken `/api/media/.../undefined` URLs.
 */
export function sanitizeImageUrl(
  value: unknown,
  options?: SanitizeImageUrlOptions,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || SENTINEL_LITERALS.has(trimmed.toLowerCase())) return null;

  const maxLength = options?.maxLength ?? MAX_IMAGE_URL_LENGTH;
  if (trimmed.length > maxLength) return null;
  if (trimmed.startsWith("data:")) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const isHttps = parsed.protocol === "https:";
  const isAllowedLoopbackHttp =
    Boolean(options?.allowLoopbackHttp) &&
    parsed.protocol === "http:" &&
    LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());

  if (!isHttps && !isAllowedLoopbackHttp) return null;
  if (BROKEN_MEDIA_PATH_SUFFIX.test(parsed.pathname)) return null;

  return parsed.toString();
}

/**
 * Strict sanitizer for external OAuth/provider image URLs (HTTPS only).
 */
export function sanitizeExternalImageUrl(value: unknown): string | null {
  return sanitizeImageUrl(value, { allowLoopbackHttp: false });
}

/**
 * Sanitizer for persisted/displayable user avatar or organization logo URLs.
 */
export function sanitizeStoredImageUrl(value: unknown): string | null {
  return sanitizeImageUrl(value, { allowLoopbackHttp: true });
}

/**
 * Derives `hasImage` / `hasLogo` from whether the reference is a usable, renderable URL.
 */
export function hasUsableImage(value: unknown): boolean {
  return sanitizeStoredImageUrl(value) !== null;
}

export interface ExternalProfileInput {
  email?: unknown;
  name?: unknown;
  given_name?: unknown;
  family_name?: unknown;
  picture?: unknown;
  avatar_url?: unknown;
  image?: unknown;
}

export interface NormalizedGoogleProfile {
  email: string;
  name: string;
  image: string | undefined;
}

function extractPictureCandidate(profile: ExternalProfileInput): unknown {
  if (profile.picture && typeof profile.picture === "object") {
    const nested = profile.picture as { data?: { url?: unknown }; url?: unknown };
    return nested.data?.url ?? nested.url;
  }
  return profile.picture ?? profile.avatar_url ?? profile.image;
}

/**
 * Normalizes a Google OAuth / OIDC profile payload into safe user fields.
 * Never emits `"undefined"`, `"null"`, malformed URLs, or non-HTTPS image URLs.
 */
export function normalizeGoogleProfile(profile: ExternalProfileInput): NormalizedGoogleProfile {
  const email = normalizeExternalEmail(profile.email) ?? "";
  const fullName = normalizeExternalString(profile.name, { maxLength: MAX_DISPLAY_NAME_LENGTH });
  const givenName = normalizeExternalString(profile.given_name, {
    maxLength: MAX_DISPLAY_NAME_LENGTH,
  });
  const familyName = normalizeExternalString(profile.family_name, {
    maxLength: MAX_DISPLAY_NAME_LENGTH,
  });
  const combinedName =
    [givenName, familyName].filter((part): part is string => Boolean(part)).join(" ") || null;
  const emailFallback = email ? email.split("@")[0] || "User" : "User";
  const name = fullName ?? combinedName ?? emailFallback;

  const image = sanitizeExternalImageUrl(extractPictureCandidate(profile)) ?? undefined;

  return {
    email,
    name,
    image,
  };
}
