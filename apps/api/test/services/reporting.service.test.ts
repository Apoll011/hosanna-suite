// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ReportingService } from "../../src/services/reporting.service.js";

type Row = Record<string, any>;

let services: Map<string, Row>;
let songs: Map<string, Row>;
let usage: Map<string, Row>;

function matchesDate(value: Date | string, filter: Row | undefined): boolean {
  if (!filter) return true;
  const time = (value instanceof Date ? value : new Date(value)).getTime();
  if (filter.gte && time < new Date(filter.gte).getTime()) return false;
  if (filter.lt && time >= new Date(filter.lt).getTime()) return false;
  return true;
}

function makeDb(settings?: Row) {
  return {
    organizationReportingSettings: {
      findUnique: async () => settings ?? null,
    },
    service: {
      findUnique: async ({ where }: Row) => services.get(where.id) ?? null,
      findMany: async ({ where }: Row) =>
        [...services.values()].filter((row) => matchesDate(row.date, where?.date)),
    },
    song: {
      findUnique: async ({ where }: Row) => songs.get(where.id) ?? null,
      findMany: async ({ where }: Row) => {
        const ids: string[] = where?.id?.in ?? [];
        return ids.map((id) => songs.get(id)).filter((song): song is Row => Boolean(song));
      },
    },
    songUsageRecord: {
      upsert: async ({ where, create, update }: Row) => {
        const key = where.idempotencyKey as string;
        const next = usage.has(key) ? { ...usage.get(key), ...update } : { ...create };
        usage.set(key, next);
        return next;
      },
      findMany: async ({ where }: Row) =>
        [...usage.values()].filter((row) => {
          if (where?.serviceId && row.serviceId !== where.serviceId) return false;
          if (where?.source && row.source !== where.source) return false;
          if (!matchesDate(row.occurredOn, where?.occurredOn)) return false;
          const categories: string[] | undefined = where?.usageCategory?.in;
          if (categories && !categories.includes(row.usageCategory)) return false;
          return true;
        }),
      deleteMany: async ({ where }: Row) => {
        const ids = new Set<string>(where?.id?.in ?? []);
        let count = 0;
        for (const [key, row] of usage) {
          if (ids.has(row.id)) {
            usage.delete(key);
            count += 1;
          }
        }
        return { count };
      },
      create: async ({ data }: Row) => {
        usage.set(data.idempotencyKey, data);
        return data;
      },
      findUnique: async ({ where }: Row) =>
        [...usage.values()].find((row) => row.id === where.id) ?? null,
      update: async ({ where, data }: Row) => {
        const row = [...usage.values()].find((entry) => entry.id === where.id);
        if (!row) throw new Error("not found");
        Object.assign(row, data);
        return row;
      },
      delete: async ({ where }: Row) => {
        const entry = [...usage.entries()].find(([, row]) => row.id === where.id);
        if (entry) usage.delete(entry[0]);
        return entry?.[1] ?? null;
      },
    },
    ccliReportBatch: {
      create: async ({ data }: Row) => data,
      findMany: async () => [],
    },
  };
}

