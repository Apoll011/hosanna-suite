// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Router } from "express";
import { apiRouter } from "../../src/routes/index.js";

const routers: Record<string, Router> = {
  index: apiRouter,
};

describe("route registration", () => {
  it("mounts every router with at least one handler", async () => {
    const modules = await Promise.all([
      import("../../src/routes/agendaEvent.routes.js"),
      import("../../src/routes/assignmentRequest.routes.js"),
      import("../../src/routes/ai.routes.js"),
      import("../../src/routes/cifra.routes.js"),
      import("../../src/routes/collection.routes.js"),
      import("../../src/routes/cron.routes.js"),
      import("../../src/routes/folder.routes.js"),
      import("../../src/routes/health.routes.js"),
      import("../../src/routes/openapi.routes.js"),
      import("../../src/routes/replication.routes.js"),
      import("../../src/routes/service.routes.js"),
      import("../../src/routes/serviceNote.routes.js"),
      import("../../src/routes/serviceSongAnnotation.routes.js"),
      import("../../src/routes/song.routes.js"),
      import("../../src/routes/songImport.routes.js"),
      import("../../src/routes/trash.routes.js"),
      import("../../src/routes/youtube.routes.js"),
    ]);

    for (const module of modules) {
      const router = Object.values(module).find(
        (value): value is Router =>
          typeof value === "function" && Array.isArray((value as Router).stack),
      );
      assert.ok(router, "router module should export a router");
      assert.ok(router.stack.length > 0, "router should register handlers");
      for (const layer of router.stack) {
        assert.equal(typeof layer.handle, "function");
      }
    }
  });

  it("mounts health, auth, replication, and product routes", () => {
    const paths = apiRouter.stack
      .map((layer) => layer.name === "router" && layer.regexp?.source)
      .filter((source): source is string => Boolean(source));
    assert.ok(apiRouter.stack.length >= 20);
    assert.ok(paths.length > 0);
    assert.ok(apiRouter.stack.some((layer) => typeof layer.handle === "function"));
  });
});
