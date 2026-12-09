// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deriveCalendarToken, hashCalendarToken } from "../../src/lib/calendarToken.js";
import { CalendarSubscriptionService } from "../../src/services/calendarSubscription.service.js";

type Row = {
  id: string;
  userId: string;
  tokenHash: string;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

function harness() {
  const rows = new Map<string, Row>();
  let sequence = 0;

  const db = {
    calendarSubscription: {
      async findUnique(args: { where: { userId: string } | { id: string } }): Promise<Row | null> {
        const where = args.where as { userId?: string; id?: string };
        if (where.userId) {
          const row = [...rows.values()].find((candidate) => candidate.userId === where.userId);
          return row ? { ...row } : null;
        }
        const row = rows.get(where.id ?? "");
        return row ? { ...row } : null;
      },
      async create(args: { data: Record<string, unknown> }): Promise<Row> {
        const data = args.data as {
          id: string;
          userId: string;
          tokenHash: string;
          tokenVersion: number;
        };
        if ([...rows.values()].some((row) => row.userId === data.userId)) {
          const error = new Error("Unique constraint") as Error & { code: string };
          error.code = "P2002";
          throw error;
        }
        sequence += 1;
        const row: Row = {
          ...data,
          tokenVersion: data.tokenVersion ?? 1,
          createdAt: new Date(`2026-01-0${sequence}T00:00:00.000Z`),
          updatedAt: new Date(`2026-01-0${sequence}T00:00:00.000Z`),
        };
        rows.set(row.id, row);
        return { ...row };
      },
      async updateMany(args: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }): Promise<{ count: number }> {
        const where = args.where as { id: string; tokenVersion: number };
        const row = rows.get(where.id);
        if (!row || row.tokenVersion !== where.tokenVersion) return { count: 0 };
        const data = args.data as { tokenVersion: number; tokenHash: string };
        row.tokenVersion = data.tokenVersion;
        row.tokenHash = data.tokenHash;
        row.updatedAt = new Date("2026-02-01T00:00:00.000Z");
        return { count: 1 };
      },
      async deleteMany(args: { where: Record<string, unknown> }): Promise<{ count: number }> {
        const where = args.where as { userId: string };
        const entries = [...rows.entries()].filter(([, row]) => row.userId === where.userId);
        for (const [id] of entries) rows.delete(id);
        return { count: entries.length };
      },
    },
  };

  return {
    db,
    rows,
    service: new CalendarSubscriptionService(
      db as never,
      "service-test-secret",
      "https://api.example.test",
      "en-US",
    ),
  };
}

function tokenFromUrl(url: string): string {
  return url
    .split("/")
    .pop()!
    .replace(/\.ics$/, "");
}

describe("CalendarSubscriptionService", () => {
  it("creates one subscription per user and returns a working URL", async () => {
    const { rows, service } = harness();

    const first = await service.getOrCreate("user-1");
    assert.match(
      first.url,
      /^https:\/\/api\.example\.test\/api\/calendar\/subscriptions\/.+\.ics$/,
    );
    assert.equal(rows.size, 1);
    const stored = [...rows.values()][0]!;
    assert.equal(stored.tokenHash, hashCalendarToken(tokenFromUrl(first.url)));
    assert.notEqual(stored.tokenHash, tokenFromUrl(first.url));

    const second = await service.getOrCreate("user-1");
    assert.equal(second.url, first.url);
    assert.equal(rows.size, 1);
  });

  it("returns null when the caller has no subscription", async () => {
    const { service } = harness();
    assert.equal(await service.get("user-1"), null);
  });

  it("rotates the token and invalidates the previous hash immediately", async () => {
    const { service } = harness();
    const created = await service.getOrCreate("user-1");
    const oldToken = tokenFromUrl(created.url);
    const oldHash = hashCalendarToken(oldToken);

    const rotated = await service.rotate("user-1");
    const newToken = tokenFromUrl(rotated.url);
    assert.notEqual(newToken, oldToken);
    assert.notEqual(hashCalendarToken(newToken), oldHash);

    const stored = await service.get("user-1");
    assert.equal(stored?.url, rotated.url);
  });

  it("revokes the subscription and allows a new one later", async () => {
    const { service } = harness();
    const created = await service.getOrCreate("user-1");
    assert.deepEqual(await service.revoke("user-1"), { revoked: true });
    assert.equal(await service.get("user-1"), null);
    assert.deepEqual(await service.revoke("user-1"), { revoked: false });

    const recreated = await service.getOrCreate("user-1");
    assert.notEqual(tokenFromUrl(recreated.url), tokenFromUrl(created.url));
  });

  it("never exposes another user's subscription", async () => {
    const { service } = harness();
    const first = await service.getOrCreate("user-1");
    await service.getOrCreate("user-2");

    const again = await service.get("user-1");
    assert.equal(again?.url, first.url);
    assert.equal(tokenFromUrl(first.url).slice(0, 8).length, 8);
  });

  it("reissues the URL when the signing secret changes", async () => {
    const { db, rows, service } = harness();
    const created = await service.getOrCreate("user-1");
    const row = [...rows.values()][0]!;

    const rotatedSecretService = new CalendarSubscriptionService(
      db as never,
      "rotated-secret",
      "https://api.example.test",
      "en-US",
    );

    const reissued = await rotatedSecretService.get("user-1");
    assert.ok(reissued);
    assert.notEqual(reissued.url, created.url);
    assert.equal(row.tokenVersion, 2);
    assert.equal(row.tokenHash, hashCalendarToken(deriveCalendarToken("rotated-secret", row)));
  });
});
