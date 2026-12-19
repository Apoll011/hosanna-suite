// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../src/utils/errors.js";
import { ProviderError } from "../../../src/mcp/lib/providerError.js";
import { IdempotencyConflictError } from "../../../src/mcp/lib/idempotency.js";
import { ResourceAccessError } from "../../../src/mcp/lib/resourceAccess.js";
import {
  FULL_CONTENT_MAX,
  SEARCH_CONTENT_MAX,
  clipContent,
} from "../../../src/mcp/lib/contentClip.js";
import {
  providerSupportsNativeFetch,
  providerSupportsNativeSearch,
} from "../../../src/mcp/lib/nativeWebCapabilities.js";
import { validateServicePlan } from "../../../src/mcp/lib/serviceElements.js";
import {
  FOLDER_COLOR_IDS,
  FOLDER_ICON_IDS,
  shouldStudioSyncAfterTool,
} from "../../../src/mcp/lib/studioUi.js";
import { isToolError, mapToolError, toolError } from "../../../src/mcp/lib/toolErrors.js";
import {
  recentToolTimings,
  recordToolTiming,
  toolTimingSummary,
} from "../../../src/mcp/lib/toolMetrics.js";

describe("MCP content clipping", () => {
  it("returns short, empty, and exactly-at-limit content unchanged", () => {
    for (const content of ["", "short", "x".repeat(8_000)]) {
      assert.deepEqual(clipContent(content, 8_000), {
        content,
        truncated: false,
        contentLength: content.length,
      });
    }
    assert.equal(SEARCH_CONTENT_MAX, 8_000);
    assert.equal(FULL_CONTENT_MAX, 100_000);
  });

  it("clips only over-limit content and reports original length", () => {
    const content = "abcdefgh";
    assert.deepEqual(clipContent(content, 4), {
      content: "abcd",
      truncated: true,
      contentLength: 8,
    });
    assert.deepEqual(clipContent(content, 0), {
      content: "",
      truncated: true,
      contentLength: 8,
    });
  });
});

describe("native web provider capabilities", () => {
  it("enables native search and fetch only for DeepSeek", () => {
    for (const provider of [
      "deepseek",
      "openai",
      "anthropic",
      "google",
      "openai_compatible",
    ] as const) {
      assert.equal(providerSupportsNativeSearch(provider), provider === "deepseek");
      assert.equal(providerSupportsNativeFetch(provider), provider === "deepseek");
    }
  });
});

describe("Studio UI synchronization hints", () => {
  it("lists unique known IDs and normalizes dotted tool names", () => {
    assert.equal(FOLDER_ICON_IDS.length, new Set(FOLDER_ICON_IDS).size);
    assert.equal(FOLDER_COLOR_IDS.length, new Set(FOLDER_COLOR_IDS).size);
    for (const name of [
      "folders.create",
      "collections.add_songs",
      "songs.save",
      "services.restore",
      "agenda.update",
      "trash.restore",
      "studio.sync",
    ]) {
      assert.equal(shouldStudioSyncAfterTool(name), true, name);
    }
    assert.equal(shouldStudioSyncAfterTool("songs.search"), false);
    assert.equal(shouldStudioSyncAfterTool("unknown.tool"), false);
  });
});

