// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  isRoutePreloaded,
  lazyImport,
  planningPreloadRoute,
  preloadRoute,
  prefetchQueue,
} from "../src/routes/routePreloader";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete (globalThis as { window?: unknown }).window;
});

function installWindow(entries: Record<string, string> = {}) {
  const store = new Map(Object.entries(entries));
  let reloads = 0;
  const windowStub = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
    location: {
      reload: () => {
        reloads += 1;
      },
    },
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: windowStub });
  return {
    store,
    reloads: () => reloads,
  };
}

describe("planningPreloadRoute", () => {
  it("maps every nested route in priority order", () => {
    assert.equal(planningPreloadRoute("/events/abc"), "event-detail");
    assert.equal(planningPreloadRoute("/agenda/abc"), "event-detail");
    assert.equal(planningPreloadRoute("/services/abc"), "service-detail");
    assert.equal(planningPreloadRoute("/services"), "services");
    assert.equal(planningPreloadRoute("/analytics?range=30"), "analytics");
    assert.equal(planningPreloadRoute("/events"), "events");
    assert.equal(planningPreloadRoute("/agenda"), "events");
    assert.equal(planningPreloadRoute("/calendar"), "calendar");
    assert.equal(planningPreloadRoute("/trash"), "trash");
    assert.equal(planningPreloadRoute("/settings"), "settings");
  });

  it("strips query strings and hashes and ignores unknown routes", () => {
    assert.equal(planningPreloadRoute("/calendar?month=3#top"), "calendar");
    assert.equal(planningPreloadRoute("/services?tab=upcoming"), "services");
    assert.equal(planningPreloadRoute("/unknown"), null);
    assert.equal(planningPreloadRoute("/"), null);
    assert.equal(planningPreloadRoute(""), null);
  });

  it("never loads modules while only inspecting routes", () => {
    assert.equal(isRoutePreloaded("/calendar"), false);
    assert.equal(isRoutePreloaded("/unknown"), false);
    assert.equal(preloadRoute("/unknown"), null);
  });
});

describe("lazyImport", () => {
  it("resolves and caches the module, then renders the resolved component", async () => {
    installWindow();
    let imports = 0;
    const Resolved = () => null;
    const Component = lazyImport(async () => {
      imports += 1;
      return { default: Resolved };
    });

    assert.equal(Component.isPreloaded(), false);
    const element = Component({} as never) as { type: unknown };
    assert.notEqual(element.type, Resolved);

    await Component.preload();
    await Component.preload();
    assert.equal(imports, 1);
    assert.equal(Component.isPreloaded(), true);
    assert.equal((Component({} as never) as { type: unknown }).type, Resolved);
  });

  it("refreshes once when a chunk fails, then rethrows on the next failure", async () => {
    const browser = installWindow();
    const Failing = lazyImport(async () => {
      throw new Error("chunk");
    });

    void Failing.preload();
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(browser.reloads(), 1);
    assert.equal(browser.store.get("page-force-refreshed"), "true");

    const Second = lazyImport(async () => {
      throw new Error("chunk again");
    });
    await assert.rejects(() => Second.preload(), /chunk again/);
    assert.equal(browser.reloads(), 1);
  });

  it("clears the refresh flag after a successful recovery", async () => {
    const browser = installWindow({ "page-force-refreshed": "true" });
    const Component = lazyImport(async () => ({ default: () => null }));
    await Component.preload();
    assert.equal(browser.store.get("page-force-refreshed"), "false");
    assert.equal(Component.isPreloaded(), true);
  });

  it("queues every lazy route for idle prefetch", () => {
    assert.ok(prefetchQueue.length >= 8);
  });
});
