/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHttpCatalog, type CatalogRequest } from "../src/catalog/http.ts";
import type { CatalogService, CatalogSong } from "../src/catalog/types.ts";

type Init = { method?: string; body?: string; organizationId?: string | null };
type Call = { path: string; init?: Init };

function fakeRequest(handler?: (path: string, init?: Init) => unknown) {
  const calls: Call[] = [];
  const request: CatalogRequest = async <T>(path: string, init?: Init): Promise<T> => {
    calls.push({ path, init });
    return (handler ? handler(path, init) : undefined) as T;
  };
  return { calls, request };
}

function httpError(message: string) {
  return new Error(message);
}

const songRow = (updatedAt = "v1"): CatalogSong => ({
  id: "s1",
  title: "Song",
  content: "c",
  updatedAt,
});

describe("createHttpCatalog reads", () => {
  it("returns null without an organization and makes no request", async () => {
    const { calls, request } = fakeRequest(() => songRow());
    const catalog = createHttpCatalog({ request, organizationId: null });
    assert.equal(await catalog.get("song", "s1"), null);
    assert.equal(await catalog.get("service", "svc1"), null);
    assert.deepEqual(calls, []);
  });

  it("encodes ids and forwards the organization", async () => {
    const { calls, request } = fakeRequest(() => songRow());
    const catalog = createHttpCatalog({ request, organizationId: "org-1" });
    assert.deepEqual(await catalog.get("song", "a/b c"), songRow());
    assert.deepEqual(calls, [{ path: "/songs/a%2Fb%20c", init: { organizationId: "org-1" } }]);
  });

  it("maps 404 errors to null but rethrows everything else", async () => {
    for (const message of ["404", "Not Found", "song not found"]) {
      const { request } = fakeRequest(() => {
        throw httpError(message);
      });
      const catalog = createHttpCatalog({ request, organizationId: "org" });
      assert.equal(await catalog.get("song", "x"), null, message);
    }

    for (const error of [httpError("500 internal"), "plain string", { status: 500 }]) {
      const { request } = fakeRequest(() => {
        throw error;
      });
      const catalog = createHttpCatalog({ request, organizationId: "org" });
      await assert.rejects(catalog.get("song", "x"));
    }
  });

  it("normalizes a service without elements", async () => {
    const { request } = fakeRequest(() => ({ id: "svc", name: "Sunday", elements: undefined }));
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    assert.deepEqual(await catalog.get("service", "svc"), {
      id: "svc",
      name: "Sunday",
      elements: [],
    });

    const withElements = fakeRequest(() => ({
      id: "svc",
      name: "Sunday",
      elements: [{ id: "e1", type: "song" }],
    }));
    const second = createHttpCatalog({ request: withElements.request, organizationId: "org" });
    assert.deepEqual((await second.get("service", "svc"))?.elements, [{ id: "e1", type: "song" }]);
  });
});

