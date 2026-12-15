// SPDX-License-Identifier: AGPL-3.0-only
import {
  SERVICE_SIGNATURE_HEADER,
  SERVICE_TIMESTAMP_HEADER,
  signServiceRequest,
} from "@hosanna/auth/server";
import { env } from "../config/env.js";
import { attachTrustedOidcHeader } from "./vercelOidc.js";

const AUTH_APP_TIMEOUT_MS = 15_000;

export type AuthNotificationChannel = "inbox" | "push" | "email";

export type AuthNotificationRequest = {
  userId?: string;
  userIds?: string[];
  organizationId?: string;
  teamId?: string;
  teamIds?: string[];
  roles?: string[];
  type: string;
  title: string;
  description?: string;
  body?: string;
  href?: string;
  data?: Record<string, string>;
  channels?: AuthNotificationChannel[];
  push?: {
    title?: string;
    body?: string;
    data?: Record<string, string>;
  };
  email?: {
    subject?: string;
    template?: string;
    variables?: Record<string, unknown>;
    html?: string;
    text?: string;
  };
};

export type AuthNotificationResult = {
  ok?: boolean;
  recipientCount?: number;
  inbox?: { created?: number };
  push?: { sent?: number; invalidTokensPruned?: number };
  email?: { sent?: number; failed?: number };
};

function errorMessage(data: unknown, text: string): string {
  if (data && typeof data === "object") {
    const body = data as Record<string, unknown>;
    if (typeof body.error === "string" && body.error) return body.error;
    if (typeof body.message === "string" && body.message) return body.message;
  }
  return text || "Unknown error";
}

export async function dispatchAuthNotification(
  payload: AuthNotificationRequest,
): Promise<AuthNotificationResult> {
  const body = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const signature = signServiceRequest(env.betterAuthSecret, timestamp, body);
  const headers = await attachTrustedOidcHeader(
    new Headers({
      Accept: "application/json",
      "Content-Type": "application/json",
      [SERVICE_TIMESTAMP_HEADER]: timestamp,
      [SERVICE_SIGNATURE_HEADER]: signature,
    }),
  );
  const base = env.authUrl.replace(/\/+$/, "");

  let res: Response;
  try {
    res = await fetch(`${base}/api/internal/notifications`, {
      method: "POST",
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(AUTH_APP_TIMEOUT_MS),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Auth notification dispatch unreachable (${base}): ${message}`);
  }

  if (res.status >= 300 && res.status < 400) {
    throw new Error(
      "Auth notification dispatch redirected (deployment protection). Trusted Sources OIDC may be missing.",
    );
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    throw new Error(
      `Auth notification dispatch failed (${res.status}): ${errorMessage(data, text)}`,
    );
  }
  if (!data || typeof data !== "object") {
    throw new Error("Auth notification dispatch returned an invalid response.");
  }
  return data as AuthNotificationResult;
}
