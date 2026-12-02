// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { ProviderError } from "../../../src/mcp/lib/providerError.js";
import { searchWeb } from "../../../src/mcp/lib/webSearch.js";

const htmlResults = `<!doctype html>
<a class="result__a" href="https://example.test/one">One &amp; Only</a>
<div class="result__snippet">A &lt; summary &amp; details</div>
<a class="result__a" href="https://example.test/two">Second</a>
<div class="result__snippet">Second snippet</div>`;

afterEach(() => mock.restoreAll());

function mockFetch(responses: Response[]) {
  const calls: Array<{ input: string; init?: RequestInit }> = [];
  mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ input: String(input), init });
    const response = responses.shift();
    if (!response) throw new Error("unexpected fetch");
    return response;
  });
  return calls;
}

describe("searchWeb query handling", () => {
  it("returns an empty result for blank queries without making requests", async () => {
    const calls = mockFetch([]);
    assert.deepEqual(await searchWeb({ query: " \n\t " }), {
      results: [],
      query: "",
      provider: "duckduckgo",
      note: "Provide a non-empty query.",
    });
    assert.equal(calls.length, 0);
  });

  it("parses DuckDuckGo result titles/snippets and clamps result limits", async () => {
    const calls = mockFetch([new Response(htmlResults, { status: 200 })]);
    const result = await searchWeb({ query: "  hymn  ", limit: 0 });
    assert.equal(result.query, "hymn");
    assert.equal(result.provider, "duckduckgo");
    assert.deepEqual(result.results, [
      {
        title: "One & Only",
        url: "https://example.test/one",
        snippet: "A < summary & details",
      },
    ]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.init?.method, "POST");
    assert.equal(
      (calls[0]?.init?.headers as Record<string, string>)["User-Agent"].includes("Chrome"),
      true,
    );
    assert.equal(calls[0]?.init?.body, "q=hymn");
  });

  it("retries a failed POST with a GET and unwraps redirect URLs", async () => {
    const redirected = `<a class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.test%2Fresult">Result</a>`;
    const calls = mockFetch([
      new Response("blocked", { status: 503 }),
      new Response(redirected, { status: 200 }),
    ]);
    const result = await searchWeb({ query: "song", limit: 5 });
    assert.equal(result.provider, "duckduckgo");
    assert.equal(result.results[0]?.url, "https://example.test/result");
    assert.equal(calls.length, 2);
    assert.equal(calls[1]?.init?.method, undefined);
    assert.equal(new URL(calls[1]!.input).searchParams.get("q"), "song");
  });

  it("skips native search for providers without native capability", async () => {
    const calls = mockFetch([new Response(htmlResults, { status: 200 })]);
    const result = await searchWeb({
      query: "song",
      nativeAuth: {
        provider: "openai",
        apiKey: "unused",
      } as never,
    });
    assert.equal(result.provider, "duckduckgo");
    assert.equal(calls.length, 1);
  });
});

describe("searchWeb fallback providers", () => {
  it("uses DuckDuckGo Instant Answer abstract and nested related topics", async () => {
    const calls = mockFetch([
      new Response("", { status: 200 }),
      Response.json({
        Heading: "Grace",
        AbstractText: "Grace summary",
        AbstractURL: "https://example.test/grace",
        RelatedTopics: [
          { Text: "Amazing Grace - hymn", FirstURL: "https://example.test/hymn" },
          { Topics: [{ Text: "Other subject", FirstURL: "https://example.test/other" }] },
        ],
      }),
    ]);
    const result = await searchWeb({ query: "grace", limit: 5 });
    assert.equal(result.provider, "duckduckgo_ia");
    assert.equal(result.results.length, 3);
    assert.deepEqual(result.results[0], {
      title: "Grace",
      url: "https://example.test/grace",
      snippet: "Grace summary",
    });
    assert.equal(result.results[1]?.title, "Amazing Grace");
    assert.equal(result.results[2]?.title, "Other subject");
    assert.equal(calls.length, 2);
    assert.equal(new URL(calls[1]!.input).searchParams.get("skip_disambig"), "1");
  });

  it("uses Wikipedia when both DuckDuckGo sources are empty", async () => {
    const calls = mockFetch([
      new Response("", { status: 200 }),
      Response.json({}),
      Response.json([
        "query",
        ["First", "No link"],
        ["First description", "No URL"],
        ["https://en.wikipedia.org/wiki/First", ""],
      ]),
    ]);
    const result = await searchWeb({ query: "query", limit: 4 });
    assert.equal(result.provider, "wikipedia");
    assert.deepEqual(result.results, [
      {
        title: "First",
        url: "https://en.wikipedia.org/wiki/First",
        snippet: "First description",
      },
    ]);
    assert.equal(calls.length, 3);
  });

  it("aggregates provider failures into a structured error", async () => {
    mockFetch([
      new Response("down", { status: 503 }),
      new Response("down", { status: 503 }),
      new Response("down", { status: 502 }),
      new Response("down", { status: 500 }),
    ]);
    await assert.rejects(searchWeb({ query: "query" }), (error: unknown) => {
      assert.ok(error instanceof ProviderError);
      assert.equal(error.provider, "web_search");
      assert.equal(error.kind, "unavailable");
      assert.match(error.message, /duckduckgo/);
      assert.match(error.message, /Wikipedia/);
      return true;
    });
  });
});
