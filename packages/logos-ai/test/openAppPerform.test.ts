/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  performOpenApp,
  warmHosannaAppOrigin,
  type OpenAppNavigateContext,
} from "../src/core/bridge/openApp.ts";

function installWindow(origin = "https://auth.hosanna.live", hostname = "auth.hosanna.live") {
  const opened: Array<{ url: string; target?: string; features?: string }> = [];
  const assigned: string[] = [];
  Object.defineProperty(globalThis, "window", {
    value: {
      location: {
        origin,
        hostname,
        assign(url: string) {
          assigned.push(url);
        },
      },
      open(url: string, target?: string, features?: string) {
        opened.push({ url, target, features });
        return null;
      },
    },
    writable: true,
    configurable: true,
  });
  return { opened, assigned };
}

function installDocument() {
  const appended: Array<Record<string, unknown>> = [];
  const existing = new Set<string>();
  const doc = {
    head: {
      querySelector(selector: string) {
        return existing.has(selector) ? {} : null;
      },
      appendChild(node: Record<string, unknown>) {
        appended.push(node);
        existing.add(`link[rel="${node.rel}"][href="${node.href}"]`);
      },
    },
    createElement() {
      return {} as Record<string, unknown>;
    },
  };
  Object.defineProperty(globalThis, "document", { value: doc, writable: true, configurable: true });
  return appended;
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "document");
});

describe("performOpenApp", () => {
  it("opens a new tab for openIn=new", () => {
    const { opened, assigned } = installWindow();
    const result = performOpenApp({
      app: "studio",
      path: "songs/1",
      openIn: "new",
      reason: "review",
    });
    assert.deepEqual(result, { url: "https://studio.hosanna.live/songs/1", mode: "new" });
    assert.deepEqual(opened, [
      {
        url: "https://studio.hosanna.live/songs/1",
        target: "_blank",
        features: "noopener,noreferrer",
      },
    ]);
    assert.deepEqual(assigned, []);
  });

  it("normalizes app ids, origins and paths", () => {
    const { opened } = installWindow();
    const apps: string[] = [];
    performOpenApp(
      { app: "  STUDIO  ", path: "   ", openIn: "new" },
      {
        resolveOrigin: (app) => {
          apps.push(app);
          return "https://studio.hosanna.live///";
        },
      },
    );
    performOpenApp(
      { app: "", path: "/", openIn: "new" },
      { resolveOrigin: () => "https://hosanna.live" },
    );
    assert.deepEqual(apps, ["studio"]);
    assert.deepEqual(
      opened.map((o) => o.url),
      ["https://studio.hosanna.live/", "https://hosanna.live/"],
    );
  });

  it("uses SPA navigation when staying on the same origin", () => {
    const { opened, assigned } = installWindow("https://studio.hosanna.live");
    const paths: string[] = [];
    const result = performOpenApp(
      { app: "studio", path: "songs/1", openIn: "same" },
      {
        resolveOrigin: () => "https://studio.hosanna.live",
        navigateSameOrigin: (path) => paths.push(path),
      },
    );
    assert.deepEqual(result, { url: "https://studio.hosanna.live/songs/1", mode: "spa" });
    assert.deepEqual(paths, ["/songs/1"]);
    assert.deepEqual(opened, []);
    assert.deepEqual(assigned, []);
  });

  it("assigns the location across origins", () => {
    const { assigned } = installWindow();
    const result = performOpenApp(
      { app: "studio", path: "/songs/1", openIn: "same" },
      { resolveOrigin: () => "https://studio.hosanna.live" },
    );
    assert.deepEqual(result, { url: "https://studio.hosanna.live/songs/1", mode: "assign" });
    assert.deepEqual(assigned, ["https://studio.hosanna.live/songs/1"]);
  });

  it("lets the host prepare a cross-origin URL", () => {
    const { assigned } = installWindow();
    const contexts: OpenAppNavigateContext[] = [];
    const result = performOpenApp(
      { app: "studio", path: "/songs/1", openIn: "same" },
      {
        resolveOrigin: () => "https://studio.hosanna.live",
        prepareCrossOriginNavigate: (ctx) => {
          contexts.push(ctx);
          return "https://studio.hosanna.live/login?returnUrl=%2Fsongs%2F1";
        },
      },
    );
    assert.deepEqual(contexts, [
      {
        app: "studio",
        origin: "https://studio.hosanna.live",
        path: "/songs/1",
        url: "https://studio.hosanna.live/songs/1",
      },
    ]);
    assert.equal(result.url, "https://studio.hosanna.live/login?returnUrl=%2Fsongs%2F1");
    assert.deepEqual(assigned, [result.url]);
  });

  it("ignores blank prepare results", () => {
    const { assigned } = installWindow();
    const result = performOpenApp(
      { app: "studio", path: "/songs/1", openIn: "same" },
      {
        resolveOrigin: () => "https://studio.hosanna.live",
        prepareCrossOriginNavigate: () => "   ",
      },
    );
    assert.equal(result.url, "https://studio.hosanna.live/songs/1");
    assert.deepEqual(assigned, ["https://studio.hosanna.live/songs/1"]);
  });

  it("falls back to the default resolver", () => {
    const { opened } = installWindow();
    performOpenApp({ app: "auth", path: "/home", openIn: "new" });
    assert.equal(opened[0].url, "https://auth.hosanna.live/home");
    performOpenApp({ app: "", path: "/", openIn: "new" });
    assert.equal(opened[1].url, "https://hosanna.live/");
  });
});

describe("warmHosannaAppOrigin", () => {
  it("does nothing without a document", () => {
    assert.doesNotThrow(() => warmHosannaAppOrigin("https://auth.hosanna.live"));
  });

  it("adds dns-prefetch and preconnect links once per origin", () => {
    installWindow();
    const appended = installDocument();
    warmHosannaAppOrigin("https://warm-a.hosanna.live/");
    warmHosannaAppOrigin("https://warm-a.hosanna.live");
    warmHosannaAppOrigin("https://warm-b.hosanna.live");
    assert.deepEqual(
      appended.map((link) => [link.rel, link.href, link.crossOrigin]),
      [
        ["dns-prefetch", "https://warm-a.hosanna.live", undefined],
        ["preconnect", "https://warm-a.hosanna.live", "anonymous"],
        ["dns-prefetch", "https://warm-b.hosanna.live", undefined],
        ["preconnect", "https://warm-b.hosanna.live", "anonymous"],
      ],
    );
  });

  it("skips the current origin, invalid URLs and empty input", () => {
    installWindow("https://warm-self.hosanna.live");
    const appended = installDocument();
    warmHosannaAppOrigin("https://warm-self.hosanna.live");
    warmHosannaAppOrigin("::::not a url");
    warmHosannaAppOrigin("");
    assert.deepEqual(appended, []);
  });

  it("does not duplicate an existing link tag", () => {
    installWindow();
    const appended = installDocument();
    const doc = globalThis.document as unknown as {
      head: { querySelector: () => unknown };
    };
    doc.head.querySelector = () => ({});
    warmHosannaAppOrigin("https://warm-existing.hosanna.live");
    assert.deepEqual(appended, []);
  });
});
