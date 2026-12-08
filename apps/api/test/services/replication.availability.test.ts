// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import test from "node:test";
import { toWireDoc } from "../../src/services/replication.service.js";

test("sends a deleted blockout as a soft-delete tombstone instead of dropping it", () => {
  const updatedAt = new Date("2026-12-05T10:00:00.000Z");
  const purgeAt = new Date("2027-01-04T10:00:00.000Z");

  const wire = toWireDoc(
    {
      id: "blockout-1",
      memberId: "member-1",
      recurrence: "none",
      recurrenceConfig: {},
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      reason: "Trip",
      createdById: null,
      createdAt: updatedAt,
      updatedAt,
      deleted: true,
      purgeAt,
    },
    "availabilityBlockouts",
  );

  assert.equal(wire.isDeleted, true);
  assert.equal(wire._deleted, false);
  assert.equal(wire.purgeAt, purgeAt.toISOString());
  assert.equal(wire.updatedAt, updatedAt.toISOString());
});
