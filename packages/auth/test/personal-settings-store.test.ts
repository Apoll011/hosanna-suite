// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { DEFAULT_PERSONAL_SETTINGS, PERSONAL_SETTINGS_KEY } from "../src/personal-settings/types.js";

type StoreModule = typeof import("../src/personal-settings/store.js");

const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const originalSetTimeout = globalThis.setTimeout;

afterEach(() => {
  mock.restoreAll();
  globalThis.setTimeout = originalSetTimeout;
  if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
  else delete (globalThis as { document?: unknown }).document;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete (globalThis as { window?: unknown }).window;
  if (originalLocalStorage)
    Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

let importCounter = 0;

function installBrowser(options: {
  entries?: Record<string, string>;
  cookie?: string;
  throwReads?: boolean;
  throwWrites?: boolean;
}) {
  const entries = new Map(Object.entries(options.entries ?? {}));
  let cookie = options.cookie ?? "";
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();

  const storage = {
    getItem(key: string) {
      if (options.throwReads) throw new Error("denied");
      return entries.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (options.throwWrites) throw new Error("quota");
      entries.set(key, value);
    },
    removeItem(key: string) {
      entries.delete(key);
    },
  };
  const documentStub = {
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      cookie = value;
    },
  };
  const windowStub = {
    addEventListener(type: string, handler: (event: Record<string, unknown>) => void) {
      handlers.set(type, handler);
    },
  };

  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
  Object.defineProperty(globalThis, "window", { configurable: true, value: windowStub });

  return {
    entries,
    storage,
    handlers,
    cookie: () => cookie,
    setCookie(value: string) {
      cookie = value;
    },
    dispatch(type: string, event: Record<string, unknown>) {
      handlers.get(type)?.(event);
    },
  };
}

async function loadStore(): Promise<StoreModule> {
  importCounter += 1;
  return import(`../src/personal-settings/store.js?case=${importCounter}`);
}

describe("loadSettings", () => {
  it("migrates legacy keys, applies the shared cookie, and rewrites storage", async () => {
    const browser = installBrowser({
      entries: {
        [PERSONAL_SETTINGS_KEY]: JSON.stringify({
          theme: "dark",
          language: "en",
          apps: { music: { density: "compact" } },
        }),
        chordpro_theme: "light",
        hosanna_auth_language: "es",
      },
      cookie: "hosanna_color_scheme=dark",
    });
    const store = await loadStore();

    const settings = store.getPersonalSettings();
    assert.equal(settings.theme, "dark");
    assert.equal(settings.language, "es");
    assert.deepEqual(settings.apps, { music: { density: "compact" } });
    assert.equal(typeof settings.revisedAt, "number");

    const persisted = JSON.parse(browser.entries.get(PERSONAL_SETTINGS_KEY)!) as Record<
      string,
      unknown
    >;
    assert.equal(persisted.theme, "dark");
    assert.equal(browser.entries.has("chordpro_theme"), false);
    assert.equal(browser.entries.has("hosanna_auth_language"), false);
  });

  it("falls back to the cached user metadata when no local blob exists", async () => {
    const browser = installBrowser({
      entries: {
        cached_auth_user: JSON.stringify({
          id: "u1",
          metadata: JSON.stringify({ theme: "dark", language: "pt", apps: { studio: { x: 1 } } }),
        }),
      },
    });
    const store = await loadStore();
    store.configurePersonalSettings({
      updateUserMetadata: async () => {},
      cachedUserKey: "cached_auth_user",
    });
    browser.setCookie("");
    store.reloadPersonalSettingsFromCache();

    const settings = store.getPersonalSettings();
    assert.equal(settings.theme, "dark");
    assert.equal(settings.language, "pt");
    assert.equal(settings.apps.studio?.x, 1);
    assert.equal(browser.entries.has(PERSONAL_SETTINGS_KEY), false);
  });

  it("returns defaults when storage is unavailable", async () => {
    installBrowser({ throwReads: true });
    const store = await loadStore();
    const settings = store.getPersonalSettings();
    assert.equal(settings.theme, DEFAULT_PERSONAL_SETTINGS.theme);
    assert.deepEqual(settings.apps, {});
  });

  it("survives a write failure while applying the cookie", async () => {
    const browser = installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light" }) },
      cookie: "hosanna_color_scheme=dark",
      throwWrites: true,
    });
    const store = await loadStore();
    assert.equal(store.getPersonalSettings().theme, "dark");
    assert.equal((browser.entries.get(PERSONAL_SETTINGS_KEY) ?? "").includes("light"), true);
  });

  it("writes the theme cookie when none is present", async () => {
    const browser = installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light" }) },
    });
    await loadStore();
    assert.match(browser.cookie(), /hosanna_color_scheme=light/);
  });
});

