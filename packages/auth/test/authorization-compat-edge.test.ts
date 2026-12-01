// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  permissionsForAppRole,
  permissionsForOrgRole,
  resolveEffectivePermissions,
} from "../src/authorization/appRoles.js";
import { whereMemberHasAnyRole } from "../src/authorization/roleQuery.js";
import { allDomainPermissions } from "../src/authorization/domains.js";

describe("role query token boundaries", () => {
  it("splits role lists, trims tokens, and ignores empty entries", () => {
    assert.deepEqual(whereMemberHasAnyRole(" org.admin, , music.editor "), {
      OR: [
        { role: "org.admin" },
        { role: { startsWith: "org.admin," } },
        { role: { endsWith: ",org.admin" } },
        { role: { contains: ",org.admin," } },
        { role: "music.editor" },
        { role: { startsWith: "music.editor," } },
        { role: { endsWith: ",music.editor" } },
        { role: { contains: ",music.editor," } },
      ],
    });
  });

  it("returns no predicates for an empty role set", () => {
    assert.deepEqual(whereMemberHasAnyRole([]), { OR: [] });
    assert.deepEqual(whereMemberHasAnyRole(" , "), { OR: [] });
  });

  it("does not confuse a role with a token substring", () => {
    const query = whereMemberHasAnyRole("music.editor");
    assert.equal(
      query.OR.some((condition) => JSON.stringify(condition).includes("supermusic.editor")),
      false,
    );
  });
});

describe("deprecated role permission compatibility", () => {
  it("resolves one app role to only its domain permission set", () => {
    const permissions = permissionsForAppRole("music.editor");
    assert.ok(permissions.includes("song.update"));
    assert.ok(permissions.includes("folder.update"));
    assert.equal(permissions.includes("billing.manage"), false);
    assert.deepEqual(permissionsForAppRole("music.editor,planning.coordinator"), []);
    assert.deepEqual(permissionsForAppRole("not-a-role"), []);
  });

  it("unions domain permissions across legacy organization role tokens", () => {
    const permissions = permissionsForOrgRole("org.member,planning.participant");
    assert.ok(permissions.includes("song.access"));
    assert.ok(permissions.includes("service.update"));
    assert.ok(permissions.includes("agenda.update"));
    assert.equal(permissions.includes("billing.manage"), false);
    assert.deepEqual(permissionsForOrgRole(""), []);
  });

  it("prefers modern roles and returns a complete allowed/denied partition", () => {
    const modern = resolveEffectivePermissions({
      roles: ["music.editor"],
      orgRole: "owner",
      appRoles: ["planning.administrator"],
    });
    assert.deepEqual(modern.roles, ["music.editor"]);
    assert.equal(modern.orgRole, "music.editor");
    assert.deepEqual(modern.appRoles, []);
    assert.ok(modern.allowed.includes("song.update"));
    assert.equal(modern.allowed.includes("billing.manage"), false);
    assert.equal(modern.allowed.length + modern.denied.length, allDomainPermissions().length);
    assert.deepEqual(resolveEffectivePermissions({ orgRole: null, appRoles: null }).roles, [
      "org.member",
    ]);
  });
});
