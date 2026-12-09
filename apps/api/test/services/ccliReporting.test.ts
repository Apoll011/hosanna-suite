// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCcliReport,
  currentMonthKey,
  monthPeriod,
  reportContentHash,
  reportToCsv,
  resolvePeriod,
  resolveSongCcli,
  usageKeyForService,
  type ServiceInput,
  type SongInput,
  type UsageRecordInput,
} from "../../src/lib/ccliReporting.js";

const songA: SongInput = {
  id: "song-a",
  title: "Amazing Grace",
  artist: "John Newton",
  ccliSongNumber: "22025",
  content: "",
  deleted: false,
};

const songB: SongInput = {
  id: "song-b",
  title: "Digno és Tu",
  artist: "Unknown",
  ccliSongNumber: null,
  content: "{ccli: 7654321}",
  deleted: false,
};

const service1: ServiceInput = {
  id: "svc-1",
  name: "Sunday Morning",
  date: "2026-11-01T00:00:00.000Z",
  draft: false,
  archived: false,
  deleted: false,
  elements: [
    { id: "el-1", type: "song", songId: "song-a" },
    { id: "el-2", type: "song", songId: "song-a" },
    { id: "el-3", type: "song", songId: "song-b" },
  ],
};

function record(overrides: Partial<UsageRecordInput>): UsageRecordInput {
  return {
    id: "rec-1",
    serviceId: "svc-1",
    serviceElementId: "el-1",
    songId: "song-a",
    usageCategory: "church_copyright",
    occurredOn: "2026-11-01T00:00:00.000Z",
    quantity: 1,
    songTitle: "Amazing Grace",
    songAuthors: "John Newton",
    ccliSongNumber: "22025",
    source: "confirmed_service",
    reference: "Sunday Morning (2026-11-01)",
    notes: null,
    ...overrides,
  };
}

function report(
  overrides: {
    records?: UsageRecordInput[];
    services?: ServiceInput[];
    songs?: SongInput[];
    categories?: Array<"church_copyright" | "streaming">;
  } = {},
) {
  return buildCcliReport({
    period: { from: "2026-11-01", to: "2026-11-30" },
    timezone: "Europe/Lisbon",
    territory: "PT",
    categories: overrides.categories ?? ["church_copyright"],
    records: overrides.records ?? [],
    services: overrides.services ?? [],
    songs: overrides.songs ?? [songA, songB],
  });
}

describe("CCLI reporting periods", () => {
  it("builds inclusive calendar months", () => {
    assert.deepEqual(monthPeriod("2026-02"), { from: "2026-02-01", to: "2026-02-28" });
    assert.deepEqual(monthPeriod("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
    assert.deepEqual(monthPeriod("2026-12"), { from: "2026-12-01", to: "2026-12-31" });
    assert.throws(() => monthPeriod("2026-13"));
  });

  it("uses an exclusive upper bound for queries without shifting the calendar day", () => {
    const period = resolvePeriod({ from: "2026-03-29", to: "2026-10-24" }, "Europe/Lisbon");
    assert.equal(period.fromDate.toISOString(), "2026-03-29T00:00:00.000Z");
    assert.equal(period.toExclusive.toISOString(), "2026-10-25T00:00:00.000Z");
  });

  it("resolves the current month in the organization timezone", () => {
    const instant = new Date("2026-03-01T00:30:00.000Z");
    assert.equal(currentMonthKey("Europe/Lisbon", instant), "2026-03");
    assert.equal(currentMonthKey("America/New_York", instant), "2026-02");
    assert.equal(currentMonthKey("Pacific/Auckland", instant), "2026-03");
  });

  it("rejects invalid periods", () => {
    assert.throws(() => resolvePeriod({ from: "2026-11-30", to: "2026-11-01" }, "UTC"));
    assert.throws(() => resolvePeriod({ from: "2025-01-01", to: "2026-01-02" }, "UTC"));
    assert.throws(() => resolvePeriod({ from: "2026-11-01", to: "2026-11-30" }, "Mars/Base"));
  });
});

describe("CCLI counting rules", () => {
  it("counts repeated use of the same song in one service separately", () => {
    const result = report({
      records: [
        record({ id: "rec-1", serviceElementId: "el-1" }),
        record({ id: "rec-2", serviceElementId: "el-2" }),
      ],
      services: [service1],
    });

    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].quantity, 2);
    assert.equal(result.rows[0].occurrences.length, 2);
    assert.equal(result.totals.totalQuantity, 2);
  });

  it("sums the same song across multiple services", () => {
    const result = report({
      records: [
        record({ id: "rec-1" }),
        record({
          id: "rec-2",
          serviceId: "svc-2",
          serviceElementId: "el-9",
          occurredOn: "2026-11-08T00:00:00.000Z",
          reference: "Sunday Evening (2026-11-08)",
        }),
      ],
      services: [service1],
    });

    assert.equal(result.rows[0].quantity, 2);
    assert.deepEqual(
      result.rows[0].occurrences.map((occurrence) => occurrence.date),
      ["2026-11-01", "2026-11-08"],
    );
  });

  it("excludes draft, archived, and deleted services from planned usage", () => {
    const result = report({
      services: [
        { ...service1, id: "svc-draft", draft: true, name: "Draft service" },
        { ...service1, id: "svc-archived", archived: true, name: "Archived service" },
        { ...service1, id: "svc-deleted", deleted: true, name: "Deleted service" },
      ],
    });

    assert.equal(result.plannedServices.length, 0);
    assert.deepEqual(result.issues.map((issue) => issue.code).sort(), [
      "archived_service",
      "deleted_service",
      "draft_service",
      "no_usage_records",
    ]);
  });

  it("flags published setlists that have not been confirmed", () => {
    const result = report({ services: [service1] });
    assert.equal(result.plannedServices.length, 1);
    assert.equal(result.plannedServices[0].confirmedCategories.length, 0);
    assert.ok(result.issues.some((issue) => issue.code === "unconfirmed_service"));
  });

  it("ignores usage outside the selected period and category", () => {
    const result = report({
      records: [
        record({ id: "outside", occurredOn: "2026-12-01T00:00:00.000Z" }),
        record({ id: "other-category", usageCategory: "streaming" }),
      ],
    });
    assert.equal(result.rows.length, 0);
    assert.equal(result.totals.totalQuantity, 0);
  });
});

