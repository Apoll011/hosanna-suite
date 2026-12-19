// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

const base = { ...process.env };
let caseId = 0;

function setEnv(overrides: Record<string, string | undefined>) {
  for (const key of Object.keys(base)) delete process.env[key];
  Object.assign(process.env, base);
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  caseId += 1;
  return `../../src/config/env.js?env-case=${caseId}`;
}

afterEach(() => {
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, base);
});

describe("env config", () => {
  it("normalizes cross-origin auth URLs to https", async () => {
    const module = await import(
      setEnv({
        AUTH_URL: "http://auth.example.test///",
        DATABASE_URL: "postgresql://db",
        PUBLIC_APP_URL: "https://app.hosanna.live",
        BETTER_AUTH_SECRET: "secret",
        PORT: "4321",
        CORS_ORIGIN: " https://one.test, ,https://two.test ",
        REDIS_URL: "redis://cache",
        CRON_SECRET: "cron",
        AI_SETTINGS_ENCRYPTION_KEY: "f".repeat(64),
        NODE_ENV: "production",
      })
    );
    assert.equal(module.env.authUrl, "https://auth.example.test");
    assert.equal(module.env.authIssuer, "https://auth.example.test");
    assert.equal(module.env.publicAuthUrl, "https://auth.example.test");
    assert.equal(module.env.port, 4321);
    assert.equal(module.env.rateLimitDisabled, false);
    assert.deepEqual(module.env.corsOriginExtra, ["https://one.test", "https://two.test"]);
    assert.equal(module.env.redisUrl, "redis://cache");
    assert.equal(module.env.cronSecret, "cron");
    assert.equal(module.env.aiSettingsEncryptionKey, "f".repeat(64));
  });

  it("keeps loopback URLs and invalid URL strings", async () => {
    const loopback = await import(
      setEnv({
        AUTH_URL: "http://localhost:5174/",
        DATABASE_URL: "postgresql://db",
        PUBLIC_APP_URL: "http://localhost:3000",
        BETTER_AUTH_SECRET: "secret",
      })
    );
    assert.equal(loopback.env.authUrl, "http://localhost:5174");

    const invalid = await import(
      setEnv({
        AUTH_URL: "not a url///",
        DATABASE_URL: "postgresql://db",
        PUBLIC_APP_URL: "http://localhost:3000",
        BETTER_AUTH_SECRET: "secret",
      })
    );
    assert.equal(invalid.env.authUrl, "not a url");
  });

  it("uses the explicitly configured auth origin in Vercel deployments", async () => {
    const module = await import(
      setEnv({
        AUTH_URL: "https://auth.hosanna.live",
        PUBLIC_APP_URL: "https://suite.hosanna.live",
        DATABASE_URL: "postgresql://db",
        BETTER_AUTH_SECRET: "secret",
        VERCEL: "1",
      })
    );
    assert.equal(module.env.authUrl, "https://auth.hosanna.live");
    assert.equal(module.env.authIssuer, "https://auth.hosanna.live");
    assert.equal(module.env.isVercel, true);
    assert.equal(module.env.dbPoolMax, 5);
  });

  it("requires AUTH_URL instead of treating the API origin as the auth origin", async () => {
    await assert.rejects(
      () =>
        import(
          setEnv({
            AUTH_URL: undefined,
            PUBLIC_APP_URL: "https://api.hosanna.live",
            DATABASE_URL: "postgresql://db",
            BETTER_AUTH_SECRET: "secret",
          })
        ),
      /Missing required environment variable: AUTH_URL/,
    );
  });

  it("uses the long-running pool default outside Vercel", async () => {
    const module = await import(
      setEnv({
        AUTH_URL: "https://auth.hosanna.live",
        PUBLIC_APP_URL: "https://suite.hosanna.live",
        DATABASE_URL: "postgresql://db",
        BETTER_AUTH_SECRET: "secret",
        VERCEL: undefined,
        DB_POOL_MAX: undefined,
        RATE_LIMIT_DISABLED: "true",
      })
    );
    assert.equal(module.env.dbPoolMax, 20);
    assert.equal(module.env.isVercel, false);
    assert.equal(module.env.rateLimitDisabled, true);
  });

  it("throws when no auth origin can be resolved", async () => {
    await assert.rejects(
      () =>
        import(
          setEnv({
            AUTH_URL: undefined,
            PUBLIC_APP_URL: undefined,
            DATABASE_URL: "postgresql://db",
            BETTER_AUTH_SECRET: "secret",
          })
        ),
      /AUTH_URL/,
    );
  });

  it("throws when a required key is missing", async () => {
    await assert.rejects(
      () =>
        import(
          setEnv({
            AUTH_URL: "https://auth.hosanna.live",
            PUBLIC_APP_URL: "https://suite.hosanna.live",
            DATABASE_URL: undefined,
            BETTER_AUTH_SECRET: "secret",
          })
        ),
      /DATABASE_URL/,
    );
  });
});
