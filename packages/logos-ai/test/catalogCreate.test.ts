/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCatalog } from "../src/catalog/create.ts";
import type { CatalogSong } from "../src/catalog/types.ts";

const song = (id: string, updatedAt?: string): CatalogSong => ({
  id,
  title: `Song ${id}`,
  content: "c",
  updatedAt,
});

describe("createCatalog.get", () => {
  it("returns null for a kind without a handler", async () => {
    const catalog = createCatalog({ handlers: {} });
    assert.equal(await catalog.get("song", "s1"), null);
    assert.equal(await catalog.get("service", "svc1"), null);
  });

  it("delegates to the handler and propagates rejection", async () => {
    const found = song("s1", "t1");
    const catalog = createCatalog({
      handlers: { song: { get: async () => found, update: async () => undefined } },
    });
    assert.equal(await catalog.get("song", "s1"), found);

    const failing = createCatalog({
      handlers: {
        song: {
          get: async () => {
            throw new Error("offline");
          },
          update: async () => undefined,
        },
      },
    });
    await assert.rejects(failing.get("song", "s1"), /offline/);
  });
});

describe("createCatalog.update", () => {
  it("throws when the kind has no handler", async () => {
    const catalog = createCatalog({ handlers: {} });
    await assert.rejects(
      catalog.update("service", "svc1", { name: "x" }),
      /no handler for service/,
    );
  });

  it("passes an explicit updatedAt straight through", async () => {
    let getCalls = 0;
    const updates: Array<{ id: string; patch: unknown }> = [];
    const catalog = createCatalog({
      handlers: {
        song: {
          get: async () => {
            getCalls++;
            return song("s1", "server");
          },
          update: async (id, patch) => {
            updates.push({ id, patch });
          },
        },
      },
    });
    await catalog.update("song", "s1", { content: "new", updatedAt: "client" });
    assert.equal(getCalls, 0);
    assert.deepEqual(updates, [{ id: "s1", patch: { content: "new", updatedAt: "client" } }]);
  });

  it("fills updatedAt from the current row", async () => {
    const updates: unknown[] = [];
    const catalog = createCatalog({
      handlers: {
        song: {
          get: async () => song("s1", "row-version"),
          update: async (_id, patch) => {
            updates.push(patch);
          },
        },
      },
    });
    await catalog.update("song", "s1", { title: "New" });
    assert.deepEqual(updates, [{ title: "New", updatedAt: "row-version" }]);
  });

  it("rejects when the current row is missing or has no updatedAt", async () => {
    for (const get of [async () => null, async () => song("s1")]) {
      const catalog = createCatalog({
        handlers: { song: { get, update: async () => undefined } },
      });
      await assert.rejects(
        catalog.update("song", "s1", { title: "New" }),
        /not found or missing updatedAt/,
      );
    }
  });

  it("treats an empty updatedAt patch as missing", async () => {
    let fetched = 0;
    const catalog = createCatalog({
      handlers: {
        song: {
          get: async () => {
            fetched++;
            return song("s1", "row-version");
          },
          update: async () => undefined,
        },
      },
    });
    await catalog.update("song", "s1", { title: "New", updatedAt: "" });
    assert.equal(fetched, 1);
  });

  it("propagates handler failures", async () => {
    const catalog = createCatalog({
      handlers: {
        song: {
          get: async () => song("s1", "t"),
          update: async () => {
            throw new Error("conflict");
          },
        },
      },
    });
    await assert.rejects(catalog.update("song", "s1", { title: "New" }), /conflict/);
  });
});

describe("createCatalog.canUpdate", () => {
  it("requires both a handler and the permission flag", () => {
    const withBoth = createCatalog({
      handlers: { song: { get: async () => null, update: async () => undefined } },
      canUpdate: { song: true },
    });
    assert.equal(withBoth.canUpdate("song"), true);
    assert.equal(withBoth.canUpdate("service"), false);

    const flagOnly = createCatalog({ handlers: {}, canUpdate: { song: true } });
    assert.equal(flagOnly.canUpdate("song"), false);

    const handlerOnly = createCatalog({
      handlers: { service: { get: async () => null, update: async () => undefined } },
    });
    assert.equal(handlerOnly.canUpdate("service"), false);
  });
});
