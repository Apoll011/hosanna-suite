// SPDX-License-Identifier: AGPL-3.0-only
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DASHBOARD_URL?: string;
  readonly VITE_AUTH_URL?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_PUBLIC_POSTHOG_KEY?: string;
  readonly VITE_PUBLIC_POSTHOG_HOST?: string;
  readonly VITE_PUBLIC_POSTHOG_DEV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