describe("createHttpCatalog song updates", () => {
  it("fails before writing when updatedAt cannot be resolved", async () => {
    const { calls, request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await assert.rejects(
      catalog.update("song", "s1", { title: "x" }),
      /song not found or missing updatedAt/,
    );
    assert.deepEqual(
      calls.map((c) => c.init?.method ?? "GET"),
      ["GET"],
    );
  });

  it("sends only defined patch fields", async () => {
    const { calls, request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("song", "s1", { updatedAt: "v1", title: "T", content: "c" });
    const body = JSON.parse(calls[0].init?.body ?? "{}");
    assert.deepEqual(body, { updatedAt: "v1", title: "T", content: "c" });
    assert.equal(calls[0].init?.method, "PUT");
    assert.equal(calls[0].init?.organizationId, "org");
  });

  it("includes artist and song_number when present, including falsy values", async () => {
    const { calls, request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("song", "s1", {
      updatedAt: "v1",
      artist: "",
      song_number: 0,
    });
    assert.deepEqual(JSON.parse(calls[0].init?.body ?? "{}"), {
      updatedAt: "v1",
      artist: "",
      song_number: 0,
    });
  });

  it("fetches updatedAt through the catalog when the patch omits it", async () => {
    const { calls, request } = fakeRequest((path, init) => {
      if (!init?.method) return songRow("server-v");
      return undefined;
    });
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("song", "s1", { content: "new" });
    assert.deepEqual(
      calls.map((c) => [c.path, c.init?.method ?? "GET"]),
      [
        ["/songs/s1", "GET"],
        ["/songs/s1", "PUT"],
      ],
    );
    assert.deepEqual(JSON.parse(calls[1].init?.body ?? "{}"), {
      updatedAt: "server-v",
      content: "new",
    });
  });

  it("fails when the organization disappears before update", async () => {
    const { request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: undefined });
    await assert.rejects(
      catalog.update("song", "s1", { updatedAt: "v1", title: "x" }),
      /No organization/,
    );
  });
});

describe("createHttpCatalog service updates", () => {
  it("fails before writing when updatedAt cannot be resolved", async () => {
    const { calls, request } = fakeRequest(() => ({ id: "svc", name: "Sunday", elements: [] }));
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await assert.rejects(
      catalog.update("service", "svc", { name: "x" }),
      /service not found or missing updatedAt/,
    );
    assert.deepEqual(
      calls.map((c) => c.init?.method ?? "GET"),
      ["GET"],
    );
  });

  it("writes elements, then metadata with the new updatedAt", async () => {
    const { calls, request } = fakeRequest((path) =>
      path.endsWith("/elements")
        ? ({ id: "svc", name: "Sunday", elements: [], updatedAt: "v2" } satisfies CatalogService)
        : undefined,
    );
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("service", "svc", {
      updatedAt: "v1",
      elements: [{ id: "e1", type: "song" }],
      name: "New name",
      notes: "n",
    });
    assert.deepEqual(
      calls.map((c) => c.path),
      ["/services/svc/elements", "/services/svc"],
    );
    assert.deepEqual(JSON.parse(calls[0].init?.body ?? "{}"), {
      updatedAt: "v1",
      elements: [{ id: "e1", type: "song" }],
    });
    assert.deepEqual(JSON.parse(calls[1].init?.body ?? "{}"), {
      updatedAt: "v2",
      name: "New name",
      notes: "n",
    });
  });

  it("writes elements only when there is no metadata", async () => {
    const { calls, request } = fakeRequest(() => ({
      id: "svc",
      name: "Sunday",
      elements: [],
      updatedAt: "v2",
    }));
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("service", "svc", { updatedAt: "v1", elements: [] });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/services/svc/elements");
  });

  it("writes metadata only when elements are omitted", async () => {
    const { calls, request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("service", "svc", { updatedAt: "v1", name: "", notes: "" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/services/svc");
    assert.deepEqual(JSON.parse(calls[0].init?.body ?? "{}"), {
      updatedAt: "v1",
      name: "",
      notes: "",
    });
  });

  it("writes only updatedAt when there is no patch data", async () => {
    const { calls, request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    await catalog.update("service", "svc", { updatedAt: "v1" });
    assert.deepEqual(JSON.parse(calls[0].init?.body ?? "{}"), { updatedAt: "v1" });
  });
});

describe("createHttpCatalog canUpdate", () => {
  it("defaults to read-only", () => {
    const { request } = fakeRequest();
    const catalog = createHttpCatalog({ request, organizationId: "org" });
    assert.equal(catalog.canUpdate("song"), false);
    assert.equal(catalog.canUpdate("service"), false);
  });

  it("honors explicit permissions", () => {
    const { request } = fakeRequest();
    const catalog = createHttpCatalog({
      request,
      organizationId: "org",
      canUpdate: { song: true, service: true },
    });
    assert.equal(catalog.canUpdate("song"), true);
    assert.equal(catalog.canUpdate("service"), true);
  });
});
