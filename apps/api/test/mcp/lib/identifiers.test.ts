// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { McpToolError } from "../../../src/mcp/lib/toolErrors.js";
import {
  assertIdentifier,
  eventIdCandidates,
  getOrgRuntimeProfile,
  loadAgendaEvent,
  resolveOrgMembers,
  updateAgendaEventCas,
} from "../../../src/mcp/lib/identifiers.js";
import { createMockDb, eventRow, makeCtx, memberRow } from "../helpers/mockDb.js";

const UUID = "11111111-1111-4111-8111-111111111111";
const EVT = `evt-${UUID}`;

function toolError(fn: () => unknown): McpToolError {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof McpToolError);
    return error;
  }
  throw new Error("Expected McpToolError");
}

describe("identifier helpers", () => {
  it("accepts UUIDs, prefixed canonical events, and Better Auth member ids", () => {
    assert.equal(assertIdentifier(EVT, "agendaEvent"), EVT);
    assert.equal(assertIdentifier("mem_abc123", "member"), "mem_abc123");
    assert.equal(assertIdentifier(UUID, "service"), UUID);
  });

  it("rejects malformed, empty, spaced, and injected identifiers with structured errors", () => {
    for (const bad of ["", "   ", "evt bad", "../etc", "a".repeat(129)]) {
      const error = toolError(() => assertIdentifier(bad, "agendaEvent", "eventId"));
      assert.equal(error.canonicalCode, "INVALID_IDENTIFIER");
      assert.equal(error.entity, "agendaEvent");
      assert.equal(error.identifier, bad);
      assert.equal(error.field, "eventId");
      assert.ok(error.suggestedAction?.includes("exact identifier"));
    }
  });

  it("builds fallback candidates both ways without losing the exact id", () => {
    assert.deepEqual(eventIdCandidates(EVT), [EVT, UUID]);
    assert.deepEqual(eventIdCandidates(UUID), [UUID, EVT]);
    assert.deepEqual(eventIdCandidates("custom-event"), ["custom-event"]);
  });
});

describe("agenda event resolution", () => {
  it("loads an event by exact evt- id and falls back for UUID callers", async () => {
    const db = createMockDb({ agendaEvent: [eventRow({ id: EVT })] });
    const ctx = makeCtx(db);
    const exact = await loadAgendaEvent<{ id: string }>(ctx, EVT);
    assert.equal(exact.id, EVT);
    const byUuid = await loadAgendaEvent<{ id: string }>(ctx, UUID);
    assert.equal(byUuid.id, EVT);
  });

  it("returns NOT_FOUND with identifier and suggested action, and hides deleted rows", async () => {
    const db = createMockDb({ agendaEvent: [eventRow({ id: EVT, deleted: true })] });
    const ctx = makeCtx(db);
    await assert.rejects(
      () => loadAgendaEvent(ctx, EVT),
      (error: unknown) => {
        assert.ok(error instanceof McpToolError);
        assert.equal(error.canonicalCode, "NOT_FOUND");
        assert.equal(error.identifier, EVT);
        assert.match(error.suggestedAction ?? "", /agenda_list/);
        return true;
      },
    );
  });

  it("uses optimistic concurrency and surfaces the refreshed event on stale writes", async () => {
    const row = eventRow({ id: EVT, updatedAt: new Date("2026-01-01T00:00:00.000Z") });
    const db = createMockDb({ agendaEvent: [row] });
    const ctx = makeCtx(db);
    const updated = await updateAgendaEventCas<{ id: string; title: string }>(ctx, row, {
      title: "New title",
    });
    assert.equal(updated.title, "New title");
    await assert.rejects(
      () => updateAgendaEventCas(ctx, row, { title: "Stale write" }),
      (error: unknown) => {
        assert.ok(error instanceof McpToolError);
        assert.equal(error.canonicalCode, "CONCURRENT_MODIFICATION");
        assert.equal(error.retryable, true);
        assert.equal((error.current as { title?: string })?.title, "New title");
        return true;
      },
    );
  });
});

describe("organization member resolution", () => {
  it("deduplicates and validates memberIds against the active organization", async () => {
    const db = createMockDb({
      members: [
        memberRow({ id: "mem-tiago-1", name: "Tiago Inês" }),
        memberRow({ id: "mem-tiago-2", name: "Tiago Inês" }),
        { ...memberRow({ id: "mem-foreign" }), organizationId: "org-other" },
      ],
    });
    const ctx = makeCtx(db);
    const resolved = await resolveOrgMembers(ctx, [
      "mem-tiago-1",
      "mem-tiago-2",
      "mem-tiago-1",
    ]);
    assert.deepEqual(
      resolved.map((member) => member.memberId),
      ["mem-tiago-1", "mem-tiago-2"],
    );
    assert.equal(resolved[0]!.name, "Tiago Inês");

    await assert.rejects(
      () => resolveOrgMembers(ctx, ["mem-tiago-1", "mem-foreign", "mem-missing"]),
      (error: unknown) => {
        assert.ok(error instanceof McpToolError);
        assert.equal(error.canonicalCode, "MEMBER_NOT_IN_ORGANISATION");
        assert.deepEqual((error.details as { missingMemberIds: string[] }).missingMemberIds, [
          "mem-foreign",
          "mem-missing",
        ]);
        assert.equal(error.identifier, "mem-foreign");
        return true;
      },
    );
    await assert.rejects(
      () => resolveOrgMembers(ctx, []),
      (error: unknown) => error instanceof McpToolError && error.canonicalCode === "INVALID_INPUT",
    );
    assert.deepEqual(await resolveOrgMembers(ctx, [], { allowEmpty: true }), []);
  });
});

describe("organization runtime profile", () => {
  it("reads org timezone and locale from metadata with safe fallbacks", async () => {
    const db = createMockDb({
      organizations: [
        {
          id: "org-1",
          name: "Igreja Batista em Arruda dos Vinhos",
          slug: "ibav",
          metadata: JSON.stringify({
            settings: { general: { locale: "pt-PT", timezone: "Europe/Lisbon" } },
          }),
        },
      ],
    });
    const profile = await getOrgRuntimeProfile(makeCtx(db, { locale: "en-US" }));
    assert.equal(profile.timezone, "Europe/Lisbon");
    assert.equal(profile.locale, "pt-PT");
    assert.equal(profile.name, "Igreja Batista em Arruda dos Vinhos");

    const fallback = await getOrgRuntimeProfile(
      makeCtx(createMockDb(), { locale: "es-ES" }),
    );
    assert.equal(fallback.timezone, "Europe/Lisbon");
    assert.equal(fallback.locale, "es-ES");
  });
});
