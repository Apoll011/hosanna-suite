// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createAppSettingsAccessor,
  defineAppSettingsScope,
  getAppSettings,
  getRegisteredAppSettingsScopes,
  isAppSettingsScopeRegistered,
  mergeAppSettingsMaps,
  mergePersonalSettingsPreservingApps,
  registerAppSettingsScope,
  updateAppSettings,
} from "../src/personal-settings/scopes.js";
import {
  getPersonalSettings,
  resetPersonalSettings,
  updatePersonalSettings,
} from "../src/personal-settings/store.js";
import {
  CROSS_APP_KEYS,
  DEFAULT_PERSONAL_SETTINGS,
  PERSONAL_SETTINGS_KEY,
  THEME_COOKIE,
} from "../src/personal-settings/types.js";

describe("personal settings constants", () => {
  it("defines shared keys and defaults consistently", () => {
    assert.equal(PERSONAL_SETTINGS_KEY, "personal-settings");
    assert.equal(THEME_COOKIE, "hosanna_color_scheme");
    assert.deepEqual(CROSS_APP_KEYS, ["theme", "language"]);
    assert.deepEqual(DEFAULT_PERSONAL_SETTINGS, {
      language: "auto",
      theme: "light",
      apps: {},
    });
    resetPersonalSettings();
    assert.equal(getPersonalSettings().language, "auto");
    assert.equal(getPersonalSettings().theme, "light");
  });
});

describe("app settings scope registry", () => {
  it("registers a scope idempotently and resolves defaults", () => {
    const scope = defineAppSettingsScope({
      id: "coverage.scope.registry",
      defaults: { density: "comfortable", visible: true },
    });
    registerAppSettingsScope(scope);
    registerAppSettingsScope(scope);
    assert.equal(isAppSettingsScopeRegistered(scope.id), true);
    assert.ok(getRegisteredAppSettingsScopes().some(({ id }) => id === scope.id));
    assert.deepEqual(getAppSettings(scope.id), { density: "comfortable", visible: true });
  });

  it("keeps snapshot identity stable until stored values change", () => {
    const scope = defineAppSettingsScope({
      id: "coverage.scope.snapshot",
      defaults: { mode: "day", count: 0 },
    });
    registerAppSettingsScope(scope);
    const first = getAppSettings(scope);
    assert.equal(getAppSettings(scope), first);
    updateAppSettings(scope, { count: 1 }, { sync: false });
    const second = getAppSettings(scope);
    assert.notEqual(second, first);
    assert.equal(getAppSettings(scope), second);
  });

  it("merges patches without dropping other scopes or unknown keys", () => {
    const scope = defineAppSettingsScope({
      id: "coverage.scope.merge",
      defaults: { enabled: false },
    });
    registerAppSettingsScope(scope);
    updatePersonalSettings({
      apps: { "coverage.scope.unknown": { retained: true } },
    });
    updateAppSettings(scope, { enabled: true }, { sync: false });
    const settings = updatePersonalSettings({});
    assert.deepEqual(settings.apps?.[scope.id], { enabled: true });
    assert.deepEqual(settings.apps?.["coverage.scope.unknown"], { retained: true });
  });

  it("migrates legacy root values and preserves values already in the scope", () => {
    const scope = defineAppSettingsScope({
      id: "coverage.scope.migration",
      defaults: { density: "comfortable", oldFlag: false },
      migrateFromRoot: (root) => ({
        ...(typeof root.density === "string" ? { density: root.density } : {}),
        ...(typeof root.oldFlag === "boolean" ? { oldFlag: root.oldFlag } : {}),
      }),
    });
    updatePersonalSettings({
      density: "compact",
      oldFlag: true,
      apps: {
        [scope.id]: { density: "spacious" },
        "coverage.scope.unknown": { retained: true },
      },
    } as never);
    registerAppSettingsScope(scope);
    const settings = updatePersonalSettings({});
    assert.deepEqual(settings.apps?.[scope.id], {
      density: "spacious",
      oldFlag: true,
    });
    assert.deepEqual(settings.apps?.["coverage.scope.unknown"], { retained: true });
    assert.equal("density" in settings, false);
    assert.equal("oldFlag" in settings, false);
  });
});

describe("personal settings map merges", () => {
  it("merges app scopes independently and lets the preferred values win", () => {
    assert.deepEqual(
      mergeAppSettingsMaps(
        { studio: { density: "comfortable", theme: "system" }, unknown: { enabled: true } },
        { studio: { density: "compact" }, auth: { language: "pt" } },
      ),
      {
        studio: { density: "compact", theme: "system" },
        unknown: { enabled: true },
        auth: { language: "pt" },
      },
    );
  });

  it("preserves unknown scopes when root preferences are patched", () => {
    const base = {
      theme: "dark" as const,
      language: "en" as const,
      apps: { future: { custom: 1 } },
    };
    assert.deepEqual(
      mergePersonalSettingsPreservingApps(base, {
        theme: "light",
        apps: { studio: { density: "compact" } },
      }),
      {
        theme: "light",
        language: "en",
        apps: { future: { custom: 1 }, studio: { density: "compact" } },
      },
    );
  });

  it("provides accessor methods and emits only changes for its scope", () => {
    const scope = defineAppSettingsScope({
      id: "coverage.scope.accessor",
      defaults: { color: "blue" },
    });
    registerAppSettingsScope(scope);
    const accessor = createAppSettingsAccessor(scope);
    let changes = 0;
    const unsubscribe = accessor.subscribe(() => {
      changes += 1;
    });
    accessor.setKey("color", "green");
    assert.equal(accessor.get().color, "green");
    accessor.set({ color: "red" });
    assert.equal(accessor.get().color, "red");
    unsubscribe();
    accessor.set({ color: "purple" });
    assert.equal(changes, 2);
  });
});