function service(overrides: Row = {}) {
  return {
    id: "svc-1",
    name: "Sunday Morning",
    date: new Date("2026-11-01T00:00:00.000Z"),
    draft: false,
    archived: false,
    deleted: false,
    elements: [
      { id: "el-1", type: "song", songId: "song-a" },
      { id: "el-2", type: "song", songId: "song-a" },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  services = new Map([["svc-1", service()]]);
  songs = new Map([
    [
      "song-a",
      {
        id: "song-a",
        title: "Amazing Grace",
        artist: "John Newton",
        ccliSongNumber: "22025",
        content: "",
        deleted: false,
      },
    ],
    [
      "song-b",
      {
        id: "song-b",
        title: "Digno és Tu",
        artist: "Unknown",
        ccliSongNumber: null,
        content: "{ccli: 7654321}",
        deleted: false,
      },
    ],
  ]);
  usage = new Map();
});

function reporting(db = makeDb()) {
  return new ReportingService(db as never, "org-1", "user-1");
}

describe("ReportingService service confirmation", () => {
  it("is idempotent when a service is confirmed repeatedly", async () => {
    const svc = reporting();

    const first = await svc.confirmService("svc-1", ["church_copyright"]);
    assert.equal(first.confirmedRecords, 2);
    assert.equal(usage.size, 2);

    const second = await svc.confirmService("svc-1", ["church_copyright"]);
    assert.equal(second.confirmedRecords, 2);
    assert.equal(second.removedRecords, 0);
    assert.equal(usage.size, 2);
    assert.deepEqual([...usage.values()].map((row) => row.idempotencyKey).sort(), [
      "service:svc-1:el-1:church_copyright",
      "service:svc-1:el-2:church_copyright",
    ]);
  });

  it("removes stale auto usage when a song leaves the setlist", async () => {
    const svc = reporting();
    await svc.confirmService("svc-1", ["church_copyright"]);

    services.set("svc-1", service({ elements: [{ id: "el-1", type: "song", songId: "song-a" }] }));
    const result = await svc.confirmService("svc-1", ["church_copyright"]);

    assert.equal(result.removedRecords, 1);
    assert.equal(usage.size, 1);
    assert.ok(usage.has("service:svc-1:el-1:church_copyright"));
  });

  it("does not confirm draft services or manual-only licence categories", async () => {
    services.set("svc-1", service({ draft: true }));
    await assert.rejects(
      () => reporting().confirmService("svc-1", ["church_copyright"]),
      /Publish the service/,
    );

    services.set("svc-1", service());
    await assert.rejects(
      () => reporting().confirmService("svc-1", ["streaming_plus"]),
      /need manual usage details/,
    );
    assert.equal(usage.size, 0);
  });
});

describe("ReportingService report", () => {
  it("groups confirmed usage inside the organization month", async () => {
    const settings = {
      orgId: "org-1",
      territory: "PT",
      timezone: "Europe/Lisbon",
      enabledCategories: ["church_copyright"],
      ccliAccountReference: null,
    };
    const svc = reporting(makeDb(settings));
    await svc.confirmService("svc-1", ["church_copyright"]);

    const { report } = await svc.getReport({ month: "2026-11" });

    assert.deepEqual(report.period, { from: "2026-11-01", to: "2026-11-30" });
    assert.equal(report.rows.length, 1);
    assert.equal(report.rows[0].quantity, 2);
    assert.equal(report.totals.totalQuantity, 2);
    assert.deepEqual(report.plannedServices[0].confirmedCategories, ["church_copyright"]);
  });
});

describe("ReportingService manual usage", () => {
  it("snapshots the song CCLI number, including ChordPro metadata", async () => {
    const created = await reporting().createManualUsage({
      songId: "song-b",
      usageCategory: "rehearsal",
      occurredOn: "2026-11-03",
      quantity: 2,
      reference: "Rehearsal MP3 shared with team",
    });

    assert.equal(created.songTitle, "Digno és Tu");
    assert.equal(created.ccliSongNumber, "7654321");
    assert.equal(created.source, "manual");
    assert.equal(created.quantity, 2);
  });

  it("keeps confirmed service usage immutable through the manual edit path", async () => {
    const svc = reporting();
    await svc.confirmService("svc-1", ["church_copyright"]);
    const confirmed = [...usage.values()][0];

    await assert.rejects(
      () => svc.updateManualUsage(confirmed.id, { quantity: 5 }),
      /derived from the service plan/,
    );
    await assert.rejects(
      () => svc.deleteManualUsage(confirmed.id),
      /service confirmation endpoint/,
    );
  });

  it("allows correcting and deleting manual usage", async () => {
    const svc = reporting();
    const created = await svc.createManualUsage({
      usageCategory: "church_copyright",
      occurredOn: "2026-11-04",
      quantity: 1,
      songTitle: "Traditional melody",
    });

    const updated = await svc.updateManualUsage(created.id, {
      quantity: 3,
      ccliSongNumber: "1234567",
    });
    assert.equal(updated.quantity, 3);
    assert.equal(updated.ccliSongNumber, "1234567");

    const deleted = await svc.deleteManualUsage(created.id);
    assert.equal(deleted.deleted, true);
    assert.equal(usage.size, 0);
  });
});
