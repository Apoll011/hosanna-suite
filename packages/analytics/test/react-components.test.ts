// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AnalyticsErrorBoundary, AnalyticsProvider } from "../src/react.js";
import type { ReactElement } from "react";
import type { AnalyticsClient } from "../src/types.js";

function clientWithCapture(
  errors: Array<[unknown, Record<string, unknown> | undefined]>,
): AnalyticsClient {
  return {
    appName: "test",
    isReady: () => false,
    isEnabled: () => false,
    track: () => {},
    trackCustom: () => {},
    trackPageview: () => {},
    captureException: (error, properties) => errors.push([error, properties]),
    identify: () => {},
    reset: () => {},
    registerProperties: () => {},
    isFeatureEnabled: () => false,
    getFeatureFlag: () => undefined,
    getFeatureFlagPayload: () => undefined,
    reloadFeatureFlags: () => {},
    onFeatureFlags: () => () => {},
    getEarlyAccessFeatures: (callback) => callback([]),
    updateEarlyAccessFeatureEnrollment: () => {},
    getPostHog: () => undefined,
  };
}

describe("AnalyticsProvider", () => {
  it("returns a context provider element containing its client and children", () => {
    const errors: Array<[unknown, Record<string, unknown> | undefined]> = [];
    const client = clientWithCapture(errors);
    const child = { type: "div", props: { children: "child" } };
    const element = AnalyticsProvider({ client, children: child as never }) as ReactElement;
    assert.equal(element.props.value, client);
    assert.equal(element.props.children, child);
  });
});

describe("AnalyticsErrorBoundary", () => {
  it("starts by rendering children and produces a captured-error state", () => {
    const errors: Array<[unknown, Record<string, unknown> | undefined]> = [];
    const boundary = new AnalyticsErrorBoundary({
      client: clientWithCapture(errors),
      children: "content",
    });
    assert.equal(boundary.render(), "content");
    const error = new Error("boom");
    assert.deepEqual(AnalyticsErrorBoundary.getDerivedStateFromError(error), {
      hasError: true,
      error,
    });
  });

  it("renders a node fallback after an error is recorded", () => {
    const fallback = { type: "p", props: { children: "Try again" } };
    const boundary = new AnalyticsErrorBoundary({ fallback, children: "content" });
    boundary.state = { hasError: true, error: new Error("render failed") };
    assert.equal(boundary.render(), fallback);
  });

  it("calls fallback render functions with the error and reset callback", () => {
    const error = new Error("render failed");
    let received: Error | undefined;
    let reset: (() => void) | undefined;
    const boundary = new AnalyticsErrorBoundary({
      fallback: (value, resetFn) => {
        received = value;
        reset = resetFn;
        return `${value.message}: fallback`;
      },
      children: "content",
    });
    boundary.state = { hasError: true, error };
    assert.equal(boundary.render(), "render failed: fallback");
    assert.equal(received, error);
    assert.equal(typeof reset, "function");
  });

  it("captures component stack details when a client is supplied", () => {
    const errors: Array<[unknown, Record<string, unknown> | undefined]> = [];
    const error = new Error("child failed");
    const boundary = new AnalyticsErrorBoundary({
      client: clientWithCapture(errors),
      children: "content",
    });
    boundary.componentDidCatch(error, { componentStack: "\n at Child" });
    assert.deepEqual(errors, [[error, { componentStack: "\n at Child" }]]);
  });
});
