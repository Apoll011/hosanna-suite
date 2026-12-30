// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BibleServiceError, PlvictorBibleClient } from "../../src/lib/plvictorBible.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const chapterBody = {
  success: true,
  data: {
    book: "Salmos",
    chapter: 34,
    verses: [
      { verse: 1, text: "Bendirei o SENHOR em todo o tempo.", index: 14391 },
      { verse: 2, text: "Gloriar-se-á no SENHOR a minha alma.", index: 14392 },
    ],
    totalVerses: 2,
    reference: "Salmos 34",
    version: "ara",
  },
};

describe("PlvictorBibleClient", () => {
  it("sends the bearer token and validates and caches versions", async () => {
    const calls: Array<{ url: string; headers: Headers }> = [];
    const client = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: async (input, init) => {
        calls.push({
          url: String(input),
          headers: new Headers(init?.headers),
        });
        return jsonResponse({
          success: true,
          data: {
            versions: [
              { code: "ara", name: "Almeida Revista e Atualizada", available: true },
              { code: "nvi", name: "Nova Versão Internacional", available: true },
            ],
            total: 2,
            currentVersion: null,
          },
        });
      },
    });

    const first = await client.listVersions();
    const second = await client.listVersions();

    assert.equal(first.success, true);
    assert.equal(first.data.versions[0]?.code, "ara");
    assert.equal(second.data.versions.length, 2);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "https://plvictor.com/api/bible/versions");
    assert.equal(calls[0]?.headers.get("authorization"), "Bearer test-key");
  });

  it("always passes an explicit version and encodes book names", async () => {
    const urls: string[] = [];
    const client = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: async (input) => {
        const url = String(input);
        urls.push(url);
        if (url.includes("/books?")) {
          return jsonResponse({
            success: true,
            data: {
              books: [{ name: "Salmos", chapters: 150, verses: 2461 }],
              totalBooks: 1,
              totalVerses: 2461,
              version: "ara",
            },
          });
        }
        return jsonResponse(chapterBody);
      },
    });

    await client.listBooks("ara");
    await client.getChapter("1 Coríntios", 13, "ara");

    assert.equal(urls[0], "https://plvictor.com/api/bible/books?version=ara");
    assert.equal(
      urls[1],
      "https://plvictor.com/api/bible/books/1%20Cor%C3%ADntios/chapters/13?version=ara",
    );
  });

  it("fails with the requested translation error instead of falling back to NVI", async () => {
    const urls: string[] = [];
    const client = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: async (input) => {
        urls.push(String(input));
        return jsonResponse({ success: false, error: "unavailable" }, 500);
      },
    });

    await assert.rejects(
      () => client.getChapter("Salmos", 34, "ara"),
      (error: unknown) =>
        error instanceof BibleServiceError && error.code === "unavailable" && error.status === 500,
    );
    assert.equal(urls.length, 1);
    assert.ok(urls[0]?.includes("version=ara"));
    assert.ok(!urls[0]?.includes("version=nvi"));
  });

  it("returns an individual verse from the chapter response", async () => {
    const client = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: async () => jsonResponse(chapterBody),
    });

    const verse = await client.getVerse("Salmos", 34, 2, "ara");
    assert.equal(verse.data.verse, 2);
    assert.match(verse.data.text, /Gloriar/);

    await assert.rejects(
      () => client.getVerse("Salmos", 34, 99, "ara"),
      (error: unknown) => error instanceof BibleServiceError && error.code === "not_found",
    );
  });

  it("rejects invalid responses from the upstream API", async () => {
    const client = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: async () => jsonResponse({ success: true, data: { wrong: true } }),
    });

    await assert.rejects(
      () => client.getChapter("Salmos", 34, "ara"),
      (error: unknown) => error instanceof BibleServiceError && error.code === "invalid_response",
    );
  });

  it("supports external cancellation and request timeouts", async () => {
    const hangingFetch: typeof fetch = async (_input, init) =>
      await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });

    const controller = new AbortController();
    const abortedClient = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: hangingFetch,
    });
    const pending = abortedClient.getChapter("Salmos", 34, "ara", {
      signal: controller.signal,
    });
    controller.abort();
    await assert.rejects(
      () => pending,
      (error: unknown) => error instanceof BibleServiceError && error.code === "aborted",
    );

    const timeoutClient = new PlvictorBibleClient({
      apiKey: "test-key",
      fetchImpl: hangingFetch,
      timeoutMs: 10,
    });
    await assert.rejects(
      () => timeoutClient.getChapter("Salmos", 34, "ara"),
      (error: unknown) => error instanceof BibleServiceError && error.code === "timeout",
    );
  });

  it("refuses to call the upstream API without an API key", async () => {
    let called = false;
    const client = new PlvictorBibleClient({
      apiKey: "",
      fetchImpl: async () => {
        called = true;
        return jsonResponse({});
      },
    });

    await assert.rejects(
      () => client.listVersions(),
      (error: unknown) => error instanceof BibleServiceError && error.code === "not_configured",
    );
    assert.equal(called, false);
  });
});
