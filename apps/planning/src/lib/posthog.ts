// SPDX-License-Identifier: AGPL-3.0-only
import {
  createAnalyticsClient,
  detectRuntimeEnv,
  getStoredConsent,
  isAnalyticsEnabled,
  resolvePostHogConfig,
  setGlobalAnalyticsClient,
} from "@hosanna/analytics";

const env = detectRuntimeEnv();
const enabled = isAnalyticsEnabled(env);
const config = resolvePostHogConfig(env);
const hasConsent = typeof window !== "undefined" ? getStoredConsent()?.choice === "all" : true;

if (!enabled) {
  console.info(
    "PostHog is disabled in development builds, so no events are sent. " +
      'Set VITE_PUBLIC_POSTHOG_DEV="true" and VITE_PUBLIC_POSTHOG_KEY to enable it locally.',
  );
} else if (!config) {
  console.error(
    "VITE_PUBLIC_POSTHOG_KEY or VITE_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, " +
      "this causes events to be silently missed. " +
      "This error stops appearing once VITE_PUBLIC_POSTHOG_KEY and VITE_PUBLIC_POSTHOG_HOST are configured",
  );
}

export const planningAnalytics = createAnalyticsClient({
  appName: "planning",
  apiKey: config?.token,
  apiHost: config?.host,
  enabled: Boolean(config) && hasConsent,
});

setGlobalAnalyticsClient(planningAnalytics);

if (typeof window !== "undefined") {
  window.addEventListener("hosanna:cookie-consent-change", () => {
    const consent = getStoredConsent();
    const ph = planningAnalytics.getPostHog();
    if (!ph) return;
    if (consent?.choice === "all") {
      ph.opt_in_capturing();
    } else {
      ph.opt_out_capturing();
    }
  });
}

export function track(event: string, properties?: Record<string, unknown>): void {
  planningAnalytics.trackCustom(event, properties);
}

export function identify(distinctId: string, properties?: Record<string, unknown>): void {
  planningAnalytics.identify(distinctId, properties);
}

export function captureException(error: unknown, properties?: Record<string, unknown>): void {
  planningAnalytics.captureException(error, properties);
}

export function reset(): void {
  planningAnalytics.reset();
}
