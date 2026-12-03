// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, before, describe, it, mock } from "node:test";

process.env.YOUTUBE_API_KEY = "test-youtube-key";

type YouTubeModule = typeof import("../../../src/mcp/lib/youtubeSearch.js");

let youtube: YouTubeModule;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function mockFetch(handler: (url: string) => Response | Promise<Response>) {
  return mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return handler(url);
  });
}

afterEach(() => mock.restoreAll());

before(async () => {
  youtube = await import("../../../src/mcp/lib/youtubeSearch.js");
});

describe("getYouTubeDuration", () => {
  it("prefers the YouTube Data API when a key is configured", async () => {
    const fetchMock = mockFetch((url) => {
      assert.match(url, /googleapis\.com\/youtube\/v3\/videos/);
      assert.match(url, /id=dQw4w9WgXcQ/);
      return jsonResponse({
        items: [{ contentDetails: { duration: "PT4M35S" } }],
      });
    });

    const result = await youtube.getYouTubeDuration("https://youtu.be/dQw4w9WgXcQ");
    assert.deepEqual(result, {
      videoId: "dQw4w9WgXcQ",
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      durationSeconds: 275,
      duration: "4:35",
      directive: "{duration: 4:35}",
      provider: "youtube_api",
    });
    assert.equal(fetchMock.mock.callCount(), 1);
  });

  it("falls back to the watch page when the API has no duration", async () => {
    mockFetch((url) => {
      if (url.includes("googleapis.com")) return jsonResponse({ items: [] });
      assert.match(url, /youtube\.com\/watch/);
      return new Response('<script>var x = {"lengthSeconds":"275"};</script>');
    });

    const result = await youtube.getYouTubeDuration("dQw4w9WgXcQ");
    assert.equal(result.provider, "watch_page");
    assert.equal(result.duration, "4:35");
  });

  it("parses unquoted lengthSeconds and approxDurationMs", async () => {
    let call = 0;
    mockFetch((url) => {
      if (url.includes("googleapis.com")) return jsonResponse({ items: [] });
      call += 1;
      return new Response(
        call === 1
          ? '{"lengthSeconds": 3723}'
          : '{"approxDurationMs":"275000"}',
      );
    });

    assert.equal((await youtube.getYouTubeDuration("AAAAAAAAAAA")).duration, "1:02:03");
    const approx = await youtube.getYouTubeDuration("BBBBBBBBBBB");
    assert.equal(approx.durationSeconds, 275);
  });

  it("combines API and watch-page failures into one actionable error", async () => {
    mockFetch((url) => {
      if (url.includes("googleapis.com")) {
        return new Response("quota exceeded", { status: 403 });
      }
      return new Response("nope", { status: 500 });
    });

    await assert.rejects(
      () => youtube.getYouTubeDuration("dQw4w9WgXcQ"),
      (error: Error) => {
        assert.match(error.message, /quota exhausted/);
        assert.match(error.message, /watch page also failed/);
        return true;
      },
    );
  });

  it("reports an invalid API key and still tries the watch page", async () => {
    mockFetch((url) => {
      if (url.includes("googleapis.com")) {
        return new Response("keyInvalid", { status: 400 });
      }
      return new Response('{"lengthSeconds":45}');
    });

    const result = await youtube.getYouTubeDuration("CCCCCCCCCCC");
    assert.equal(result.provider, "watch_page");
    assert.equal(result.duration, "0:45");
  });

  it("explains when neither source exposes a duration", async () => {
    mockFetch((url) =>
      url.includes("googleapis.com")
        ? jsonResponse({ items: [] })
        : new Response("<html>no duration</html>"),
    );
    await assert.rejects(
      () => youtube.getYouTubeDuration("DDDDDDDDDDD"),
      /Could not determine video duration/,
    );
  });

  it("reports the watch-page failure alongside the API failure", async () => {
    mockFetch(() => new Response("nope", { status: 503 }));
    await assert.rejects(
      () => youtube.getYouTubeDuration("EEEEEEEEEEE"),
      /watch page also failed \(YouTube watch page returned 503\)/,
    );
  });

  it("rejects invalid ids before making a request", async () => {
    const fetchMock = mockFetch(() => jsonResponse({}));
    await assert.rejects(
      () => youtube.getYouTubeDuration("not a video"),
      /Invalid YouTube URL or video id/,
    );
    assert.equal(fetchMock.mock.callCount(), 0);
  });
});

describe("searchYouTube", () => {
  it("returns a helpful note when no query can be built", async () => {
    const result = await youtube.searchYouTube({});
    assert.deepEqual(result.hits, []);
    assert.equal(result.query, "");
    assert.equal(result.provider, "youtube_api");
    assert.match(String(result.note), /Provide title, artist, or query/);
  });

  it("maps API search results into directives and trims descriptions", async () => {
    mockFetch(() =>
      jsonResponse({
        items: [
          {
            id: { videoId: "dQw4w9WgXcQ" },
            snippet: {
              title: "Amazing Grace",
              channelTitle: "Hymns",
              description: "x".repeat(300),
              publishedAt: "2020-01-01T00:00:00Z",
            },
          },
          { id: {}, snippet: { title: "No video id" } },
        ],
      }),
    );

    const result = await youtube.searchYouTube({ title: "Amazing Grace", limit: 50 });
    assert.equal(result.provider, "youtube_api");
    assert.equal(result.query, "Amazing Grace");
    assert.equal(result.hits.length, 1);
    assert.equal(result.hits[0]!.videoId, "dQw4w9WgXcQ");
    assert.equal(result.hits[0]!.directive, "{youtube: https://www.youtube.com/watch?v=dQw4w9WgXcQ}");
    assert.equal(result.hits[0]!.description?.length, 240);
    assert.match(String(result.note), /Use hits\[\]\.directive/);
  });

  it("prefers an explicit query and clamps empty hits notes", async () => {
    mockFetch(() => jsonResponse({ items: [] }));
    const result = await youtube.searchYouTube({ title: "ignored", query: "  explicit  " });
    assert.equal(result.query, "explicit");
    assert.deepEqual(result.hits, []);
    assert.match(String(result.note), /no videos/);
  });
});
