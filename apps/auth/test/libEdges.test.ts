// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { DEFAULT_LOCALE, t } from "../locales/server";
import {
  canUseStorage,
  readJson,
  removeKey,
  writeJson,
} from "../lib/utils/local-storage";
import {
  recordDatabaseAcquireDuration,
  recordDatabaseQueryDuration,
  withRequestMetrics,
} from "../lib/performance/requestMetrics";
import { captchaFetchOptions, captchaRequired } from "../lib/auth/captcha";

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

afterEach(() => {
  mock.restoreAll();
  if (originalLocalStorage)
    Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete (globalThis as { window?: unknown }).window;
});

describe("email locale server", () => {
  it("resolves nested keys, interpolates values, and preserves unknown placeholders", () => {
    assert.equal(DEFAULT_LOCALE, "pt-PT");
    assert.match(
      t("en-US", "error.route_not_found", { method: "GET", path: "/x" }),
      /GET \/x/,
    );
    assert.match(t("pt-PT", "error.route_not_found", { method: "GET" }), /\{\{path\}\}/);
  });

  it("falls back to pt-PT for unknown locales and missing keys", () => {
    assert.match(t("fr-FR", "error.route_not_found", { method: "P", path: "/p" }), /P \/p/);
    assert.equal(t("en-US", "missing.deep.key" as never), "missing.deep.key");
    assert.equal(t("pt-BR", "error.unauthenticated"), t("pt-PT", "error.unauthenticated"));
    assert.equal(t("es", "error.unauthenticated"), t("es-ES", "error.unauthenticated"));
  });
});

describe("local storage helpers", () => {
  function installStorage(getThrows = false, setThrows = false, removeThrows = false) {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem(key: string) {
          if (getThrows) throw new Error("denied");
          return store.get(key) ?? null;
        },
        setItem(key: string, value: string) {
          if (setThrows) throw new Error("quota");
          store.set(key, value);
        },
        removeItem(key: string) {
          if (removeThrows) throw new Error("denied");
          store.delete(key);
        },
      },
    });
    return store;
  }

  it("requires a browser storage pair", () => {
    delete (globalThis as { window?: unknown }).window;
    assert.equal(canUseStorage(), false);
    assert.equal(readJson("x"), null);
    assert.doesNotThrow(() => writeJson("x", 1));
    assert.doesNotThrow(() => removeKey("x"));
  });

  it("round-trips JSON and tolerates missing or malformed entries", () => {
    const store = installStorage();
    assert.equal(canUseStorage(), true);
    assert.equal(readJson("missing"), null);
    store.set("bad", "{oops");
    assert.equal(readJson("bad"), null);

    writeJson("user", { id: "u1" });
    assert.deepEqual(readJson("user"), { id: "u1" });
    removeKey("user");
    assert.equal(readJson("user"), null);
  });

  it("swallows blocked reads and writes", () => {
    installStorage(true, true, true);
    assert.equal(readJson("user"), null);
    assert.doesNotThrow(() => writeJson("user", { id: "u1" }));
    assert.doesNotThrow(() => removeKey("user"));
  });
});

describe("request metrics", () => {
  it("records database timings inside a request and logs completion", async () => {
    const logs: Array<Record<string, unknown>> = [];
    mock.method(console, "info", (line: string) => {
      logs.push(JSON.parse(line) as Record<string, unknown>);
    });
    mock.method(Math, "random", () => 0);

    const response = await withRequestMetrics(
      new Request("https://auth.example.test/api/auth/get-session", {
        method: "POST",
        headers: { "x-vercel-id": "req-1" },
      }),
      "/get-session",
      async () => {
        recordDatabaseAcquireDuration(12.345);
        recordDatabaseAcquireDuration(5);
        recordDatabaseQueryDuration(2.5);
        recordDatabaseQueryDuration(7.5);
        return new Response(null, { status: 204 });
      },
    );

    assert.equal(response.status, 204);
    const entry = logs.at(-1)!;
    assert.equal(entry.event, "auth.http.request.complete");
    assert.equal(entry.requestId, "req-1");
    assert.equal(entry.route, "/get-session");
    assert.equal(entry.method, "POST");
    assert.equal(entry.statusCode, 204);
    assert.equal(entry.databaseAcquireCount, 2);
    assert.equal(entry.databaseAcquireDurationMs, 17.35);
    assert.equal(entry.databaseAcquireMaxMs, 12.35);
    assert.equal(entry.databaseQueryCount, 2);
    assert.equal(entry.databaseQueryDurationMs, 10);
    assert.equal(entry.databaseQueryMaxMs, 7.5);
    assert.equal(typeof entry.requestId, "string");
  });

  it("generates a request id, logs handler failures as 500, and is a no-op outside a request", async () => {
    const logs: Array<Record<string, unknown>> = [];
    mock.method(console, "info", (line: string) => {
      logs.push(JSON.parse(line) as Record<string, unknown>);
    });
    mock.method(Math, "random", () => 0);

    recordDatabaseAcquireDuration(1);
    recordDatabaseQueryDuration(1);
    assert.equal(logs.length, 0);

    await assert.rejects(
      () =>
        withRequestMetrics(new Request("https://auth.example.test/x"), "/x", async () => {
          throw new Error("boom");
        }),
      /boom/,
    );
    const entry = logs.at(-1)!;
    assert.equal(entry.statusCode, 500);
    assert.match(String(entry.requestId), /[0-9a-f-]{10,}/);
  });
});

describe("captcha helpers", () => {
  it("reports configuration state without a Turnstile site key", () => {
    assert.equal(captchaRequired(), false);
    assert.deepEqual(captchaFetchOptions("token"), {
      headers: { "x-captcha-response": "token" },
    });
    assert.equal(captchaFetchOptions(""), undefined);
  });
});
