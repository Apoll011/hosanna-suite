// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { posthog } from "posthog-js";
import {
  createAnalyticsClient,
  getGlobalAnalyticsClient,
  setGlobalAnalyticsClient,
} from "../src/client.js";
import {
  CONSENT_COOKIE_NAME,
  CONSENT_STORAGE_KEY,
  getStoredConsent,
  reopenCookieBanner,
  setStoredConsent,
} from "../src/consent.js";
import { detectRuntimeEnv, resolvePostHogConfig } from "../src/env.js";
import { formatError } from "../src/errors.js";
import { buildPostHogOptions } from "../src/options.js";

function withEnv<T>(vars: Record<string, string | undefined>, run: () => T): T {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(vars)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

describe("detectRuntimeEnv", () => {
  it("copies PostHog variables from process.env", () => {
    const env = withEnv(
      {
        NODE_ENV: "production",
        NEXT_PUBLIC_POSTHOG_KEY: "next-key",
        NEXT_PUBLIC_POSTHOG_HOST: "https://next.example",
        NEXT_PUBLIC_POSTHOG_DEV: "true",
        VITE_PUBLIC_POSTHOG_KEY: "vite-key",
        VITE_PUBLIC_POSTHOG_HOST: "https://vite.example",
        VITE_PUBLIC_POSTHOG_DEV: "false",
        POSTHOG_KEY: "generic-key",
        POSTHOG_HOST: "https://generic.example",
        POSTHOG_DEV: "true",
      },
      () => detectRuntimeEnv(),
    );
    assert.equal(env.NODE_ENV, "production");
    assert.equal(env.NEXT_PUBLIC_POSTHOG_KEY, "next-key");
    assert.equal(env.NEXT_PUBLIC_POSTHOG_HOST, "https://next.example");
    assert.equal(env.NEXT_PUBLIC_POSTHOG_DEV, "true");
    assert.equal(env.VITE_PUBLIC_POSTHOG_KEY, "vite-key");
    assert.equal(env.VITE_PUBLIC_POSTHOG_HOST, "https://vite.example");
    assert.equal(env.VITE_PUBLIC_POSTHOG_DEV, "false");
    assert.equal(env.POSTHOG_KEY, "generic-key");
    assert.equal(env.POSTHOG_HOST, "https://generic.example");
    assert.equal(env.POSTHOG_DEV, "true");
  });

  it("omits variables that are not set", () => {
    const env = withEnv(
      {
        NODE_ENV: undefined,
        NEXT_PUBLIC_POSTHOG_KEY: undefined,
        POSTHOG_KEY: undefined,
      },
      () => detectRuntimeEnv(),
    );
    assert.equal(env.NODE_ENV, undefined);
    assert.equal(env.NEXT_PUBLIC_POSTHOG_KEY, undefined);
    assert.equal(env.POSTHOG_KEY, undefined);
  });
});

describe("resolvePostHogConfig precedence", () => {
  it("prefers Vite, then Next, then generic variables", () => {
    const base = { PROD: true };
    assert.deepEqual(
      resolvePostHogConfig({
        ...base,
        VITE_PUBLIC_POSTHOG_KEY: "vite",
        VITE_PUBLIC_POSTHOG_HOST: "https://vite",
        NEXT_PUBLIC_POSTHOG_KEY: "next",
        NEXT_PUBLIC_POSTHOG_HOST: "https://next",
        POSTHOG_KEY: "generic",
        POSTHOG_HOST: "https://generic",
      }),
      { token: "vite", host: "https://vite" },
    );
    assert.deepEqual(
      resolvePostHogConfig({
        ...base,
        NEXT_PUBLIC_POSTHOG_KEY: "next",
        NEXT_PUBLIC_POSTHOG_HOST: "https://next",
        POSTHOG_KEY: "generic",
        POSTHOG_HOST: "https://generic",
      }),
      { token: "next", host: "https://next" },
    );
    assert.deepEqual(resolvePostHogConfig({ ...base, POSTHOG_KEY: "g", POSTHOG_HOST: "h/" }), {
      token: "g",
      host: "h",
    });
  });

  it("treats empty strings as missing", () => {
    assert.equal(
      resolvePostHogConfig({ PROD: true, VITE_PUBLIC_POSTHOG_KEY: "", POSTHOG_HOST: "h" }),
      null,
    );
    assert.equal(
      resolvePostHogConfig({ PROD: true, VITE_PUBLIC_POSTHOG_KEY: "k", POSTHOG_HOST: "" }),
      null,
    );
  });

  it("strips only one trailing slash", () => {
    assert.equal(
      resolvePostHogConfig({ PROD: true, POSTHOG_KEY: "k", POSTHOG_HOST: "https://h//" })?.host,
      "https://h/",
    );
  });

  it("enables analytics through any dev flag", () => {
    for (const env of [
      { VITE_PUBLIC_POSTHOG_DEV: "true" as const },
      { NEXT_PUBLIC_POSTHOG_DEV: true as const },
      { POSTHOG_DEV: "true" as const },
    ]) {
      assert.deepEqual(resolvePostHogConfig({ ...env, POSTHOG_KEY: "k", POSTHOG_HOST: "h" }), {
        token: "k",
        host: "h",
      });
    }
  });
});

describe("buildPostHogOptions overrides", () => {
  it("uses defaults when config omits every flag", () => {
    const options = buildPostHogOptions({ appName: "studio" });
    assert.equal(options.capture_pageview, false);
    assert.equal(options.capture_pageleave, true);
    assert.equal(options.autocapture, true);
    assert.equal(options.capture_dead_clicks, true);
    assert.equal(options.capture_performance, true);
    assert.equal(options.disable_session_recording, false);
    assert.deepEqual(options.capture_exceptions, {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: true,
    });
  });

  it("turns each feature off independently", () => {
    const options = buildPostHogOptions({
      appName: "studio",
      capturePageviews: true,
      capturePageleave: false,
      autocapture: false,
      captureDeadClicks: false,
      capturePerformance: false,
      disableSessionRecording: true,
      captureUnhandledErrors: false,
      captureUnhandledRejections: false,
      captureConsoleErrors: false,
    });
    assert.equal(options.capture_pageview, true);
    assert.equal(options.capture_pageleave, false);
    assert.equal(options.autocapture, false);
    assert.equal(options.capture_dead_clicks, false);
    assert.equal(options.capture_performance, false);
    assert.equal(options.disable_session_recording, true);
    assert.deepEqual(options.capture_exceptions, {
      capture_unhandled_errors: false,
      capture_unhandled_rejections: false,
      capture_console_errors: false,
    });
  });

  it("does not leak config keys into the PostHog options", () => {
    const options = buildPostHogOptions({ appName: "studio", apiKey: "secret", debug: true });
    assert.equal("apiKey" in options, false);
    assert.equal("appName" in options, false);
    assert.equal("debug" in options, false);
  });
});

describe("formatError awkward inputs", () => {
  it("formats string, number, boolean, null, and undefined errors", () => {
    assert.equal(formatError("boom").properties.message, "boom");
    assert.equal(formatError(42).properties.message, "42");
    assert.equal(formatError(0).properties.message, "0");
    assert.equal(formatError(false).properties.message, "false");
    assert.equal(formatError(null).properties.message, "null");
    assert.equal(formatError(undefined).properties.message, "undefined");
    assert.equal(formatError(Symbol("sym")).properties.message, "Symbol(sym)");
  });

  it("reads message, name, and digest from plain objects", () => {
    const { properties, errorInstance } = formatError({
      message: "plain failure",
      name: "PlainError",
      digest: "digest-1",
      context: { route: "/home" },
    });
    assert.equal(properties.message, "plain failure");
    assert.equal(properties.name, "PlainError");
    assert.equal(properties.digest, "digest-1");
    assert.deepEqual(properties.context, { route: "/home" });
    assert.equal(errorInstance.message, "plain failure");
  });

  it("keeps the message a string when the object message is not a string", () => {
    for (const message of [42, null, {}, ["a"]]) {
      const { properties } = formatError({ message, other: "kept" });
      assert.equal(typeof properties.message, "string");
      assert.equal(properties.message, "Unknown error");
      assert.equal(properties.other, "kept");
    }
  });

  it("keeps name and digest strings when the object values are not strings", () => {
    const { properties } = formatError({ message: "m", name: 7, digest: 9 });
    assert.equal(properties.name, undefined);
    assert.equal(properties.digest, undefined);
    assert.equal(properties.message, "m");
  });

  it("lets extra properties win only when the error does not provide them", () => {
    const { properties } = formatError(new Error("real"), { extra: 1, name: "Custom" });
    assert.equal(properties.message, "real");
    assert.equal(properties.name, "Error");
    assert.equal(properties.extra, 1);
  });

  it("keeps the original Error instance for stack-based capture", () => {
    const error = new Error("keep me");
    const formatted = formatError(error);
    assert.equal(formatted.errorInstance, error);
    assert.equal(formatted.properties.stack, error.stack);
  });
});

describe("analytics client with a stubbed PostHog", () => {
  it("wires every method to PostHog once initialized", () => {
    const originalWindow = globalThis.window;
    const calls: Array<[string, unknown[]]> = [];
    const original = {
      init: posthog.init,
      capture: posthog.capture,
      captureException: posthog.captureException,
      identify: posthog.identify,
      group: posthog.group,
      setPersonProperties: posthog.setPersonProperties,
      unsetPersonProperties: posthog.unsetPersonProperties,
      alias: posthog.alias,
      reset: posthog.reset,
      opt_in_capturing: posthog.opt_in_capturing,
      opt_out_capturing: posthog.opt_out_capturing,
      register: posthog.register,
      isFeatureEnabled: posthog.isFeatureEnabled,
      getFeatureFlag: posthog.getFeatureFlag,
      getFeatureFlagPayload: posthog.getFeatureFlagPayload,
      reloadFeatureFlags: posthog.reloadFeatureFlags,
      onFeatureFlags: posthog.onFeatureFlags,
      getEarlyAccessFeatures: posthog.getEarlyAccessFeatures,
      updateEarlyAccessFeatureEnrollment: posthog.updateEarlyAccessFeatureEnrollment,
    };
    const registered: Record<string, unknown>[] = [];
    const fakeInstance = {
      register: (value: Record<string, unknown>) => registered.push(value),
      reloadFeatureFlags: () => Promise.resolve(),
    };
    let loaded: ((instance: unknown) => void) | undefined;
    let unsubscribed = false;
    posthog.init = ((_key: string, options: { loaded?: (instance: unknown) => void }) => {
      loaded = options.loaded;
    }) as typeof posthog.init;
    posthog.capture = ((...args: unknown[]) =>
      calls.push(["capture", args])) as typeof posthog.capture;
    posthog.captureException = ((...args: unknown[]) =>
      calls.push(["captureException", args])) as typeof posthog.captureException;
    posthog.identify = ((...args: unknown[]) =>
      calls.push(["identify", args])) as typeof posthog.identify;
    posthog.group = ((...args: unknown[]) => calls.push(["group", args])) as typeof posthog.group;
    posthog.setPersonProperties = ((...args: unknown[]) =>
      calls.push(["setPersonProperties", args])) as typeof posthog.setPersonProperties;
    posthog.unsetPersonProperties = ((...args: unknown[]) =>
      calls.push(["unsetPersonProperties", args])) as typeof posthog.unsetPersonProperties;
    posthog.alias = ((...args: unknown[]) => calls.push(["alias", args])) as typeof posthog.alias;
    posthog.reset = (() => calls.push(["reset", []])) as typeof posthog.reset;
    posthog.opt_in_capturing = (() => calls.push(["optIn", []])) as typeof posthog.opt_in_capturing;
    posthog.opt_out_capturing = (() =>
      calls.push(["optOut", []])) as typeof posthog.opt_out_capturing;
    posthog.register = ((...args: unknown[]) =>
      calls.push(["register", args])) as typeof posthog.register;
    posthog.isFeatureEnabled = (() => true) as typeof posthog.isFeatureEnabled;
    posthog.getFeatureFlag = (() => "variant-a") as typeof posthog.getFeatureFlag;
    posthog.getFeatureFlagPayload = (() => ({
      payload: true,
    })) as typeof posthog.getFeatureFlagPayload;
    posthog.reloadFeatureFlags = (() => Promise.resolve()) as typeof posthog.reloadFeatureFlags;
    posthog.onFeatureFlags = (() => () => {
      unsubscribed = true;
    }) as typeof posthog.onFeatureFlags;
    posthog.getEarlyAccessFeatures = ((callback: (features: unknown[]) => void) =>
      callback([{ flagKey: "beta" }])) as typeof posthog.getEarlyAccessFeatures;
    posthog.updateEarlyAccessFeatureEnrollment = ((...args: unknown[]) =>
      calls.push(["enrollment", args])) as typeof posthog.updateEarlyAccessFeatureEnrollment;

    try {
      globalThis.window = {} as Window & typeof globalThis;
      const onLoaded: string[] = [];
      const client = createAnalyticsClient({
        appName: "studio",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
        defaultProperties: { build: "test" },
        onLoaded: (loadedClient) => onLoaded.push(loadedClient.appName),
      });
      assert.equal(client.isReady(), true);
      assert.equal(client.isEnabled(), true);
      loaded?.(fakeInstance as never);

      assert.deepEqual(registered, [{ app: "studio", build: "test" }]);
      assert.deepEqual(onLoaded, ["studio"]);

      client.track("logout");
      client.trackCustom("custom-event", { a: 1 });
      client.trackPageview();
      client.trackPageview("/songs", { extra: true });
      client.captureException("boom", { where: "client" });
      client.identify("user-1", { plan: "free" }, { initial: true });
      client.group("organization", "org-1", { name: "Grace" });
      client.setPersonProperties({ roles: ["owner"] }, { first_seen: "x" });
      client.unsetPersonProperties(["old_role"]);
      client.alias("alias-1", "user-1");
      client.registerProperties({ org: "org-1" });
      client.reset();
      client.optInCapturing();
      client.optOutCapturing();
      assert.equal(client.isFeatureEnabled("flag"), true);
      assert.equal(client.getFeatureFlag("flag"), "variant-a");
      assert.deepEqual(client.getFeatureFlagPayload("flag"), { payload: true });
      assert.ok(client.getPostHog());
      void client.reloadFeatureFlags();
      const unsubscribe = client.onFeatureFlags(() => {});
      unsubscribe();
      assert.equal(unsubscribed, true);
      const features: unknown[] = [];
      client.getEarlyAccessFeatures((items) => features.push(...items));
      assert.deepEqual(features, [{ flagKey: "beta" }]);
      client.updateEarlyAccessFeatureEnrollment("beta", true);

      assert.deepEqual(calls[0], ["capture", ["logout", undefined]]);
      assert.deepEqual(calls[1], ["capture", ["custom-event", { a: 1 }]]);
      assert.deepEqual(calls[2], ["capture", ["$pageview", {}]]);
      assert.deepEqual(calls[3], [
        "capture",
        ["$pageview", { $current_url: "/songs", extra: true }],
      ]);
      assert.equal(calls[4]?.[0], "captureException");
      assert.deepEqual(calls[5], ["identify", ["user-1", { plan: "free" }, { initial: true }]]);
      assert.deepEqual(calls[6], ["group", ["organization", "org-1", { name: "Grace" }]]);
      assert.deepEqual(calls[7], [
        "setPersonProperties",
        [{ roles: ["owner"] }, { first_seen: "x" }],
      ]);
      assert.deepEqual(calls[8], ["unsetPersonProperties", [["old_role"]]]);
      assert.deepEqual(calls[9], ["alias", ["alias-1", "user-1"]]);
      assert.deepEqual(calls[10], ["register", [{ org: "org-1" }]]);
      assert.deepEqual(calls[11], ["reset", []]);
      assert.deepEqual(calls[12], ["optIn", []]);
      assert.deepEqual(calls[13], ["optOut", []]);
      assert.deepEqual(calls[14], ["enrollment", ["beta", true]]);
    } finally {
      globalThis.window = originalWindow;
      posthog.init = original.init;
      posthog.capture = original.capture;
      posthog.captureException = original.captureException;
      posthog.identify = original.identify;
      posthog.group = original.group;
      posthog.setPersonProperties = original.setPersonProperties;
      posthog.unsetPersonProperties = original.unsetPersonProperties;
      posthog.alias = original.alias;
      posthog.reset = original.reset;
      posthog.opt_in_capturing = original.opt_in_capturing;
      posthog.opt_out_capturing = original.opt_out_capturing;
      posthog.register = original.register;
      posthog.isFeatureEnabled = original.isFeatureEnabled;
      posthog.getFeatureFlag = original.getFeatureFlag;
      posthog.getFeatureFlagPayload = original.getFeatureFlagPayload;
      posthog.reloadFeatureFlags = original.reloadFeatureFlags;
      posthog.onFeatureFlags = original.onFeatureFlags;
      posthog.getEarlyAccessFeatures = original.getEarlyAccessFeatures;
      posthog.updateEarlyAccessFeatureEnrollment = original.updateEarlyAccessFeatureEnrollment;
    }
  });

  it("defers initialization and identity until consent is granted", () => {
    const originalWindow = globalThis.window;
    const original = {
      init: posthog.init,
      identify: posthog.identify,
      group: posthog.group,
      register: posthog.register,
      opt_in_capturing: posthog.opt_in_capturing,
      opt_out_capturing: posthog.opt_out_capturing,
    };
    const calls: Array<[string, unknown[]]> = [];
    posthog.init = ((...args: unknown[]) => calls.push(["init", args])) as typeof posthog.init;
    posthog.identify = ((...args: unknown[]) =>
      calls.push(["identify", args])) as typeof posthog.identify;
    posthog.group = ((...args: unknown[]) => calls.push(["group", args])) as typeof posthog.group;
    posthog.register = ((...args: unknown[]) =>
      calls.push(["register", args])) as typeof posthog.register;
    posthog.opt_in_capturing = (() => calls.push(["optIn", []])) as typeof posthog.opt_in_capturing;
    posthog.opt_out_capturing = (() =>
      calls.push(["optOut", []])) as typeof posthog.opt_out_capturing;
    try {
      globalThis.window = {} as Window & typeof globalThis;
      const client = createAnalyticsClient({
        appName: "consent",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
        consentGranted: false,
      });
      assert.equal(client.isReady(), false);
      assert.equal(client.isEnabled(), true);
      assert.equal(calls.length, 0);

      client.identify("user-1", { roles: ["owner"] }, { first_seen: "x" });
      client.group("organization", "org-1", { name: "Grace" });
      client.registerProperties({ build: "test" });
      assert.equal(calls.length, 0);

      client.optInCapturing();
      assert.equal(client.isReady(), true);
      assert.equal(calls[0]?.[0], "init");
      assert.equal(calls[0]?.[1]?.[0], "key");
      assert.deepEqual(calls.slice(1), [
        ["optIn", []],
        ["identify", ["user-1", { roles: ["owner"] }, { first_seen: "x" }]],
        ["group", ["organization", "org-1", { name: "Grace" }]],
        ["register", [{ build: "test" }]],
      ]);

      const optedOut = createAnalyticsClient({
        appName: "consent-out",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
        consentGranted: false,
      });
      calls.length = 0;
      optedOut.identify("user-2", { email: "ignored@example.com" });
      optedOut.optOutCapturing();
      optedOut.optInCapturing();
      assert.deepEqual(
        calls.map(([name]) => name),
        ["init", "optIn"],
      );
    } finally {
      globalThis.window = originalWindow;
      posthog.init = original.init;
      posthog.identify = original.identify;
      posthog.group = original.group;
      posthog.register = original.register;
      posthog.opt_in_capturing = original.opt_in_capturing;
      posthog.opt_out_capturing = original.opt_out_capturing;
    }
  });

  it("falls back safely when PostHog accessors throw", () => {
    const originalWindow = globalThis.window;
    const original = {
      init: posthog.init,
      isFeatureEnabled: posthog.isFeatureEnabled,
      getFeatureFlag: posthog.getFeatureFlag,
      getFeatureFlagPayload: posthog.getFeatureFlagPayload,
      onFeatureFlags: posthog.onFeatureFlags,
      getEarlyAccessFeatures: posthog.getEarlyAccessFeatures,
    };
    posthog.init = ((_key: string, options: { loaded?: () => void }) => {
      options.loaded?.();
    }) as typeof posthog.init;
    posthog.isFeatureEnabled = (() => {
      throw new Error("flags down");
    }) as typeof posthog.isFeatureEnabled;
    posthog.getFeatureFlag = (() => {
      throw new Error("flags down");
    }) as typeof posthog.getFeatureFlag;
    posthog.getFeatureFlagPayload = (() => {
      throw new Error("flags down");
    }) as typeof posthog.getFeatureFlagPayload;
    posthog.onFeatureFlags = (() => {
      throw new Error("flags down");
    }) as typeof posthog.onFeatureFlags;
    posthog.getEarlyAccessFeatures = (() => {
      throw new Error("flags down");
    }) as typeof posthog.getEarlyAccessFeatures;
    try {
      globalThis.window = {} as Window & typeof globalThis;
      const client = createAnalyticsClient({
        appName: "studio",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
      });
      assert.equal(client.isFeatureEnabled("flag"), false);
      assert.equal(client.getFeatureFlag("flag"), undefined);
      assert.equal(client.getFeatureFlagPayload("flag"), undefined);
      assert.equal(typeof client.onFeatureFlags(() => {}), "function");
      const features: unknown[] = [];
      client.getEarlyAccessFeatures((items) => features.push(...items));
      assert.deepEqual(features, []);
    } finally {
      globalThis.window = originalWindow;
      posthog.init = original.init;
      posthog.isFeatureEnabled = original.isFeatureEnabled;
      posthog.getFeatureFlag = original.getFeatureFlag;
      posthog.getFeatureFlagPayload = original.getFeatureFlagPayload;
      posthog.onFeatureFlags = original.onFeatureFlags;
      posthog.getEarlyAccessFeatures = original.getEarlyAccessFeatures;
    }
  });

  it("reports inactive telemetry in debug mode without a browser", () => {
    const messages: unknown[][] = [];
    const originalInfo = console.info;
    console.info = (...args: unknown[]) => messages.push(args);
    try {
      const client = createAnalyticsClient({
        appName: "studio",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
        debug: true,
      });
      assert.equal(client.isReady(), false);
      assert.equal(messages.length, 1);
      assert.match(String(messages[0]?.[0]), /Telemetry is inactive/);
    } finally {
      console.info = originalInfo;
    }
  });

  it("keeps all client methods safe when PostHog methods throw", () => {
    const originalWindow = globalThis.window;
    const original = {
      init: posthog.init,
      capture: posthog.capture,
      captureException: posthog.captureException,
      identify: posthog.identify,
      group: posthog.group,
      setPersonProperties: posthog.setPersonProperties,
      unsetPersonProperties: posthog.unsetPersonProperties,
      alias: posthog.alias,
      reset: posthog.reset,
      opt_in_capturing: posthog.opt_in_capturing,
      opt_out_capturing: posthog.opt_out_capturing,
      register: posthog.register,
      isFeatureEnabled: posthog.isFeatureEnabled,
      getFeatureFlag: posthog.getFeatureFlag,
      getFeatureFlagPayload: posthog.getFeatureFlagPayload,
      reloadFeatureFlags: posthog.reloadFeatureFlags,
      onFeatureFlags: posthog.onFeatureFlags,
      getEarlyAccessFeatures: posthog.getEarlyAccessFeatures,
      updateEarlyAccessFeatureEnrollment: posthog.updateEarlyAccessFeatureEnrollment,
    };
    const warnings: unknown[][] = [];
    const originalWarn = console.warn;
    const fail = () => {
      throw new Error("sdk failure");
    };
    posthog.init = (() => {}) as typeof posthog.init;
    posthog.capture = fail as typeof posthog.capture;
    posthog.captureException = fail as typeof posthog.captureException;
    posthog.identify = fail as typeof posthog.identify;
    posthog.group = fail as typeof posthog.group;
    posthog.setPersonProperties = fail as typeof posthog.setPersonProperties;
    posthog.unsetPersonProperties = fail as typeof posthog.unsetPersonProperties;
    posthog.alias = fail as typeof posthog.alias;
    posthog.reset = fail as typeof posthog.reset;
    posthog.opt_in_capturing = fail as typeof posthog.opt_in_capturing;
    posthog.opt_out_capturing = fail as typeof posthog.opt_out_capturing;
    posthog.register = fail as typeof posthog.register;
    posthog.isFeatureEnabled = fail as typeof posthog.isFeatureEnabled;
    posthog.getFeatureFlag = fail as typeof posthog.getFeatureFlag;
    posthog.getFeatureFlagPayload = fail as typeof posthog.getFeatureFlagPayload;
    posthog.reloadFeatureFlags = fail as typeof posthog.reloadFeatureFlags;
    posthog.onFeatureFlags = fail as typeof posthog.onFeatureFlags;
    posthog.getEarlyAccessFeatures = fail as typeof posthog.getEarlyAccessFeatures;
    posthog.updateEarlyAccessFeatureEnrollment =
      fail as typeof posthog.updateEarlyAccessFeatureEnrollment;
    console.warn = (...args: unknown[]) => warnings.push(args);
    try {
      globalThis.window = {} as Window & typeof globalThis;
      const client = createAnalyticsClient({
        appName: "failure-test",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
        debug: true,
      });
      assert.equal(client.isReady(), true);
      assert.doesNotThrow(() => {
        client.track("event");
        client.trackCustom("custom");
        client.trackPageview();
        client.captureException(new Error("error"));
        client.identify("user");
        client.group("organization", "org");
        client.setPersonProperties({ roles: ["owner"] });
        client.unsetPersonProperties("roles");
        client.alias("alias", "user");
        client.reset();
        client.optInCapturing();
        client.optOutCapturing();
        client.registerProperties({ property: true });
        client.reloadFeatureFlags();
        client.onFeatureFlags(() => {});
        client.updateEarlyAccessFeatureEnrollment("flag", true);
      });
      assert.equal(client.isFeatureEnabled("flag"), false);
      assert.equal(client.getFeatureFlag("flag"), undefined);
      assert.equal(client.getFeatureFlagPayload("flag"), undefined);
      const features: unknown[] = [];
      client.getEarlyAccessFeatures((items) => features.push(...items));
      assert.deepEqual(features, []);
      assert.equal(warnings.length, 13);
    } finally {
      globalThis.window = originalWindow;
      console.warn = originalWarn;
      posthog.init = original.init;
      posthog.capture = original.capture;
      posthog.captureException = original.captureException;
      posthog.identify = original.identify;
      posthog.group = original.group;
      posthog.setPersonProperties = original.setPersonProperties;
      posthog.unsetPersonProperties = original.unsetPersonProperties;
      posthog.alias = original.alias;
      posthog.reset = original.reset;
      posthog.opt_in_capturing = original.opt_in_capturing;
      posthog.opt_out_capturing = original.opt_out_capturing;
      posthog.register = original.register;
      posthog.isFeatureEnabled = original.isFeatureEnabled;
      posthog.getFeatureFlag = original.getFeatureFlag;
      posthog.getFeatureFlagPayload = original.getFeatureFlagPayload;
      posthog.reloadFeatureFlags = original.reloadFeatureFlags;
      posthog.onFeatureFlags = original.onFeatureFlags;
      posthog.getEarlyAccessFeatures = original.getEarlyAccessFeatures;
      posthog.updateEarlyAccessFeatureEnrollment = original.updateEarlyAccessFeatureEnrollment;
    }
  });

  it("leaves the client disabled when PostHog initialization throws", () => {
    const originalWindow = globalThis.window;
    const originalInit = posthog.init;
    const originalError = console.error;
    const errors: unknown[][] = [];
    posthog.init = (() => {
      throw new Error("init failed");
    }) as typeof posthog.init;
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      globalThis.window = {} as Window & typeof globalThis;
      const client = createAnalyticsClient({
        appName: "init-failure",
        enabled: true,
        apiKey: "key",
        apiHost: "https://posthog.example",
        debug: true,
      });
      assert.equal(client.isReady(), false);
      assert.equal(client.getPostHog(), undefined);
      assert.equal(client.isFeatureEnabled("flag"), false);
      const features: unknown[] = [];
      client.getEarlyAccessFeatures((items) => features.push(...items));
      assert.deepEqual(features, []);
      assert.equal(errors.length, 1);
    } finally {
      globalThis.window = originalWindow;
      console.error = originalError;
      posthog.init = originalInit;
    }
  });
});

