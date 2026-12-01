// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canManageTeam } from "../src/authorization/teamPolicy.js";

describe("canManageTeam", () => {
  it("allows owners and governance admins to manage teams", () => {
    for (const role of ["owner", "admin", "org.admin"]) {
      assert.equal(canManageTeam({ roles: [role], action: "create" }), true);
      assert.equal(canManageTeam({ roles: [role], action: "update" }), true);
      assert.equal(canManageTeam({ roles: [role], action: "delete" }), true);
    }
  });

  it("allows team managers to manage any team", () => {
    assert.equal(canManageTeam({ roles: ["team.manager"], action: "create" }), true);
    assert.equal(canManageTeam({ roles: ["team.manager"], action: "update" }), true);
    assert.equal(canManageTeam({ roles: ["team.manager"], action: "delete" }), true);
  });

  it("allows editors to update any team but not create or delete", () => {
    assert.equal(canManageTeam({ roles: ["team.editor"], action: "create" }), false);
    assert.equal(canManageTeam({ roles: ["team.editor"], action: "update" }), true);
    assert.equal(canManageTeam({ roles: ["team.editor"], action: "delete" }), false);
    assert.equal(canManageTeam({ roles: ["team.viewer"], action: "update" }), false);
  });

  it("unions permissions across every held role", () => {
    assert.equal(canManageTeam({ roles: ["org.member", "team.manager"], action: "delete" }), true);
  });

  it("denies team management to unrelated organization roles", () => {
    assert.equal(canManageTeam({ roles: ["music.editor"], action: "create" }), false);
    assert.equal(canManageTeam({ roles: ["org.member"], action: "update" }), false);
    assert.equal(canManageTeam({ roles: ["org.member"], action: "delete" }), false);
  });
});
