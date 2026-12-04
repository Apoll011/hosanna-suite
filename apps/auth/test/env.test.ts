// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const keys = [
  "SKIP_ENV_VALIDATION",
  "NODE_ENV",
  "VERCEL",
  "DATABASE_URL",
  "DB_POOL_MAX",
  "BETTER_AUTH_SECRET",
  "AUTH_SENTINEL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "TURNSTILE_SECRET_KEY",
  "RESEND_API_KEY",
  "AUTH_URL",
  "PUBLIC_APP_URL",
  "STUDIO_URL",
  "PLANNING_URL",
  "MCP_RESOURCE_URL",
  "MCP_EXTRA_RESOURCE_URLS",
  "EDGE_CONFIG",
  "GLOBAL_CONFIG",
] as const;

const previous = new Map<string, string | undefined>();

before(() => {
  for (const key of keys) previous.set(key, process.env[key]);
  for (const key of keys) delete process.env[key];
  process.env.SKIP_ENV_VALIDATION = "true";
  Reflect.set(process.env, "NODE_ENV", "production");
  process.env.VERCEL = "1";
  process.env.AUTH_URL = "https://auth.example.test";
  process.env.MCP_RESOURCE_URL = "http://mcp.example.test/mcp";
  process.env.MCP_EXTRA_RESOURCE_URLS =
    "http://localhost:5174/mcp, http://preview.example.test/mcp";
  process.env.EDGE_CONFIG = "https://edge.example.test/config";
});

after(() => {
  for (const key of keys) {
    const value = previous.get(key);
    if (value === undefined) delete process.env[key];
    else Reflect.set(process.env, key, value);
  }
});

describe("auth app runtime environment", () => {
  it("fills build-time required values and applies production URL defaults", async () => {
    const { env } = await import("../lib/config/env.js");
    assert.equal(env.nodeEnv, "production");
    assert.equal(env.isVercel, true);
    assert.equal(env.databaseUrl, "missing-DATABASE_URL");
    assert.equal(env.betterAuthSecret, "missing-BETTER_AUTH_SECRET");
    assert.equal(env.authSentinel, false);
    assert.equal(env.authUrl, "https://auth.example.test");
    assert.equal(env.publicAppUrl, "https://auth.example.test");
    assert.equal(env.studioUrl, "https://studio.hosanna.live");
    assert.equal(env.planningUrl, "https://planning.hosanna.live");
    assert.equal(env.dbPoolMax, 5);
    assert.equal(env.mcpResourceUrl, "https://mcp.example.test/mcp");
    assert.deepEqual(env.mcpExtraResourceUrls, [
      "http://localhost:5174/mcp",
      "https://preview.example.test/mcp",
    ]);
    assert.equal(env.globalConfig, "https://edge.example.test/config");
    assert.equal(env.emailFrom, "Hosanna <no-reply@hosanna.live>");
  });
});