describe("global analytics client", () => {
  it("stores and clears the global client", () => {
    const client = createAnalyticsClient({ appName: "global" });
    try {
      setGlobalAnalyticsClient(client);
      assert.equal(getGlobalAnalyticsClient(), client);
    } finally {
      setGlobalAnalyticsClient(null);
    }
    assert.equal(getGlobalAnalyticsClient(), null);
  });
});

describe("consent persistence with fake browser globals", () => {
  function installBrowser(hostname: string) {
    const store = new Map<string, string>();
    let cookie = "";
    const events: string[] = [];
    const fakeDocument = {
      get cookie() {
        return cookie;
      },
      set cookie(value: string) {
        cookie = `${cookie ? `${cookie}; ` : ""}${value}`;
      },
    };
    const fakeWindow = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
      dispatchEvent: (event: { type: string }) => events.push(event.type),
    };
    const previous = {
      window: globalThis.window,
      document: globalThis.document,
      location: globalThis.location,
    };
    globalThis.window = fakeWindow as unknown as Window & typeof globalThis;
    globalThis.document = fakeDocument as unknown as Document;
    globalThis.location = { hostname } as Location;
    return {
      store,
      events,
      cookie: () => cookie,
      restore() {
        globalThis.window = previous.window;
        globalThis.document = previous.document;
        globalThis.location = previous.location;
      },
    };
  }

  it("writes a host-scoped cookie and localStorage record", () => {
    const browser = installBrowser("studio.hosanna.live");
    try {
      const record = setStoredConsent("all");
      assert.equal(record.choice, "all");
      assert.ok(record.timestamp > 0);
      assert.match(browser.cookie(), /^hosanna_cookie_consent=all; Path=\/; Max-Age=31536000/);
      assert.match(browser.cookie(), /Domain=\.hosanna\.live/);
      assert.equal(browser.events.includes("hosanna:cookie-consent-change"), true);
      assert.deepEqual(JSON.parse(browser.store.get(CONSENT_STORAGE_KEY)!), record);
      assert.deepEqual(getStoredConsent(), { choice: "all", timestamp: 0 });
    } finally {
      browser.restore();
    }
  });

  it("omits the domain on other hosts and decodes cookie values", () => {
    const browser = installBrowser("localhost");
    try {
      setStoredConsent("essential");
      assert.equal(browser.cookie().includes("Domain="), false);
      assert.deepEqual(getStoredConsent(), { choice: "essential", timestamp: 0 });
      browser.store.set(CONSENT_STORAGE_KEY, JSON.stringify({ choice: "all", timestamp: 12 }));
      assert.deepEqual(getStoredConsent(), { choice: "essential", timestamp: 0 });
    } finally {
      browser.restore();
    }
  });

  it("falls back to a valid localStorage record without a cookie", () => {
    const browser = installBrowser("localhost");
    try {
      browser.store.set(CONSENT_STORAGE_KEY, JSON.stringify({ choice: "essential", timestamp: 7 }));
      assert.deepEqual(getStoredConsent(), { choice: "essential", timestamp: 7 });
    } finally {
      browser.restore();
    }
  });

  it("ignores malformed, incomplete, and unknown storage records", () => {
    const browser = installBrowser("localhost");
    try {
      for (const raw of [
        "{",
        "null",
        "{}",
        JSON.stringify({ choice: "ads", timestamp: 1 }),
        JSON.stringify({ choice: "all", timestamp: "1" }),
        JSON.stringify({ choice: "all" }),
      ]) {
        browser.store.set(CONSENT_STORAGE_KEY, raw);
        assert.equal(getStoredConsent(), null, raw);
      }
    } finally {
      browser.restore();
    }
  });

  it("ignores unknown cookie values and invalid percent encoding", () => {
    const browser = installBrowser("localhost");
    try {
      browser.store.set(CONSENT_STORAGE_KEY, JSON.stringify({ choice: "all", timestamp: 1 }));
      for (const raw of ["ads", "%E0%A4%A", ""]) {
        (globalThis.document as unknown as { cookie: string }).cookie =
          `${CONSENT_COOKIE_NAME}=${raw}`;
        assert.deepEqual(getStoredConsent(), { choice: "all", timestamp: 1 }, raw);
      }
    } finally {
      browser.restore();
    }
  });

  it("survives blocked cookies and storage", () => {
    const browser = installBrowser("hosanna.live");
    try {
      const blocked = {
        get cookie(): string {
          throw new Error("blocked");
        },
        set cookie(_value: string) {
          throw new Error("blocked");
        },
      };
      globalThis.document = blocked as unknown as Document;
      browser.store.set(CONSENT_STORAGE_KEY, JSON.stringify({ choice: "all", timestamp: 1 }));
      globalThis.window.localStorage.setItem = () => {
        throw new Error("storage blocked");
      };
      const record = setStoredConsent("essential");
      assert.equal(record.choice, "essential");
      assert.deepEqual(getStoredConsent(), { choice: "all", timestamp: 1 });
    } finally {
      browser.restore();
    }
  });

  it("does nothing outside a browser", () => {
    const previousWindow = globalThis.window;
    const previousDocument = globalThis.document;
    globalThis.window = undefined as unknown as Window & typeof globalThis;
    globalThis.document = undefined as unknown as Document;
    try {
      assert.equal(getStoredConsent(), null);
      assert.equal(setStoredConsent("all").choice, "all");
      assert.doesNotThrow(reopenCookieBanner);
    } finally {
      globalThis.window = previousWindow;
      globalThis.document = previousDocument;
    }
  });
});