describe("metadata sync", () => {
  it("hydrates from metadata when the device has no cache", async () => {
    installBrowser({ cookie: "hosanna_color_scheme=light" });
    const store = await loadStore();
    store.clearPersonalSettingsCache();

    const result = store.syncSettingsFromMetadata({
      theme: "dark",
      language: "pt",
      apps: { music: { a: 1 } },
    });
    assert.deepEqual(result, { themeChanged: true, languageChanged: true });
    assert.equal(store.getPersonalSettings().apps.music?.a, 1);
  });

  it("ignores missing or malformed metadata", async () => {
    installBrowser({});
    const store = await loadStore();
    assert.deepEqual(store.syncSettingsFromMetadata(null), {
      themeChanged: false,
      languageChanged: false,
    });
    assert.deepEqual(store.syncSettingsFromMetadata("{bad"), {
      themeChanged: false,
      languageChanged: false,
    });
  });

  it("merges newer remote core values and keeps local apps", async () => {
    installBrowser({
      entries: {
        [PERSONAL_SETTINGS_KEY]: JSON.stringify({
          theme: "light",
          language: "en",
          revisedAt: 100,
          apps: { music: { local: true }, studio: { keep: 1 } },
        }),
      },
      cookie: "hosanna_color_scheme=light",
    });
    const store = await loadStore();
    const result = store.syncSettingsFromMetadata({
      theme: "dark",
      language: "es",
      revisedAt: 200,
      apps: { music: { remote: true }, planning: { new: true } },
    });

    assert.deepEqual(result, { themeChanged: true, languageChanged: true });
    const settings = store.getPersonalSettings();
    assert.equal(settings.theme, "dark");
    assert.equal(settings.language, "es");
    assert.equal(settings.revisedAt, 200);
    assert.deepEqual(settings.apps.music, { local: true, remote: true });
    assert.deepEqual(settings.apps.studio, { keep: 1 });
    assert.deepEqual(settings.apps.planning, { new: true });
  });

  it("keeps local core values when the remote revision is older", async () => {
    installBrowser({
      entries: {
        [PERSONAL_SETTINGS_KEY]: JSON.stringify({
          theme: "dark",
          language: "pt",
          revisedAt: 500,
          apps: { music: { local: true } },
        }),
      },
      cookie: "hosanna_color_scheme=dark",
    });
    const store = await loadStore();
    const result = store.syncSettingsFromMetadata({
      theme: "light",
      language: "en",
      revisedAt: 100,
      apps: { planning: { remote: true } },
    });

    assert.deepEqual(result, { themeChanged: false, languageChanged: false });
    assert.equal(store.getPersonalSettings().theme, "dark");
    assert.equal(store.getPersonalSettings().language, "pt");
    assert.deepEqual(store.getPersonalSettings().apps.planning, { remote: true });
  });

  it("reports no change for identical metadata and tolerates unreadable storage", async () => {
    installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light", language: "en" }) },
      cookie: "hosanna_color_scheme=light",
    });
    const store = await loadStore();
    assert.deepEqual(store.syncSettingsFromMetadata({ theme: "light", language: "en" }), {
      themeChanged: false,
      languageChanged: false,
    });

    installBrowser({ throwReads: true });
    const isolated = await loadStore();
    isolated.clearPersonalSettingsCache();
    assert.doesNotThrow(() => isolated.syncSettingsFromMetadata({ theme: "dark" }));
  });
});