describe("MCP service plan validation", () => {
  it("returns all schema errors without querying song records", async () => {
    let lookups = 0;
    const result = await validateServicePlan(
      [
        { id: "", type: "song", title: "", songId: "not-a-uuid" },
        { id: "valid", type: "song", title: "Song" },
      ],
      {
        getById: async () => {
          lookups += 1;
        },
      } as never,
    );
    assert.equal(result.ok, false);
    assert.ok(result.errors.length >= 4);
    assert.deepEqual(result.warnings, []);
    assert.deepEqual(result.missingSongIds, []);
    assert.equal(result.durationUnit, "seconds");
    assert.equal(lookups, 0);
  });

  it("reports missing songs, duplicate positions, empty scriptures, and suspicious durations", async () => {
    const lookups: string[] = [];
    const result = await validateServicePlan(
      [
        {
          id: "s1",
          type: "song",
          title: "Missing song",
          songId: "00000000-0000-4000-8000-000000000001",
          position: 1,
          duration: 20,
        },
        {
          id: "s2",
          type: "song",
          title: "Short song",
          songId: "00000000-0000-4000-8000-000000000002",
          position: 1,
          duration: 40,
        },
        { id: "scripture", type: "scripture", title: "Reading", position: 3 },
        { id: "message", type: "message", title: "Long message", duration: 9_001 },
        {
          id: "hour",
          type: "song",
          title: "Long song",
          songId: "00000000-0000-4000-8000-000000000003",
          duration: 3_601,
        },
      ],
      {
        getById: async (id: string) => {
          lookups.push(id);
          if (id.endsWith("0001")) throw new Error("not found");
          return { id };
        },
      } as never,
    );
    assert.equal(result.ok, false);
    assert.deepEqual(result.missingSongIds, ["00000000-0000-4000-8000-000000000001"]);
    assert.deepEqual(lookups, [
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000002",
      "00000000-0000-4000-8000-000000000003",
    ]);
    assert.ok(result.warnings.some((warning) => warning.includes("Duplicate position 1")));
    assert.ok(result.warnings.some((warning) => warning.includes("has no passage or content")));
    assert.ok(result.warnings.some((warning) => warning.includes("looks like minutes")));
    assert.ok(result.warnings.some((warning) => warning.includes(">1h")));
    assert.ok(result.warnings.some((warning) => warning.includes("unusually long")));

    const shortSongs = await validateServicePlan(
      [
        {
          id: "short1",
          type: "song",
          title: "Short 1",
          songId: "00000000-0000-4000-8000-000000000011",
          duration: 20,
        },
        {
          id: "short2",
          type: "song",
          title: "Short 2",
          songId: "00000000-0000-4000-8000-000000000012",
          duration: 40,
        },
      ],
      { getById: async (id: string) => ({ id }) } as never,
    );
    assert.ok(shortSongs.warnings.some((warning) => warning.includes("stored as minutes")));
  });

  it("accepts known song versions and warns on unknown ones", async () => {
    const content =
      "{title: Test}\n{start_of_version: Acoustic}\n{key: C}\n[C]Hi\n{end_of_version}";
    const songService = {
      getById: async (id: string) => ({ id, content }),
    } as never;
    const element = {
      id: "song",
      type: "song" as const,
      title: "Test",
      songId: "00000000-0000-4000-8000-000000000001",
      variantId: "acoustic",
    };

    const known = await validateServicePlan([element], songService);
    assert.equal(known.ok, true);
    assert.deepEqual(
      known.warnings.filter((warning) => warning.includes("version")),
      [],
    );

    const unknown = await validateServicePlan(
      [{ ...element, variantId: "brass-band" }],
      songService,
    );
    assert.equal(unknown.ok, true);
    assert.ok(
      unknown.warnings.some(
        (warning) => warning.includes("not found") && warning.includes("acoustic"),
      ),
    );
  });

  it("accepts an empty service and a fully resolvable plan", async () => {
    assert.deepEqual(await validateServicePlan(null, { getById: async () => null } as never), {
      ok: true,
      errors: [],
      warnings: [],
      missingSongIds: [],
      durationUnit: "seconds",
    });
    const result = await validateServicePlan(
      [{ id: "song", type: "song", title: "Song", songId: "00000000-0000-4000-8000-000000000001" }],
      { getById: async (id: string) => ({ id }) } as never,
    );
    assert.equal(result.ok, true);
    assert.deepEqual(result.errors, []);
  });
});

