// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import {
  loadSuiteApps,
  peekSuiteAppsCache,
  resetSuiteAppsCacheForTests,
  type SuiteCatalogApp,
} from "../src/suite/suiteAppsCache.js";
import { localizeSuiteApps } from "../src/suite/suiteLabels.js";
import { prefersReducedMotion, stepSpring, tuneSpring } from "../src/utils/motion.js";

const originalWindow = globalThis.window;
const originalSessionStorage = globalThis.sessionStorage;

afterEach(() => {
  globalThis.window = originalWindow;
  globalThis.sessionStorage = originalSessionStorage;
  resetSuiteAppsCacheForTests();
  mock.restoreAll();
});

function app(id: string): SuiteCatalogApp {
  return {
    id,
    name: id,
    shortName: id,
    homeUrl: null,
    status: "live",
  };
}

describe("suite catalog cache failure and refresh paths", () => {
  it("passes credentials, caches empty results, and skips repeated fetches", async () => {
    let calls = 0;
    mock.method(globalThis, "fetch", async (_url: string | URL | Request, init?: RequestInit) => {
      calls += 1;
      assert.equal(init?.credentials, "include");
      return new Response(JSON.stringify({ apps: null }), { status: 200 });
    });
    const result = await loadSuiteApps("/api/suite/apps");
    assert.deepEqual(result, []);
    assert.deepEqual(await loadSuiteApps("/api/suite/apps"), []);
    assert.equal(calls, 1);
  });

  it("allows retry after non-OK responses and malformed JSON", async () => {
    let calls = 0;
    mock.method(globalThis, "fetch", async () => {
      calls += 1;
      if (calls === 1) return new Response("unavailable", { status: 503 });
      if (calls === 2) return new Response("{", { status: 200 });
      return Response.json({ apps: [app("ready")] });
    });
    await assert.rejects(loadSuiteApps("/retry"), /HTTP 503/);
    await assert.rejects(loadSuiteApps("/retry"), SyntaxError);
    assert.equal((await loadSuiteApps("/retry"))[0]?.id, "ready");
    assert.equal(calls, 3);
  });

  it("isolates cached catalog results by URL and supports explicit refresh", async () => {
    let calls = 0;
    mock.method(globalThis, "fetch", async (url: string | URL | Request) => {
      calls += 1;
      const id = String(url).slice(1);
      return Response.json({ apps: [app(`${id}-${calls}`)] });
    });
    assert.equal((await loadSuiteApps("/first"))[0]?.id, "first-1");
    assert.equal((await loadSuiteApps("/second"))[0]?.id, "second-2");
    assert.equal((await loadSuiteApps("/first"))[0]?.id, "first-1");
    assert.equal((await loadSuiteApps("/first", { force: true }))[0]?.id, "first-3");
    assert.equal((await loadSuiteApps("/first"))[0]?.id, "first-3");
    assert.equal(peekSuiteAppsCache("/second")?.[0]?.id, "second-2");
    assert.equal(calls, 3);
  });

  it("reads valid session storage and ignores wrong-url, malformed, and blocked storage", async () => {
    const storage = new Map<string, string>();
    const fakeStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    };
    globalThis.window = {} as Window & typeof globalThis;
    globalThis.sessionStorage = fakeStorage as unknown as Storage;
    storage.set(
      "hosanna.suite.apps.v2",
      JSON.stringify({ url: "/cached", apps: [app("from-storage")], fetchedAt: 1 }),
    );
    assert.equal(peekSuiteAppsCache("/cached")?.[0]?.id, "from-storage");
    assert.equal(peekSuiteAppsCache("/different"), null);
    resetSuiteAppsCacheForTests();
    storage.set("hosanna.suite.apps.v2", "{");
    assert.equal(peekSuiteAppsCache("/malformed"), null);
    resetSuiteAppsCacheForTests();
    globalThis.sessionStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    assert.equal(peekSuiteAppsCache("/blocked"), null);
  });
});

describe("suite app localization collections", () => {
  it("localizes every app without mutating the source array", () => {
    const source = [
      { ...app("music"), nameKey: "suite.music.name", description: "English description" },
      { ...app("studio"), nameKey: null, descriptionKey: "suite.studio.description" },
    ];
    const localized = localizeSuiteApps(source, (key) => {
      if (key === "suite.music.name") return "Música";
      if (key === "suite.studio.description") return "Planning workspace";
      return key;
    });
    assert.deepEqual(
      localized.map(({ name, description }) => [name, description]),
      [
        ["Música", "English description"],
        ["studio", "Planning workspace"],
      ],
    );
    assert.equal(source[0]?.name, "music");
    assert.deepEqual(
      localizeSuiteApps([], (key) => key),
      [],
    );
  });
});

describe("motion reduced-motion branches", () => {
  it("detects reduced motion only when matchMedia reports it", () => {
    globalThis.window = {
      matchMedia: () => ({ matches: true }),
    } as unknown as Window & typeof globalThis;
    assert.equal(prefersReducedMotion(), true);
    globalThis.window = {
      matchMedia: () => ({ matches: false }),
    } as unknown as Window & typeof globalThis;
    assert.equal(prefersReducedMotion(), false);
    globalThis.window = {} as Window & typeof globalThis;
    assert.equal(prefersReducedMotion(), false);
  });

  it("applies critical damping only for reduced motion and integrates a frame", () => {
    const reduced = { x: 0, v: 0, t: 1, k: 100, c: 1 };
    tuneSpring(reduced, 100, 3, true);
    assert.equal(reduced.c, 20);
    const normal = { x: 0, v: 0, t: 1, k: 100, c: 1 };
    tuneSpring(normal, 100, 3, false);
    assert.equal(normal.c, 3);
    stepSpring(normal, 0.1);
    assert.equal(normal.v, 10);
    assert.equal(normal.x, 1);
  });
});
