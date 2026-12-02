// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyRouteMeta, getRouteMeta, ROUTE_META, SITE_URL } from "../src/lib/seo";

describe("route metadata", () => {
  it("provides metadata for every static route and falls back to the home page", () => {
    assert.ok(Object.keys(ROUTE_META).length > 0);
    assert.equal(getRouteMeta("/"), ROUTE_META["/"]);
    assert.equal(getRouteMeta("/unknown"), ROUTE_META["/"]);
    assert.equal(ROUTE_META["/"]?.url, SITE_URL);
  });
});

describe("applyRouteMeta", () => {
  it("does nothing during server rendering", () => {
    const originalDocument = globalThis.document;
    globalThis.document = undefined as unknown as Document;
    try {
      assert.doesNotThrow(() => applyRouteMeta(ROUTE_META["/"]!));
    } finally {
      globalThis.document = originalDocument;
    }
  });

  it("creates tags, updates route metadata, and keeps one canonical link", () => {
    const originalDocument = globalThis.document;
    const tags = new Map<
      string,
      {
        tagName: string;
        textContent: string | null;
        attributes: Map<string, string>;
        setAttribute(name: string, value: string): void;
        getAttribute(name: string): string | null;
        remove(): void;
      }
    >();
    const selectorKey = (selector: string) => selector;
    const head = {
      querySelector: (selector: string) => tags.get(selectorKey(selector)) ?? null,
      appendChild: (element: typeof tags extends Map<string, infer T> ? T : never) => {
        const key =
          element.tagName === "LINK"
            ? `link[rel="${element.getAttribute("rel")}"]`
            : element.getAttribute("property")
              ? `meta[property="${element.getAttribute("property")}"]`
              : `meta[name="${element.getAttribute("name")}"]`;
        tags.set(key, element);
        return element;
      },
    };
    const fakeDocument = {
      title: "",
      head,
      createElement(tagName: string) {
        const attributes = new Map<string, string>();
        const element = {
          tagName: tagName.toUpperCase(),
          textContent: null as string | null,
          attributes,
          setAttribute(name: string, value: string) {
            attributes.set(name, value);
          },
          getAttribute(name: string) {
            return attributes.get(name) ?? null;
          },
          remove() {
            for (const [key, value] of tags) {
              if (value === element) tags.delete(key);
            }
          },
        };
        return element;
      },
    };

    globalThis.document = fakeDocument as unknown as Document;
    try {
      applyRouteMeta(ROUTE_META["/"]!);
      assert.equal(fakeDocument.title, ROUTE_META["/"]?.title);
      assert.equal(
        tags.get('meta[name="description"]')?.getAttribute("content"),
        ROUTE_META["/"]?.description,
      );
      assert.equal(
        tags.get('meta[name="keywords"]')?.getAttribute("content"),
        ROUTE_META["/"]?.keywords,
      );
      assert.equal(
        tags.get('meta[property="og:image"]')?.getAttribute("content"),
        "https://hosanna.live/og-image.jpg",
      );
      assert.equal(tags.get('link[rel="canonical"]')?.getAttribute("href"), SITE_URL);

      const before = tags.size;
      applyRouteMeta(ROUTE_META["/about"]!);
      assert.equal(tags.size, before - 1);
      assert.equal(fakeDocument.title, ROUTE_META["/about"]?.title);
      assert.equal(tags.get('link[rel="canonical"]')?.getAttribute("href"), `${SITE_URL}/about`);
      assert.equal(
        tags.get('meta[property="og:title"]')?.getAttribute("content"),
        ROUTE_META["/about"]?.title,
      );
      assert.equal(tags.has('meta[name="keywords"]'), false);
    } finally {
      globalThis.document = originalDocument;
    }
  });
});
