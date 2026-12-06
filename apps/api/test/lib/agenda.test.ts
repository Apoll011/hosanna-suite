// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { scopeResponsibilitiesForMember } from "../../src/lib/agenda.js";

describe("scopeResponsibilitiesForMember", () => {
  it("keeps assigned responsibilities and drops other responsibilities", () => {
    const responsibilities = [
      {
        id: "r1",
        definitionId: "d1",
        assignees: [{ type: "member", memberId: "m1" }],
      },
      {
        id: "r2",
        definitionId: "d2",
        assignees: [{ type: "member", memberId: "m2" }],
      },
    ];

    assert.deepEqual(scopeResponsibilitiesForMember(responsibilities, "m1"), [
      {
        id: "r1",
        definitionId: "d1",
        assignees: [{ type: "member", memberId: "m1" }],
      },
    ]);
  });

  it("strips co-assignees from a shared responsibility", () => {
    const responsibilities = [
      {
        id: "r1",
        definitionId: "d1",
        assignees: [
          { type: "member", memberId: "m1" },
          { type: "member", memberId: "m2" },
          { type: "external", name: "Guest" },
        ],
      },
    ];

    assert.deepEqual(scopeResponsibilitiesForMember(responsibilities, "m1"), [
      {
        id: "r1",
        definitionId: "d1",
        assignees: [{ type: "member", memberId: "m1" }],
      },
    ]);
  });

  it("ignores malformed values and external-only responsibilities", () => {
    assert.deepEqual(scopeResponsibilitiesForMember(null, "m1"), []);
    assert.deepEqual(scopeResponsibilitiesForMember("nope", "m1"), []);
    assert.deepEqual(
      scopeResponsibilitiesForMember(
        [null, "nope", { assignees: "nope" }, { assignees: [{ type: "external", name: "Guest" }] }],
        "m1",
      ),
      [],
    );
  });
});
