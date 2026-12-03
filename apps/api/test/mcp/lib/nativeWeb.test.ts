// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import {
  nativeWebAuthFromRuntime,
  nativeWebFetch,
  nativeWebSearch,
  type NativeWebAuth,
} from "../../../src/mcp/lib/nativeWeb.js";

afterEach(() => mock.restoreAll());

const auth: NativeWebAuth = {
  provider: "deepseek",
  apiKey: "secret",
  baseUrl: "https://api.deepseek.com/",
};

function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return handler(url, init);
  });
}

describe("nativeWebAuthFromRuntime", () => {
  it("accepts DeepSeek and normalizes the base URL", () => {
    assert.deepEqual(
      nativeWebAuthFromRuntime({
        provider: "deepseek",
        apiKey: "k",
        baseUrl: "https://api.deepseek.com/",
      }),
      { provider: "deepseek", apiKey: "k", baseUrl: "https://api.deepseek.com" },
    );
    assert.deepEqual(
      nativeWebAuthFromRuntime({ provider: "deepseek", apiKey: "k", baseUrl: null }),
      { provider: "deepseek", apiKey: "k", baseUrl: "https://api.deepseek.com" },
    );
  });

  it("rejects providers without native tools", () => {
    for (const provider of ["openai", "anthropic", "google", "openai_compatible"] as const) {
      assert.equal(nativeWebAuthFromRuntime({ provider, apiKey: "k", baseUrl: null }), null);
    }
  });
});

describe("nativeWebSearch", () => {
  it("posts a normalized query and maps results", async () => {
    const fetchMock = mockFetch((url, init) => {
      assert.equal(url, "https://api.deepseek.com/v1/tools/search");
      assert.equal(init?.method, "POST");
      assert.deepEqual(init?.headers, {
        Authorization: "Bearer secret",
        "Content-Type": "application/json",
        Accept: "application/json",
      });
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      assert.equal(body.query, "amazing grace");
      assert.equal(body.count, 50);
      assert.equal(body.ori_question, "hymn");
      assert.equal(body.need_content, true);

      return Response.json({
        results: [
          {
            title: "Amazing Grace",
            url: "https://example.com/grace",
            snippet: "snippet",
            summary: "",
            content: "content",
            site_name: "Example",
            date: "2020-01-01",
            authority: 3,
            rerank_score: 0.9,
          },
          { title: "", url: "https://example.com/empty" },
          { title: "No URL" },
        ],
      });
    });

    const result = await nativeWebSearch(auth, {
      query: "  amazing grace  ",
      count: 100,
      oriQuestion: " hymn ",
      needContent: true,
    });
    assert.equal(result.provider, "deepseek");
    assert.equal(result.hits.length, 1);
    assert.deepEqual(result.hits[0], {
      title: "Amazing Grace",
      url: "https://example.com/grace",
      snippet: "snippet",
      summary: undefined,
      content: "content",
      siteName: "Example",
      date: "2020-01-01",
      authority: 3,
      rerankScore: 0.9,
    });
    assert.equal(fetchMock.mock.callCount(), 1);
  });

  it("defaults the count and supports a base URL that already ends in /v1", async () => {
    mockFetch((url, init) => {
      assert.equal(url, "https://example.com/v1/tools/search");
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      assert.equal(body.count, 10);
      assert.equal(body.ori_question, null);
      assert.equal(body.need_content, false);
      return Response.json({});
    });
    const result = await nativeWebSearch(
      { ...auth, baseUrl: "https://example.com/v1/" },
      { query: "q" },
    );
    assert.deepEqual(result.hits, []);
  });

  it("rejects unsupported providers and empty queries", async () => {
    await assert.rejects(
      () => nativeWebSearch({ ...auth, provider: "openai" }, { query: "q" }),
      /has no native web search API/,
    );
    await assert.rejects(() => nativeWebSearch(auth, { query: "   " }), /query is empty/i);
  });

  it("surfaces structured provider errors", async () => {
    mockFetch(() =>
      Response.json({ error: { message: "Bad key", code: "invalid" } }, { status: 401 }),
    );
    await assert.rejects(
      () => nativeWebSearch(auth, { query: "q" }),
      /Native web search \(deepseek\) error 401: Bad key \(invalid\)/,
    );
  });

  it("falls back to raw text or the status text for non-JSON errors", async () => {
    mockFetch(() => new Response("plain failure", { status: 500 }));
    await assert.rejects(
      () => nativeWebSearch(auth, { query: "q" }),
      /error 500: plain failure/,
    );

    mockFetch(() => new Response("", { status: 502, statusText: "Bad Gateway" }));
    await assert.rejects(
      () => nativeWebSearch(auth, { query: "q" }),
      /error 502: Bad Gateway/,
    );
  });
});

describe("nativeWebFetch", () => {
  it("fetches a page and returns title and content", async () => {
    mockFetch((url, init) => {
      assert.equal(url, "https://api.deepseek.com/v1/tools/fetch");
      assert.deepEqual(JSON.parse(String(init?.body)), {
        url: "https://example.com/page",
      });
      return Response.json({ title: "Page", content: "# Page" });
    });

    assert.deepEqual(await nativeWebFetch(auth, "  https://example.com/page  "), {
      title: "Page",
      content: "# Page",
    });
  });

  it("defaults missing fields and rejects non-http URLs", async () => {
    mockFetch(() => Response.json({}));
    assert.deepEqual(await nativeWebFetch(auth, "https://example.com"), {
      title: "",
      content: "",
    });
    await assert.rejects(
      () => nativeWebFetch(auth, "file:///etc/passwd"),
      /must be http\(s\)/,
    );
    await assert.rejects(
      () => nativeWebFetch({ ...auth, provider: "anthropic" }, "https://example.com"),
      /has no native web fetch API/,
    );
  });

  it("surfaces fetch errors", async () => {
    mockFetch(() => new Response("denied", { status: 403 }));
    await assert.rejects(
      () => nativeWebFetch(auth, "https://example.com"),
      /Native web fetch \(deepseek\) error 403: denied/,
    );
  });
});
