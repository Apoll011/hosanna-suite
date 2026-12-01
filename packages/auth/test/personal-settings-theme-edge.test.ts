// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  THEME_BG,
  applyDocumentTheme,
  buildThemeBootScript,
  readThemeCookie,
  resolveDarkMode,
  runThemeTransition,
  writeThemeCookie,
} from "../src/personal-settings/theme.js";

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
const originalLocation = globalThis.location;

afterEach(() => {
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
  globalThis.location = originalLocation;
});

function installBrowser(hostname = "localhost", cookie = "") {
  let currentCookie = cookie;
  const toggles: Array<[string, boolean]> = [];
  const classes = new Set<string>();
  const root = {
    classList: {
      toggle(name: string, force?: boolean) {
        toggles.push([name, Boolean(force)]);
        if (force) classes.add(name);
        else classes.delete(name);
      },
      add(name: string) {
        classes.add(name);
      },
      remove(name: string) {
        classes.delete(name);
      },
      contains: (name: string) => classes.has(name),
    },
    style: { colorScheme: "", backgroundColor: "" },
  };
  const fakeDocument = {
    visibilityState: "visible",
    documentElement: root,
    get cookie() {
      return currentCookie;
    },
    set cookie(value: string) {
      currentCookie = value;
    },
  };
  const timers: Array<{ callback: () => void; delay: number }> = [];
  const mediaQueries: string[] = [];
  const fakeWindow = {
    matchMedia(query: string) {
      mediaQueries.push(query);
      return { matches: query.includes("prefers-color-scheme: dark") };
    },
    setTimeout(callback: () => void, delay: number) {
      timers.push({ callback, delay });
      return timers.length;
    },
  };
  globalThis.document = fakeDocument as unknown as Document;
  globalThis.window = fakeWindow as unknown as Window & typeof globalThis;
  globalThis.location = { hostname } as Location;
  return {
    root,
    toggles,
    classes,
    timers,
    mediaQueries,
    cookie: () => currentCookie,
    setVisibility(value: string) {
      fakeDocument.visibilityState = value;
    },
    setStartViewTransition(callback: () => unknown) {
      (fakeDocument as unknown as { startViewTransition: typeof callback }).startViewTransition =
        callback;
    },
  };
}

describe("shared theme cookie", () => {
  it("writes the suite domain only for hosanna.live hosts", () => {
    const suite = installBrowser("studio.hosanna.live");
    writeThemeCookie("dark");
    assert.match(suite.cookie(), /hosanna_color_scheme=dark/);
    assert.match(suite.cookie(), /Domain=\.hosanna\.live/);
    assert.match(suite.cookie(), /SameSite=Lax/);

    const local = installBrowser("localhost");
    writeThemeCookie("system");
    assert.equal(local.cookie().includes("Domain="), false);
  });

  it("reads only supported cookie values and tolerates malformed encoding", () => {
    const browser = installBrowser("localhost", "other=x; hosanna_color_scheme=dark");
    assert.equal(readThemeCookie(), "dark");
    const encoded = installBrowser("localhost", "hosanna_color_scheme=%6cight");
    assert.equal(readThemeCookie(), "light");
    const invalid = installBrowser("localhost", "hosanna_color_scheme=%E0%A4%A");
    assert.equal(readThemeCookie(), null);
    const unknown = installBrowser("localhost", "hosanna_color_scheme=blue");
    assert.equal(readThemeCookie(), null);
    assert.ok(browser && encoded && invalid && unknown);
  });

  it("returns null when document is unavailable or cookie access throws", () => {
    globalThis.document = undefined as unknown as Document;
    assert.equal(readThemeCookie(), null);
    globalThis.document = {
      get cookie() {
        throw new Error("blocked");
      },
    } as unknown as Document;
    assert.equal(readThemeCookie(), null);
  });
});

describe("theme resolution and DOM application", () => {
  it("resolves explicit modes without consulting system preferences", () => {
    const browser = installBrowser();
    assert.equal(resolveDarkMode("dark"), true);
    assert.equal(resolveDarkMode("light"), false);
    assert.deepEqual(browser.mediaQueries, []);
    assert.equal(resolveDarkMode("system"), true);
    assert.deepEqual(browser.mediaQueries, ["(prefers-color-scheme: dark)"]);
  });

  it("uses light mode for system preference when there is no window", () => {
    globalThis.window = undefined as unknown as Window & typeof globalThis;
    assert.equal(resolveDarkMode("system"), false);
  });

  it("applies the dark class and color scheme and clears the inline background", () => {
    const browser = installBrowser();
    browser.root.style.backgroundColor = "red";
    applyDocumentTheme(true);
    assert.deepEqual(browser.toggles, [["dark", true]]);
    assert.equal(browser.root.style.colorScheme, "dark");
    assert.equal(browser.root.style.backgroundColor, "");
    applyDocumentTheme(false);
    assert.deepEqual(browser.toggles.at(-1), ["dark", false]);
    assert.equal(browser.root.style.colorScheme, "light");
  });
});

describe("theme transitions", () => {
  it("applies synchronously when document is absent, hidden, or reduced motion is preferred", () => {
    let applied = 0;
    globalThis.document = undefined as unknown as Document;
    runThemeTransition(() => {
      applied += 1;
    });
    const hidden = installBrowser();
    hidden.setVisibility("hidden");
    runThemeTransition(() => {
      applied += 1;
    });
    assert.equal(hidden.mediaQueries.length, 0);
    const reduced = installBrowser();
    (
      globalThis.window as unknown as { matchMedia: (query: string) => { matches: boolean } }
    ).matchMedia = (query) => ({ matches: query.includes("prefers-reduced-motion: reduce") });
    runThemeTransition(() => {
      applied += 1;
    });
    assert.equal(applied, 3);
    assert.equal(reduced.timers.length, 0);
  });

  it("runs a view transition when available and absorbs rejected transition promises", () => {
    const browser = installBrowser();
    let applied = 0;
    let callbackRan = false;
    browser.setStartViewTransition((callback) => {
      callback();
      callbackRan = true;
      return {
        ready: Promise.reject(new Error("ready")),
        finished: Promise.reject(new Error("done")),
      };
    });
    runThemeTransition(() => {
      applied += 1;
    });
    assert.equal(callbackRan, true);
    assert.equal(applied, 1);
    assert.equal(browser.classes.has("theme-transition"), false);
    assert.equal(browser.timers.length, 0);
  });

  it("falls back to a temporary transition class when view transitions throw", () => {
    const browser = installBrowser();
    let applied = 0;
    browser.setStartViewTransition(() => {
      throw new Error("unsupported");
    });
    runThemeTransition(() => {
      applied += 1;
    });
    assert.equal(applied, 1);
    assert.equal(browser.classes.has("theme-transition"), true);
    assert.equal(browser.timers[0]?.delay, 220);
    browser.timers[0]?.callback();
    assert.equal(browser.classes.has("theme-transition"), false);
  });

  it("generates a boot script with settings, legacy, cookie, and system fallbacks", () => {
    const script = buildThemeBootScript({ legacyLocalKeys: ["legacy.theme", "auth.theme"] });
    assert.match(script, /legacy\.theme/);
    assert.match(script, /auth\.theme/);
    assert.match(script, /hosanna_color_scheme/);
    assert.match(script, /prefers-color-scheme: dark/);
    assert.match(script, /"dark":"#0b0d12"/);
    assert.match(script, /"light":"#f4f6f8"/);
    assert.deepEqual(THEME_BG, { light: "#f4f6f8", dark: "#0b0d12" });
    assert.match(buildThemeBootScript(), /\[\]/);
  });
});
