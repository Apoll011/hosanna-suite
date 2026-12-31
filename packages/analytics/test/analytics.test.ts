// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AUTH_EVENT_NAMES,
  PLANNING_EVENT_NAMES,
  POSTHOG_EVENT_NAMES,
  POSTHOG_INIT_OPTIONS,
  STUDIO_EVENT_NAMES,
  buildOrganizationProperties,
  buildPersonProperties,
  buildPostHogOptions,
  createAnalyticsClient,
  formatError,
  identifyUserWithOrganization,
  isAnalyticsEnabled,
  normalizeAnalyticsRoles,
  resolvePostHogConfig,
} from "../src/index";

describe("isAnalyticsEnabled", () => {
  it("is false in dev without opt-in env flags", () => {
    assert.equal(isAnalyticsEnabled({ PROD: false, VITE_PUBLIC_POSTHOG_DEV: undefined }), false);
    assert.equal(
      isAnalyticsEnabled({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_DEV: undefined }),
      false,
    );
  });

  it("is true in production", () => {
    assert.equal(isAnalyticsEnabled({ PROD: true }), true);
    assert.equal(isAnalyticsEnabled({ NODE_ENV: "production" }), true);
  });

  it("is true in dev when VITE_PUBLIC_POSTHOG_DEV is set", () => {
    assert.equal(isAnalyticsEnabled({ PROD: false, VITE_PUBLIC_POSTHOG_DEV: "true" }), true);
    assert.equal(isAnalyticsEnabled({ PROD: false, VITE_PUBLIC_POSTHOG_DEV: true }), true);
  });

  it("is true in dev when NEXT_PUBLIC_POSTHOG_DEV is set", () => {
    assert.equal(
      isAnalyticsEnabled({ NODE_ENV: "development", NEXT_PUBLIC_POSTHOG_DEV: "true" }),
      true,
    );
  });

  it("is true when generic POSTHOG_DEV is set", () => {
    assert.equal(isAnalyticsEnabled({ POSTHOG_DEV: "true" }), true);
  });
});

describe("resolvePostHogConfig", () => {
  it("returns null when analytics is disabled", () => {
    assert.equal(
      resolvePostHogConfig({
        PROD: false,
        VITE_PUBLIC_POSTHOG_KEY: "k",
        VITE_PUBLIC_POSTHOG_HOST: "h",
      }),
      null,
    );
  });

  it("returns null when the key is missing", () => {
    assert.equal(resolvePostHogConfig({ PROD: true, VITE_PUBLIC_POSTHOG_HOST: "h" }), null);
    assert.equal(
      resolvePostHogConfig({ NODE_ENV: "production", NEXT_PUBLIC_POSTHOG_HOST: "h" }),
      null,
    );
  });

  it("returns null when the host is missing", () => {
    assert.equal(resolvePostHogConfig({ PROD: true, VITE_PUBLIC_POSTHOG_KEY: "k" }), null);
  });

  it("returns { token, host } from Vite env", () => {
    assert.deepEqual(
      resolvePostHogConfig({
        PROD: true,
        VITE_PUBLIC_POSTHOG_KEY: "k",
        VITE_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com/",
      }),
      { token: "k", host: "https://eu.i.posthog.com" },
    );
  });

  it("returns { token, host } from Next.js env", () => {
    assert.deepEqual(
      resolvePostHogConfig({
        NODE_ENV: "production",
        NEXT_PUBLIC_POSTHOG_KEY: "next-key",
        NEXT_PUBLIC_POSTHOG_HOST: "https://us.i.posthog.com",
      }),
      { token: "next-key", host: "https://us.i.posthog.com" },
    );
  });
});

