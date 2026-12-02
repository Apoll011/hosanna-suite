// SPDX-License-Identifier: AGPL-3.0-only
import { ApiClient } from "./client";

let httpClient: ApiClient | null = null;
let identityApiBaseURL: string | null = null;

export function configureApiClient(
  baseURL: string,
  options?: {
    identityBaseURL?: string;
    reportError?: (error: unknown, details?: Record<string, unknown>) => void;
  },
) {
  httpClient = new ApiClient(baseURL, options?.reportError);
  identityApiBaseURL = options?.identityBaseURL?.replace(/\/+$/, "") ?? null;
}

export function getApiClient(): ApiClient {
  if (!httpClient) {
    throw new Error("API client not configured. Call configureApiClient() during app startup.");
  }

  return httpClient;
}

export function getIdentityApiBaseURL(): string {
  if (!identityApiBaseURL) {
    throw new Error(
      "Identity API URL not configured. Pass identityBaseURL to configureApiClient().",
    );
  }
  return `${identityApiBaseURL}/api`;
}
