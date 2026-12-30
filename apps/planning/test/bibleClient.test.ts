import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { configureApiClient } from "@hosanna/workspace-data/api";
import {
  BibleClientError,
  clearBibleClientCache,
  getBibleChapter,
  listBibleVersions,
} from "../src/lib/bible/plvictorClient";

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearBibleClientCache();
});

describe("Planning Bible API client", () => {
  it("filters unavailable translations and caches versions", async () => {
    let calls = 0;
    configureApiClient("https://api.example.test/api");
    globalThis.fetch = async () => {
      calls += 1;
      return jsonResponse({
        success: true,
        data: {
          versions: [
            { code: "ara", name: "Almeida Revista e Atualizada", available: true },
            { code: "kjv", name: "King James Version", available: false },
          ],
        },
      });
    };

    const versions = await listBibleVersions();
    const cached = await listBibleVersions();
    assert.deepEqual(
      versions.map((version) => version.code),
      ["ara"],
    );
    assert.equal(cached.length, 1);
    assert.equal(calls, 1);
  });

  it("requests encoded book names and explicit translations", async () => {
    const urls: string[] = [];
    configureApiClient("https://api.example.test/api");
    globalThis.fetch = async (input) => {
      urls.push(String(input));
      return jsonResponse({
        success: true,
        data: {
          book: "1 Coríntios",
          chapter: 13,
          verses: [{ verse: 1, text: "Ainda que eu fale", index: 1 }],
          totalVerses: 1,
          reference: "1 Coríntios 13",
          version: "ara",
        },
      });
    };

    await getBibleChapter("1 Coríntios", 13, "ara");
    assert.equal(
      urls[0],
      "https://api.example.test/api/bible/books/1%20Cor%C3%ADntios/chapters/13?version=ara",
    );
  });

  it("maps missing passages to a not_found error", async () => {
    configureApiClient("https://api.example.test/api");
    globalThis.fetch = async () =>
      jsonResponse({ error: { code: "BIBLE_NOT_FOUND", message: "not found" } }, 404);

    await assert.rejects(
      () => getBibleChapter("Salmos", 34, "ara"),
      (error: unknown) => error instanceof BibleClientError && error.code === "not_found",
    );
  });

  it("rejects malformed responses at runtime", async () => {
    configureApiClient("https://api.example.test/api");
    globalThis.fetch = async () => jsonResponse({ success: true, data: { broken: true } });

    await assert.rejects(
      () => getBibleChapter("Salmos", 34, "ara"),
      (error: unknown) => error instanceof BibleClientError && error.code === "invalid_response",
    );
  });
});
