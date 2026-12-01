// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  captureException,
  getSaasAnalytics,
  identify,
  initAnalytics,
  optOutAnalytics,
  reset,
  syncAnalyticsWithConsent,
  track,
  trackPageview,
} from "../src/lib/analytics.js";

describe("SaaS analytics during server rendering", () => {
  it("does not initialize browser analytics without window or consent", () => {
    const originalWindow = globalThis.window;
    globalThis.window = undefined as unknown as Window & typeof globalThis;
    try {
      assert.equal(initAnalytics(), null);
      assert.doesNotThrow(optOutAnalytics);
      assert.doesNotThrow(syncAnalyticsWithConsent);

      const first = getSaasAnalytics();
      const second = getSaasAnalytics();
      assert.equal(first, second);
      assert.equal(first.appName, "saas");
      assert.equal(first.isEnabled(), false);
      assert.equal(first.isReady(), false);
      assert.equal(first.getPostHog(), undefined);

      assert.doesNotThrow(() => {
        track("server-render", { route: "/" });
        trackPageview("/");
        captureException(new Error("server-render"));
        identify("user");
        reset();
      });
    } finally {
      globalThis.window = originalWindow;
    }
  });
});
