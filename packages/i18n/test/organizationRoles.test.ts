// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { organizationRoleLabel } from "../src/organizationRoles.js";

describe("organizationRoleLabel", () => {
  it("localizes standard and domain roles", () => {
    assert.equal(organizationRoleLabel("owner", "en"), "Owner");
    assert.equal(organizationRoleLabel("org.admin", "es"), "Administrador");
    assert.equal(organizationRoleLabel("org.member", "pt"), "Membro");
    assert.equal(organizationRoleLabel("planning.coordinator", "en"), "Service planner");
  });

  it("summarizes known roles and deduplicates aliases", () => {
    assert.equal(
      organizationRoleLabel("org.member,planning.coordinator,planning.coordinator", "en"),
      "Member + Service planner",
    );
    assert.equal(organizationRoleLabel("ORG.ADMIN", "en"), "Administrator");
  });

  it("uses a baseline for missing roles and hides unknown identifiers", () => {
    assert.equal(organizationRoleLabel(undefined, "en"), "Member");
    assert.equal(organizationRoleLabel("unknown.database-role", "en"), "Role unavailable");
    assert.equal(organizationRoleLabel("unknown.database-role", "es"), "Rol no disponible");
  });
});
