// SPDX-License-Identifier: AGPL-3.0-only
import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

const APP_CHECK_JWKS_URL = "https://firebaseappcheck.googleapis.com/v1/jwks";
const JWKS_CACHE_TTL_MS = 60 * 60 * 1000;

interface JwksEntry extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface CachedJwks {
  keys: JwksEntry[];
  expiresAt: number;
}

export interface VerifyAppCheckOptions {
  projectNumber: string;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
}

let cachedJwks: CachedJwks | null = null;

/** Clears the cached JWKS (for tests). */
export function resetAppCheckJwksCache(): void {
  cachedJwks = null;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  const json = Buffer.from(segment, "base64url").toString("utf8");
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid JWT segment");
  }
  return parsed as Record<string, unknown>;
}

async function fetchJwks(
  fetchImpl: typeof fetch,
  nowMs: () => number,
  forceRefresh = false,
): Promise<JwksEntry[]> {
  const now = nowMs();
  if (!forceRefresh && cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }
  const res = await fetchImpl(APP_CHECK_JWKS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch App Check JWKS (${res.status})`);
  }
  const body = (await res.json()) as { keys?: JwksEntry[] };
  const keys = Array.isArray(body?.keys) ? body.keys : [];
  cachedJwks = { keys, expiresAt: now + JWKS_CACHE_TTL_MS };
  return keys;
}

/**
 * Verifies a Firebase App Check JWT (`X-Firebase-AppCheck`) against Google's
 * public App Check JWKS and project-number claims.
 */
export async function verifyFirebaseAppCheckToken(
  token: string,
  options: VerifyAppCheckOptions,
): Promise<boolean> {
  const { projectNumber, fetchImpl = fetch, nowMs = Date.now } = options;
  if (!token || !projectNumber) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) return false;

  try {
    const header = decodeBase64UrlJson(encodedHeader);
    if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
      return false;
    }

    let keys = await fetchJwks(fetchImpl, nowMs, false);
    let jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      keys = await fetchJwks(fetchImpl, nowMs, true);
      jwk = keys.find((k) => k.kid === header.kid);
    }
    if (!jwk) return false;

    const publicKey = createPublicKey({ key: jwk, format: "jwk" });
    const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`, "utf8");
    const signature = Buffer.from(encodedSignature, "base64url");
    if (!verify("RSA-SHA256", signingInput, publicKey, signature)) {
      return false;
    }

    const payload = decodeBase64UrlJson(encodedPayload);
    const expectedIssuer = `https://firebaseappcheck.googleapis.com/${projectNumber}`;
    if (payload.iss !== expectedIssuer) return false;

    const expectedAudience = `projects/${projectNumber}`;
    const aud = payload.aud;
    const audMatches =
      aud === expectedAudience || (Array.isArray(aud) && aud.includes(expectedAudience));
    if (!audMatches) return false;

    const nowSec = Math.floor(nowMs() / 1000);
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export interface CaptchaLikePlugin<TCtx = any> {
  id: string;
  onRequest?: (request: Request, ctx: TCtx) => Promise<{ response: Response } | void>;
  [key: string]: unknown;
}

/**
 * Wraps Better Auth's Turnstile `captcha` plugin so requests carrying a valid
 * `X-Firebase-AppCheck` token (from Android Play Integrity / iOS App Attest)
 * bypass Turnstile, while web requests without the header still require Turnstile.
 */
export function withFirebaseAppCheckBypass<T extends CaptchaLikePlugin<any>>(
  captchaPlugin: T,
  options: {
    projectNumber?: string;
    verifyToken?: (token: string, projectNumber: string) => Promise<boolean>;
  },
): T {
  const originalOnRequest = captchaPlugin.onRequest;
  const verifyToken =
    options.verifyToken ??
    ((token, projectNumber) => verifyFirebaseAppCheckToken(token, { projectNumber }));

  return {
    ...captchaPlugin,
    onRequest: async (request: Request, ctx: any) => {
      const appCheckToken = request.headers.get("x-firebase-appcheck")?.trim();
      if (appCheckToken) {
        if (!options.projectNumber) {
          return {
            response: new Response(
              JSON.stringify({
                code: "APP_CHECK_NOT_CONFIGURED",
                message: "Firebase App Check verification is not configured.",
              }),
              {
                status: 401,
                headers: { "content-type": "application/json" },
              },
            ),
          };
        }
        const valid = await verifyToken(appCheckToken, options.projectNumber);
        if (!valid) {
          return {
            response: new Response(
              JSON.stringify({
                code: "INVALID_APP_CHECK_TOKEN",
                message: "Invalid Firebase App Check token.",
              }),
              {
                status: 401,
                headers: { "content-type": "application/json" },
              },
            ),
          };
        }
        return undefined;
      }
      if (originalOnRequest) {
        return originalOnRequest(request, ctx);
      }
      return undefined;
    },
  };
}