describe("POSTHOG_INIT_OPTIONS & buildPostHogOptions", () => {
  it("enables session recording by default", () => {
    assert.equal(POSTHOG_INIT_OPTIONS.disable_session_recording, false);
    const built = buildPostHogOptions({ appName: "studio" });
    assert.equal(built.disable_session_recording, false);
  });

  it("allows session recording to be disabled per app", () => {
    const built = buildPostHogOptions({ appName: "studio", disableSessionRecording: true });
    assert.equal(built.disable_session_recording, true);
  });

  it("enables error, performance, and dead click capture", () => {
    assert.equal(POSTHOG_INIT_OPTIONS.capture_pageview, false);
    assert.equal(POSTHOG_INIT_OPTIONS.capture_pageleave, true);
    assert.equal(POSTHOG_INIT_OPTIONS.autocapture, true);
    assert.equal(POSTHOG_INIT_OPTIONS.capture_dead_clicks, true);
    assert.equal(POSTHOG_INIT_OPTIONS.capture_performance, true);
    assert.deepEqual(POSTHOG_INIT_OPTIONS.capture_exceptions, {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: true,
    });
  });
});

describe("formatError", () => {
  it("formats Error instance", () => {
    const error = new Error("Failed to load");
    const { properties } = formatError(error, { extra: 123 });
    assert.equal(properties.message, "Failed to load");
    assert.equal(properties.name, "Error");
    assert.equal(properties.extra, 123);
  });

  it("extracts error digest when present", () => {
    const error = Object.assign(new Error("Next error"), { digest: "NEXT_DIGEST_99" });
    const { properties } = formatError(error);
    assert.equal(properties.digest, "NEXT_DIGEST_99");
  });

  it("formats string errors", () => {
    const { errorInstance, properties } = formatError("network timeout");
    assert.equal(errorInstance.message, "network timeout");
    assert.equal(properties.message, "network timeout");
  });
});

describe("createAnalyticsClient", () => {
  it("creates a safe client when disabled", () => {
    const client = createAnalyticsClient({
      appName: "test",
      enabled: false,
    });

    assert.equal(client.appName, "test");
    assert.equal(client.isEnabled(), false);
    assert.equal(client.isReady(), false);
    assert.equal(client.isFeatureEnabled("any-flag"), false);
    assert.equal(client.getFeatureFlag("any-flag"), undefined);

    // Calling tracking functions does not throw
    assert.doesNotThrow(() => {
      client.track("logout", {});
      client.trackPageview("/home");
      client.captureException(new Error("silent error"));
      client.identify("u123");
      client.group("organization", "org-1");
      client.setPersonProperties({ roles: ["owner"] });
      client.unsetPersonProperties("roles");
      client.alias("alias-1", "u123");
      client.reset();
      client.optInCapturing();
      client.optOutCapturing();
    });
  });
});

describe("Event Catalogs", () => {
  it("contains the full Studio 55-event catalog", () => {
    assert.equal(STUDIO_EVENT_NAMES.length, 55);
    assert.deepEqual(POSTHOG_EVENT_NAMES, STUDIO_EVENT_NAMES);

    const set = new Set(STUDIO_EVENT_NAMES);
    assert.equal(set.size, 55);
    assert.ok(set.has("explorer_open_mode_changed"));
    assert.ok(set.has("song_opened"));
    assert.ok(set.has("collection_opened"));
    assert.ok(set.has("trash_item_restored"));
    for (const name of STUDIO_EVENT_NAMES) {
      assert.match(name, /^[a-z0-9]+(_[a-z0-9]+)*$/);
    }
  });

  it("contains valid snake_case Auth events", () => {
    assert.ok(AUTH_EVENT_NAMES.length > 10);
    const set = new Set(AUTH_EVENT_NAMES);
    assert.equal(set.size, AUTH_EVENT_NAMES.length);
    for (const name of AUTH_EVENT_NAMES) {
      assert.match(name, /^[a-z0-9]+(_[a-z0-9]+)*$/);
    }
  });

  it("contains valid snake_case Planning events", () => {
    assert.ok(PLANNING_EVENT_NAMES.length > 30);
    const set = new Set(PLANNING_EVENT_NAMES);
    assert.equal(set.size, PLANNING_EVENT_NAMES.length);
    assert.ok(set.has("service_published"));
    assert.ok(set.has("event_created"));
    assert.ok(set.has("settings_tab_changed"));
    for (const name of PLANNING_EVENT_NAMES) {
      assert.match(name, /^[a-z0-9]+(_[a-z0-9]+)*$/);
    }
  });
});

