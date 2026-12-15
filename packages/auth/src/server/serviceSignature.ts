// SPDX-License-Identifier: AGPL-3.0-only
import { createHmac, timingSafeEqual } from "node:crypto";

export const SERVICE_SIGNATURE_HEADER = "x-hosanna-service-signature";
export const SERVICE_TIMESTAMP_HEADER = "x-hosanna-service-timestamp";

const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

function signatureFor(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export function signServiceRequest(secret: string, timestamp: string, body: string): string {
  return signatureFor(secret, timestamp, body);
}

export function verifyServiceRequest(
  secret: string,
  headers: { timestamp: string | null; signature: string | null },
  body: string,
  now = Date.now(),
): boolean {
  if (!secret || !headers.timestamp || !headers.signature) return false;
  if (!/^\d+$/.test(headers.timestamp)) return false;
  const timestamp = Number(headers.timestamp);
  if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > MAX_CLOCK_SKEW_MS) return false;

  const expected = Buffer.from(signatureFor(secret, headers.timestamp, body), "hex");
  const actual = Buffer.from(headers.signature, "hex");
  if (expected.length === 0 || expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}
