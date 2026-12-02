// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { ApiClient, ApiError, unwrapApiResult } from "@hosanna/workspace-data/api/client";

const originalLocalStorage = globalThis.localStorage;

afterEach(() => {
  mock.restoreAll();
  globalThis.localStorage = originalLocalStorage;
});

describe("unwrapApiResult", () => {
  it("returns successful data and uses an empty object for no-content responses", async () => {
    assert.deepEqual(
      await unwrapApiResult({
        data: { id: "song" },
        response: new Response("{}", { status: 200 }),
      }),
      { id: "song" },
    );
    assert.deepEqual(await unwrapApiResult({ response: new Response(null, { status: 204 }) }), {});
  });

  it("normalizes nested, string, and message-only error response bodies", async () => {
    await assert.rejects(
      unwrapApiResult({
        error: { error: { message: "Missing", code: "NOT_FOUND", details: { id: "s1" } } },
        response: new Response(null, { status: 404 }),
      }),
      (error: unknown) => {
        if (!(error instanceof ApiError)) return false;
        assert.equal(error.status, 404);
        assert.equal(error.code, "NOT_FOUND");
        assert.equal(error.message, "Missing");
        assert.deepEqual(error.details, { id: "s1" });
        return true;
      },
    );
    await assert.rejects(
      unwrapApiResult({
        error: { error: "Plain error" },
        response: new Response(null, { status: 400 }),
      }),
      (error: unknown) => error instanceof ApiError && error.message === "Plain error",
    );
    await assert.rejects(
      unwrapApiResult({
        error: { message: "Legacy message" },
        response: new Response(null, { status: 422 }),
      }),
      (error: unknown) =>
        error instanceof ApiError && error.message === "Legacy message" && error.code === undefined,
    );
    await assert.rejects(
      unwrapApiResult({ response: new Response(null, { status: 503 }) }),
      (error: unknown) => error instanceof ApiError && error.message === "Server error (503)",
    );
  });
});

describe("ApiClient request handling", () => {
  it("normalizes base URLs and removes legacy bearer tokens at construction", () => {
    const removed: string[] = [];
    globalThis.localStorage = {
      removeItem: (key: string) => removed.push(key),
    } as unknown as Storage;
    const client = new ApiClient("https://api.example.test/api/");
    assert.equal(client.getBaseURL(), "https://api.example.test/api");
    assert.deepEqual(removed, ["hosanna_access_token", "hosanna_refresh_token"]);
    client.setBaseURL("https://other.example.test/");
    assert.equal(client.getBaseURL(), "https://other.example.test");
  });

  it("builds credentialed URLs, normalizes headers, and parses JSON responses", async () => {
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    const responses = [Response.json({ ok: true }), new Response(null, { status: 204 })];
    mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
      requestUrl = String(input);
      requestInit = init;
      return responses.shift() ?? new Response(null, { status: 204 });
    });
    const client = new ApiClient("https://api.example.test/");
    assert.deepEqual(
      await client.request("/songs", {
        method: "POST",
        headers: { "X-Trace": "trace", Ignored: undefined } as Record<string, string>,
        body: JSON.stringify({ title: "Song" }),
      }),
      { ok: true },
    );
    assert.equal(requestUrl, "https://api.example.test/songs");
    assert.equal(requestInit?.credentials, "include");
    assert.deepEqual(requestInit?.headers, {
      "X-Trace": "trace",
      "Content-Type": "application/json",
    });

    const empty = new ApiClient("https://api.example.test");
    assert.deepEqual(await empty.request("health"), {});
  });

  it("accepts Headers instances and leaves FormData content type to the browser", async () => {
    const requests: RequestInit[] = [];
    mock.method(globalThis, "fetch", async (_input: string | URL | Request, init?: RequestInit) => {
      requests.push(init ?? {});
      return new Response(null, { status: 204 });
    });
    const client = new ApiClient("https://api.example.test");
    const headers = new Headers({ "X-Mode": "headers" });
    await client.request_raw("relative", {
      headers,
      body: new FormData(),
    });
    assert.equal(requests[0]?.credentials, "include");
    assert.equal((requests[0]?.headers as Record<string, string>)["x-mode"], "headers");
    assert.equal("Content-Type" in (requests[0]?.headers as Record<string, string>), false);
    assert.equal((requests[0]?.body as FormData) instanceof FormData, true);
  });

  it("invokes the unauthorized callback only for non-auth 401 responses", async () => {
    const client = new ApiClient("https://api.example.test");
    let unauthorized = 0;
    client.onUnauthorized(() => {
      unauthorized += 1;
    });
    mock.method(globalThis, "fetch", async () =>
      Response.json({ error: "no session" }, { status: 401 }),
    );
    await assert.rejects(client.request_raw("/songs"), { status: 401 });
    await assert.rejects(client.request_raw("/auth/session"), { status: 401 });
    assert.equal(unauthorized, 1);
  });

  it("wraps network errors and handles non-JSON HTTP failures", async () => {
    const client = new ApiClient("https://api.example.test");
    const outcomes: Array<Response | Error> = [
      new Error("connection refused"),
      new Response("not-json", { status: 500 }),
    ];
    mock.method(globalThis, "fetch", async () => {
      const outcome = outcomes.shift();
      if (outcome instanceof Error) throw outcome;
      return outcome ?? new Response(null, { status: 204 });
    });
    await assert.rejects(client.request_raw("/songs"), (error: unknown) => {
      if (!(error instanceof ApiError)) return false;
      assert.equal(error.status, 0);
      assert.equal(error.message, "Network Error: connection refused");
      return true;
    });

    await assert.rejects(client.request_raw("/songs"), (error: unknown) => {
      if (!(error instanceof ApiError)) return false;
      assert.equal(error.status, 500);
      assert.equal(error.message, "Server error (500)");
      return true;
    });
  });
});
