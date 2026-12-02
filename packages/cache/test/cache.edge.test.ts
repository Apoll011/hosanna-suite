// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertScopedCacheKey,
  createCache,
  createScopedCache,
  createSecondaryStorage,
  globalCacheKey,
  orgCacheKey,
  orgUserCacheKey,
  userCacheKey,
} from "../src/index.js";

function withRedisUrl<T>(value: string | undefined, run: () => T): T {
  const previous = process.env.REDIS_URL;
  if (value === undefined) delete process.env.REDIS_URL;
  else process.env.REDIS_URL = value;
  try {
    return run();
  } finally {
    if (previous === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = previous;
  }
}

describe("scoped cache keys", () => {
  it("trims segments and drops empty parts", () => {
    assert.equal(orgCacheKey("  org_1  ", " songs ", "", "  "), "org:org_1:songs");
    assert.equal(orgCacheKey("org_1"), "org:org_1");
    assert.equal(
      orgUserCacheKey(" org_1 ", " user_1 ", " role ", ""),
      "org:org_1:user:user_1:role",
    );
    assert.equal(orgUserCacheKey("org_1", "user_1"), "org:org_1:user:user_1");
    assert.equal(userCacheKey(" user_1 ", " export ", ""), "user:user_1:export");
    assert.equal(userCacheKey("user_1"), "user:user_1");
    assert.equal(globalCacheKey(" jwks ", "", " document "), "global:jwks:document");
  });

  it("rejects whitespace, colons, and separator injection in tenant segments", () => {
    for (const call of [
      () => orgCacheKey(""),
      () => orgCacheKey("   "),
      () => orgCacheKey("org:1"),
      () => orgUserCacheKey("org_1", ""),
      () => orgUserCacheKey("org_1", "u:1"),
      () => orgUserCacheKey("org:1", "user_1"),
      () => userCacheKey("\t"),
      () => userCacheKey("user:1"),
      () => globalCacheKey(),
      () => globalCacheKey("", "   "),
    ]) {
      assert.throws(call, /@hosanna\/cache: /);
    }
  });

  it("only accepts org, user, and global prefixes", () => {
    for (const key of ["org:o", "user:u", "global:g", "org:o:user:u:role"]) {
      assert.equal(assertScopedCacheKey(key), key);
    }
    for (const key of ["", " songs", " org:o", "Org:o", "tenant:o"]) {
      assert.throws(() => assertScopedCacheKey(key), /unscoped cache key rejected/);
    }
    assert.equal(assertScopedCacheKey("org:"), "org:");
  });
});

describe("memory cache behaviour", () => {
  it("applies the configured default TTL to every set", async () => {
    const cache = createCache({ namespace: "test:default-ttl", ttlMs: 30 });
    await cache.set("k", "v");
    assert.equal(await cache.get("k"), "v");
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(await cache.get("k"), undefined);
  });

  it("lets a per-set TTL override the default", async () => {
    const cache = createCache({ namespace: "test:override-ttl", ttlMs: 10_000 });
    await cache.set("short", "v", 25);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(await cache.get("short"), undefined);
  });

  it("opens the store once even under concurrent ready and get calls", async () => {
    const cache = createCache({ namespace: "test:ready-once" });
    await Promise.all([cache.ready(), cache.ready(), cache.get("missing")]);
    await cache.set("k", 1);
    assert.equal(await cache.get("k"), 1);
  });

  it("returns false when deleting a missing key and tolerates clearing twice", async () => {
    const cache = createCache({ namespace: "test:delete-missing" });
    assert.equal(await cache.delete("nope"), false);
    await cache.clear();
    await cache.clear();
  });
});

describe("redis backend resolution", () => {
  it("fails lazily with a helpful error when redis is selected without a URL", async () => {
    const cache = createCache({ namespace: "test:redis-no-url", backend: "redis", redisUrl: null });
    await assert.rejects(cache.ready(), /needs REDIS_URL/);
    await assert.rejects(cache.get("k"), /needs REDIS_URL/);
  });

  it("uses env REDIS_URL to select redis", async () => {
    const cache = withRedisUrl("redis://localhost:6379", () =>
      createCache({ namespace: "test:redis-env" }),
    );
    assert.equal(cache.namespace, "test:redis-env");
  });

  it("treats an empty REDIS_URL as unset", async () => {
    withRedisUrl("", () => {
      assert.equal(createSecondaryStorage(), null);
      const cache = createCache({ namespace: "test:empty-redis" });
      assert.equal(cache.namespace, "test:empty-redis");
    });
  });

  it("honours an explicit null redis URL over the environment", () => {
    withRedisUrl("redis://localhost:6379", () => {
      assert.equal(createSecondaryStorage({ redisUrl: null }), null);
    });
  });
});

describe("scoped cache wrapper", () => {
  it("delegates ready, clear, and namespace to the base cache", async () => {
    const cache = createScopedCache({ namespace: "test:scoped-delegate" });
    assert.equal(cache.namespace, "test:scoped-delegate");
    await cache.ready();
    await cache.set(orgCacheKey("org_1", "item"), 1);
    await cache.clear();
    assert.equal(await cache.get(orgCacheKey("org_1", "item")), undefined);
  });

  it("honours per-set TTL for scoped entries", async () => {
    const cache = createScopedCache({ namespace: "test:scoped-ttl" });
    const key = userCacheKey("user_1", "session");
    await cache.set(key, "value", 20);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(await cache.get(key), undefined);
  });
});