describe("CCLI identifiers", () => {
  it("falls back to ChordPro {ccli: ...} metadata and flags rows without a number", () => {
    assert.equal(resolveSongCcli(songB), "7654321");

    const result = report({
      records: [
        record({
          id: "rec-b",
          songId: "song-b",
          serviceElementId: "el-3",
          songTitle: "Digno és Tu",
          songAuthors: "Unknown",
          ccliSongNumber: null,
        }),
        record({
          id: "rec-no-ccli",
          songId: null,
          serviceElementId: null,
          songTitle: "Traditional melody",
          songAuthors: null,
          ccliSongNumber: null,
          source: "manual",
        }),
      ],
    });

    assert.equal(result.rows.length, 2);
    const missing = result.rows.find((row) => row.songTitle === "Traditional melody");
    assert.equal(missing?.ccliNumberStatus, "missing");
    assert.ok(
      result.issues.some(
        (issue) => issue.code === "missing_ccli_number" && issue.title === "Traditional melody",
      ),
    );
  });

  it("marks conflicting CCLI numbers rather than silently choosing one", () => {
    const result = report({
      records: [
        record({ id: "rec-1", ccliSongNumber: "22025" }),
        record({ id: "rec-2", ccliSongNumber: "99999" }),
      ],
    });

    assert.equal(result.rows[0].ccliNumberStatus, "conflict");
    assert.equal(result.rows[0].ccliSongNumber, "22025");
    assert.ok(result.issues.some((issue) => issue.code === "ccli_number_conflict"));
  });

  it("builds stable dedupe keys per service element and category", () => {
    assert.equal(
      usageKeyForService("svc-1", "el-1", "church_copyright"),
      "service:svc-1:el-1:church_copyright",
    );
    assert.notEqual(
      usageKeyForService("svc-1", "el-1", "church_copyright"),
      usageKeyForService("svc-1", "el-2", "church_copyright"),
    );
    assert.notEqual(
      usageKeyForService("svc-1", "el-1", "church_copyright"),
      usageKeyForService("svc-1", "el-1", "streaming"),
    );
  });
});

describe("CCLI export", () => {
  it("totals and hashes are deterministic for unchanged data", () => {
    const input = {
      records: [record({ id: "rec-1" }), record({ id: "rec-2", serviceElementId: "el-2" })],
      services: [service1],
    };
    const first = report(input);
    const second = report(input);
    assert.deepEqual(first.totals, second.totals);
    assert.equal(reportContentHash(first), reportContentHash(second));
  });

  it("includes the period, organization, flagged CCLI state, and submission disclaimer", () => {
    const result = report({
      records: [
        record({ id: "rec-1", ccliSongNumber: null, songTitle: "No number song", songId: null }),
      ],
    });
    const csv = reportToCsv(result, {
      organizationName: "Igreja, Exemplo",
      organizationId: "org-1",
    });

    assert.ok(csv.startsWith("\uFEFForganization,organization_id"));
    assert.ok(csv.includes("Igreja, Exemplo"));
    assert.ok(csv.includes("2026-11-01"));
    assert.ok(csv.includes("2026-11-30"));
    assert.ok(csv.includes("missing"));
    assert.ok(csv.includes("NOT SUBMITTED TO CCLI"));
    assert.ok(csv.includes("Church Copyright Licence"));
  });
});