describe("MCP tool error normalization", () => {
  it("keeps explicit canonical codes and defaults retryable to false", () => {
    assert.deepEqual(
      toolError({
        code: "invalid",
        canonicalCode: "VALIDATION_ERROR",
        message: "Bad argument",
        field: "limit",
      }),
      {
        error: true,
        code: "invalid",
        canonicalCode: "VALIDATION_ERROR",
        message: "Bad argument",
        field: "limit",
        hint: undefined,
        details: undefined,
        retryable: false,
        provider: undefined,
        current: undefined,
      },
    );
  });

  it("maps resource, idempotency, provider, app, and string errors", () => {
    const trashed = mapToolError(
      new ResourceAccessError("TRASHED", "In trash", { id: "s1", kind: "song" }),
    );
    assert.equal(trashed.code, "trashed");
    assert.equal(trashed.canonicalCode, "TRASHED");
    assert.match(trashed.hint ?? "", /songs_restore/);
    assert.deepEqual((trashed.details as { id: string }).id, "s1");

    assert.equal(
      mapToolError(new ResourceAccessError("NOT_FOUND", "Gone", { id: "s2", kind: "song" })).code,
      "not_found",
    );
    assert.equal(mapToolError(new IdempotencyConflictError("reuse")).field, "clientRequestId");
    assert.equal(
      mapToolError(new ProviderError("musicbrainz", "slow", "rate_limited")).retryable,
      true,
    );
    assert.equal(mapToolError(new ProviderError("youtube", "bad auth", "auth")).retryable, false);
    assert.equal(mapToolError(new ProviderError("web", "down")).code, "provider_unavailable");
    assert.equal(
      mapToolError(AppError.conflict("stale"), { current: { updatedAt: "now" } }).canonicalCode,
      "STALE",
    );
    assert.equal(mapToolError(AppError.forbidden()).code, "permission_denied");
    assert.equal(mapToolError(AppError.subscriptionRequired()).code, "subscription_required");
    assert.equal(mapToolError(AppError.notFound("SONG_NOT_FOUND", "missing")).code, "not_found");
    assert.equal(
      mapToolError(AppError.badRequest("invalid", { field: "name" })).code,
      "validation_error",
    );
    assert.equal(mapToolError(new Error("too many requests")).retryable, true);
    assert.equal(mapToolError(new Error("unexpected")).code, "internal_error");
    assert.equal(mapToolError(null).message, "Unknown error");
  });

  it("validates tool error envelopes without accepting arbitrary objects", () => {
    assert.equal(isToolError(toolError({ code: "not_found", message: "missing" })), true);
    assert.equal(isToolError({ error: true, code: "x" }), true);
    assert.equal(isToolError({ error: false, code: "x" }), false);
    assert.equal(isToolError({ error: true }), false);
    assert.equal(isToolError(null), false);
  });
});

describe("MCP tool timing ring buffer", () => {
  it("summarizes sorted percentiles and returns recent samples", () => {
    for (const duration of [80, 10, 40, 20]) {
      recordToolTiming("songs.get", duration, duration !== 40);
    }
    const summary = toolTimingSummary();
    assert.ok(summary.sampleCount >= 4);
    assert.deepEqual(summary.byTool["songs.get"], { count: 4, p50Ms: 20, p95Ms: 40 });
    const recent = recentToolTimings(2);
    assert.deepEqual(
      recent.map(({ durationMs }) => durationMs),
      [40, 20],
    );
    assert.equal(recent[0]?.ok, false);
    assert.deepEqual(recentToolTimings(0), []);
    assert.deepEqual(recentToolTimings(-2), []);
    assert.deepEqual(recentToolTimings(Number.NaN), []);
  });

  it("caps storage at one hundred observations", () => {
    for (let index = 0; index < 105; index += 1) recordToolTiming(`tool-${index}`, index);
    const recent = recentToolTimings(200);
    assert.equal(recent.length, 100);
    assert.equal(recent[0]?.tool, "tool-5");
    assert.equal(recent.at(-1)?.tool, "tool-104");
  });
});
