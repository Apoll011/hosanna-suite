// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aggregateResponsibilityStatus } from "../../src/responsibilities/assignmentStatus.js";
import type { ResponsibilityAssignee } from "../../src/types/index.js";

function member(
  memberId: string,
  responseStatus?: "pending" | "accepted" | "declined",
): ResponsibilityAssignee {
  return {
    type: "member",
    memberId,
    notified: false,
    ...(responseStatus ? { responseStatus } : {}),
  };
}

describe("aggregateResponsibilityStatus", () => {
  it("returns accepted when every member accepted", () => {
    assert.equal(
      aggregateResponsibilityStatus([member("m-1", "accepted"), member("m-2", "accepted")]),
      "accepted",
    );
  });

  it("returns declined when any member declined", () => {
    assert.equal(
      aggregateResponsibilityStatus([member("m-1", "accepted"), member("m-2", "declined")]),
      "declined",
    );
  });

  it("returns pending while a member has not responded", () => {
    assert.equal(
      aggregateResponsibilityStatus([member("m-1", "accepted"), member("m-2", "pending")]),
      "pending",
    );
  });

  it("treats a missing response as pending", () => {
    assert.equal(aggregateResponsibilityStatus([member("m-1")]), "pending");
  });

  it("keeps the fallback for external-only assignments", () => {
    assert.equal(
      aggregateResponsibilityStatus([{ type: "external", name: "Guest" }], "accepted"),
      "accepted",
    );
  });
});
