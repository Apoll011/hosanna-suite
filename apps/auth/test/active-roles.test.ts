// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { can } from "@hosanna/auth";
import { activeRolesForMember, findViewerMember } from "../lib/organization/activeRoles";

const members = [
  { id: "m1", userId: "u1", role: "org.member,music.editor,planning.coordinator" },
  { id: "m2", userId: "u2", role: "owner" },
];

describe("active organization roles", () => {
  it("resolves every role assigned to the signed-in member", () => {
    const viewer = findViewerMember(members, null, "u1");
    const roles = activeRolesForMember(viewer, true);

    assert.deepEqual(roles, ["org.member", "music.editor", "planning.coordinator"]);
    assert.equal(can(roles, "song.create"), true);
    assert.equal(can(roles, "agenda.update"), true);
    assert.equal(can(roles, "billing.access"), false);
  });

  it("uses the cached viewer when the live member list is unavailable", () => {
    const viewer = findViewerMember(undefined, members[0], "u1");
    assert.deepEqual(activeRolesForMember(viewer, true), [
      "org.member",
      "music.editor",
      "planning.coordinator",
    ]);
  });

  it("does not assume the baseline role while an organization has no member snapshot", () => {
    assert.deepEqual(activeRolesForMember(null, true), []);
    assert.deepEqual(activeRolesForMember(null, false), ["org.member"]);
  });

  it("ignores a cached viewer owned by a different user", () => {
    assert.equal(findViewerMember(undefined, members[1], "u1"), null);
  });
});