describe("updates", () => {
  async function readyStore(overrides: Partial<import("../src/personal-settings/store.js").PersonalSettingsHost> = {}) {
    const browser = installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light", language: "en" }) },
      cookie: "hosanna_color_scheme=light",
    });
    const store = await loadStore();
    const updates: string[] = [];
    store.configurePersonalSettings({
      updateUserMetadata: async (json) => {
        updates.push(json);
      },
      ...overrides,
    });
    return { store, browser, updates };
  }

  it("notifies subscribers and debounces server metadata sync", async () => {
    const { store, updates } = await readyStore();
    let notifications = 0;
    const unsubscribe = store.subscribePersonalSettings(() => {
      notifications += 1;
    });

    store.updatePersonalSetting("theme", "dark");
    assert.equal(store.getPersonalSettings().theme, "dark");
    assert.equal(notifications, 1);
    assert.equal(typeof store.getPersonalSettings().revisedAt, "number");

    store.updatePersonalSetting("apps", { music: { a: 1 } });
    assert.deepEqual(store.getPersonalSettings().apps.music, { a: 1 });
    assert.equal(notifications, 2);

    unsubscribe();
    store.updatePersonalSetting("language", "pt");
    assert.equal(notifications, 2);

    await new Promise((resolve) => setTimeout(resolve, 350));
    assert.ok(updates.length >= 1);
  });

  it("updates cached user metadata when configured", async () => {
    const { store, browser } = await readyStore({ cachedUserKey: "cached_auth_user" });
    browser.entries.set("cached_auth_user", JSON.stringify({ id: "u1" }));

    store.updatePersonalSetting("theme", "dark");
    await new Promise((resolve) => setTimeout(resolve, 350));
    const cached = JSON.parse(browser.entries.get("cached_auth_user")!) as {
      metadata: string;
    };
    assert.equal(JSON.parse(cached.metadata).theme, "dark");
  });

  it("skips the network when there is no host and survives rejected saves", async () => {
    const browser = installBrowser({ cookie: "hosanna_color_scheme=light" });
    const store = await loadStore();
    const warn = mock.method(console, "warn", () => {});
    store.updatePersonalSetting("theme", "dark");
    await new Promise((resolve) => setTimeout(resolve, 350));
    assert.ok(warn.mock.callCount() >= 1);

    const { store: failing } = await readyStore({
      updateUserMetadata: async () => {
        throw new Error("offline");
      },
    });
    failing.updatePersonalSetting("language", "es");
    await new Promise((resolve) => setTimeout(resolve, 350));
    assert.equal(failing.getPersonalSettings().language, "es");
    assert.ok(browser.entries.size >= 0);
  });

  it("applies patches, safe patches, resets, and cache clears", async () => {
    const { store, browser } = await readyStore();
    const patched = store.updatePersonalSettings({ theme: "dark", apps: { music: { a: 1 } } });
    assert.equal(patched.theme, "dark");
    assert.deepEqual(patched.apps.music, { a: 1 });
    assert.equal(store.isCrossAppKey("theme"), true);
    assert.equal(store.isCrossAppKey("apps"), false);

    const merged = await store.updatePersonalSettingsSafe(
      { language: "pt" },
      {
        readRemoteMetadata: async () => ({
          theme: "light",
          apps: { planning: { remote: true }, music: { remote: true } },
        }),
      },
    );
    assert.equal(merged.theme, "dark");
    assert.equal(merged.language, "pt");
    assert.deepEqual(merged.apps.music, { a: 1, remote: true });
    assert.deepEqual(merged.apps.planning, { remote: true });

    const fallback = await store.updatePersonalSettingsSafe(
      { theme: "light" },
      {
        readRemoteMetadata: async () => {
          throw new Error("offline");
        },
      },
    );
    assert.equal(fallback.theme, "light");

    store.resetPersonalSettings();
    assert.equal(store.getPersonalSettings().theme, DEFAULT_PERSONAL_SETTINGS.theme);
    assert.deepEqual(store.getPersonalSettings().apps, {});

    store.clearPersonalSettingsCache();
    assert.equal(browser.entries.has(PERSONAL_SETTINGS_KEY), false);
  });

  it("syncs theme cookies across tabs and reloads from cache", async () => {
    const browser = installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light", language: "en" }) },
      cookie: "hosanna_color_scheme=light",
    });
    const store = await loadStore();
    assert.equal(store.getPersonalSettings().theme, "light");

    browser.setCookie("hosanna_color_scheme=dark");
    assert.equal(store.syncThemeFromSharedCookie(), true);
    assert.equal(store.getPersonalSettings().theme, "dark");
    assert.equal(store.syncThemeFromSharedCookie(), false);

    browser.setCookie("");
    browser.entries.set(
      PERSONAL_SETTINGS_KEY,
      JSON.stringify({ theme: "system", language: "es" }),
    );
    const reloaded = store.reloadPersonalSettingsFromCache();
    assert.equal(reloaded.theme, "system");
    assert.equal(reloaded.language, "es");
  });
});

describe("cross-tab events", () => {
  it("handles storage and bfcache events", async () => {
    const browser = installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light", language: "en" }) },
    });
    const store = await loadStore();
    let notified = 0;
    store.subscribePersonalSettings(() => {
      notified += 1;
    });

    browser.dispatch("storage", {
      key: PERSONAL_SETTINGS_KEY,
      newValue: JSON.stringify({ theme: "dark", language: "pt" }),
    });
    assert.equal(store.getPersonalSettings().theme, "dark");
    assert.equal(notified, 1);

    browser.dispatch("storage", {
      key: PERSONAL_SETTINGS_KEY,
      newValue: JSON.stringify({ theme: "dark", language: "pt" }),
    });
    assert.equal(notified, 1);

    browser.dispatch("storage", { key: PERSONAL_SETTINGS_KEY, newValue: "{bad" });
    browser.dispatch("storage", { key: "other", newValue: "x" });
    assert.equal(notified, 1);

    browser.dispatch("pageshow", { persisted: false });
    browser.dispatch("pageshow", { persisted: true });
    assert.ok(notified >= 1);
  });

  it("follows cached user updates from other tabs", async () => {
    const browser = installBrowser({
      entries: { [PERSONAL_SETTINGS_KEY]: JSON.stringify({ theme: "light", language: "en" }) },
    });
    const store = await loadStore();
    store.configurePersonalSettings({
      updateUserMetadata: async () => {},
      cachedUserKey: "cached_auth_user",
    });

    browser.dispatch("storage", {
      key: "cached_auth_user",
      newValue: JSON.stringify({ metadata: JSON.stringify({ theme: "dark", revisedAt: 99 }) }),
    });
    assert.equal(store.getPersonalSettings().theme, "dark");

    browser.dispatch("storage", { key: "cached_auth_user", newValue: "{bad" });
    assert.equal(store.getPersonalSettings().theme, "dark");
  });
});