describe("identity properties", () => {
  it("normalizes comma-separated, duplicate, and fallback roles", () => {
    assert.deepEqual(normalizeAnalyticsRoles(["owner, admin", "admin", "editor"]), [
      "owner",
      "admin",
      "editor",
    ]);
    assert.deepEqual(normalizeAnalyticsRoles([], "owner,member"), ["owner", "member"]);
    assert.deepEqual(normalizeAnalyticsRoles(undefined, undefined), []);
  });

  it("builds rich person properties including every role and org context", () => {
    const properties = buildPersonProperties(
      {
        name: "Ana",
        email: "ana@example.com",
        image: "https://cdn.example/ana.png",
        emailVerified: true,
        twoFactorEnabled: true,
        createdAt: "2026-01-02T03:04:05.000Z",
        roles: ["owner", "admin"],
      },
      {
        organization: {
          id: "org-1",
          name: "Grace Church",
          slug: "grace",
          logo: "https://cdn.example/logo.png",
        },
      },
    );
    assert.equal(properties.name, "Ana");
    assert.equal(properties.email, "ana@example.com");
    assert.equal(properties.image, "https://cdn.example/ana.png");
    assert.equal(properties.email_verified, true);
    assert.equal(properties.two_factor_enabled, true);
    assert.equal(properties.created_at, "2026-01-02T03:04:05.000Z");
    assert.deepEqual(properties.roles, ["owner", "admin"]);
    assert.equal(properties.role, "owner");
    assert.equal(properties.role_count, 2);
    assert.equal(properties.organization_id, "org-1");
    assert.equal(properties.organization_name, "Grace Church");
    assert.equal(properties.organization_slug, "grace");
    assert.equal(properties.organization_logo, "https://cdn.example/logo.png");
  });

  it("builds organization properties from metadata, members, and teams", () => {
    const properties = buildOrganizationProperties({
      id: "org-1",
      name: "Grace Church",
      slug: "grace",
      logo: "https://cdn.example/logo.png",
      createdAt: "2025-06-01T00:00:00.000Z",
      members: [{ id: "m1" }, { id: "m2" }],
      teams: [{ name: "Worship" }, { name: "Media" }],
      metadata: JSON.stringify({
        description: "Sunday services",
        shortName: "Grace",
        settings: {
          general: { locale: "pt-PT", timezone: "Europe/Lisbon", weekStartsOn: 1 },
        },
      }),
    });
    assert.equal(properties.name, "Grace Church");
    assert.equal(properties.slug, "grace");
    assert.equal(properties.logo, "https://cdn.example/logo.png");
    assert.equal(properties.created_at, "2025-06-01T00:00:00.000Z");
    assert.equal(properties.member_count, 2);
    assert.equal(properties.team_count, 2);
    assert.deepEqual(properties.teams, ["Worship", "Media"]);
    assert.equal(properties.description, "Sunday services");
    assert.equal(properties.short_name, "Grace");
    assert.equal(properties.locale, "pt-PT");
    assert.equal(properties.timezone, "Europe/Lisbon");
    assert.equal(properties.week_starts_on, 1);
  });

  it("identifies a user and groups their organization in one call", () => {
    const calls: unknown[][] = [];
    identifyUserWithOrganization(
      {
        identify: (...args) => calls.push(["identify", ...args]),
        group: (...args) => calls.push(["group", ...args]),
      },
      "user-1",
      { name: "Ana", roles: ["owner", "editor"] },
      { organization: { id: "org-1", name: "Grace Church" } },
    );
    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.[0], "identify");
    assert.equal(calls[0]?.[1], "user-1");
    assert.deepEqual((calls[0]?.[2] as Record<string, unknown>).roles, ["owner", "editor"]);
    assert.equal(calls[1]?.[0], "group");
    assert.deepEqual(calls[1]?.slice(1), ["organization", "org-1", { name: "Grace Church" }]);
  });
});
