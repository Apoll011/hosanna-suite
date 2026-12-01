// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BASELINE_ROLE,
  ROLE_PRESETS,
  can,
  canAll,
  canAssignRole,
  effectivePermissions,
  hasRole,
  isOwner,
  normalizeAssignedRoles,
  parseRoles,
  permissionsForRole,
  primaryRole,
  resolveRoles,
  serializeAssignedRoles,
  serializeRoles,
  whereMemberHasAnyRole,
} from "../src/index.js";

describe("parseRoles", () => {
  it("accepts CSV, arrays, and role/roles objects", () => {
    assert.deepEqual(parseRoles("org.member,music.editor"), ["org.member", "music.editor"]);
    assert.deepEqual(parseRoles(["org.member", "music.editor,song"]), [
      "org.member",
      "music.editor",
    ]);
    assert.deepEqual(parseRoles({ roles: "owner" }), ["owner"]);
    assert.deepEqual(parseRoles({ role: "org.admin" }), ["org.admin"]);
  });

  it("trims, de-duplicates, and preserves declaration order", () => {
    assert.deepEqual(parseRoles(" music.editor , org.member ,music.editor "), [
      "music.editor",
      "org.member",
    ]);
  });

  it("drops removed legacy tokens instead of elevating access", () => {
    // Regression: these used to round-trip and lowercased to guest.
    assert.deepEqual(parseRoles("teamLeader,editor,musician,member,guest"), []);
    assert.deepEqual(resolveRoles("teamLeader,editor"), [BASELINE_ROLE]);
  });
});

describe("resolveRoles", () => {
  it("falls back to the read-only baseline for empty or unknown input", () => {
    assert.deepEqual(resolveRoles(null), [BASELINE_ROLE]);
    assert.deepEqual(resolveRoles(""), [BASELINE_ROLE]);
    assert.deepEqual(resolveRoles("not-a-role"), [BASELINE_ROLE]);
  });

  it("keeps known roles and ignores unknown neighbors", () => {
    assert.deepEqual(resolveRoles("owner,not-a-role"), ["owner"]);
    assert.deepEqual(resolveRoles("music.editor,teamLeader"), ["music.editor"]);
  });
});

describe("serializeRoles", () => {
  it("emits comma-joined known tokens only", () => {
    assert.equal(serializeRoles("owner,editor"), "owner");
    assert.equal(serializeRoles(["org.member", "music.editor"]), "org.member,music.editor");
  });
});

describe("normalizeAssignedRoles", () => {
  it("makes owner exclusive", () => {
    assert.deepEqual(normalizeAssignedRoles("owner,music.editor"), ["owner"]);
  });

  it("always adds the baseline for non-owner assignments", () => {
    assert.deepEqual(normalizeAssignedRoles("music.editor"), ["music.editor", "org.member"]);
    assert.deepEqual(normalizeAssignedRoles(""), ["org.member"]);
  });

  it("orders by role priority", () => {
    assert.deepEqual(normalizeAssignedRoles("music.editor,org.admin"), [
      "org.admin",
      "music.editor",
      "org.member",
    ]);
    assert.equal(
      serializeAssignedRoles("music.editor,org.admin"),
      "org.admin,music.editor,org.member",
    );
  });
});

describe("effectivePermissions", () => {
  it("unions every held role", () => {
    const combined = effectivePermissions("org.member,music.editor");
    assert.ok(combined.includes("song.access"));
    assert.ok(combined.includes("song.update"));
    assert.ok(combined.includes("folder.create"));
    assert.ok(!combined.includes("song.delete"));
  });

  it("grants owner everything", () => {
    const ownerPerms = effectivePermissions("owner");
    assert.ok(ownerPerms.includes("billing.manage"));
    assert.ok(ownerPerms.includes("backup.import"));
    assert.ok(ownerPerms.includes("song.delete"));
  });

  it("matches permissionsForRole for a single role", () => {
    assert.deepEqual(
      effectivePermissions("music.librarian"),
      permissionsForRole("music.librarian"),
    );
  });
});

describe("permission helpers", () => {
  it("checks permissions across the union", () => {
    assert.equal(can("org.member,planning.lead", "invitation.create"), true);
    assert.equal(canAll("org.member,music.editor", ["song.access", "folder.create"]), true);
    assert.equal(canAll("org.member,music.editor", ["song.access", "song.delete"]), false);
  });

  it("detects owner and individual roles", () => {
    assert.equal(isOwner("owner,org.member"), true);
    assert.equal(hasRole("org.member,music.editor", "music.editor"), true);
    assert.equal(hasRole("org.member", "owner"), false);
  });

  it("picks the highest-priority primary role", () => {
    assert.equal(primaryRole("org.member,music.editor"), "music.editor");
    assert.equal(primaryRole("org.member,planning.lead"), "planning.lead");
    assert.equal(primaryRole(""), "org.member");
  });
});

describe("canAssignRole", () => {
  it("lets owners grant any non-owner role", () => {
    assert.equal(canAssignRole("owner", "org.admin"), true);
    assert.equal(canAssignRole("owner", "planning.manager"), true);
    assert.equal(canAssignRole("owner", "owner"), false);
  });

  it("lets governance admins grant roles other than owner", () => {
    assert.equal(canAssignRole("org.admin", "music.librarian"), true);
    assert.equal(canAssignRole("admin", "music.librarian"), true);
    assert.equal(canAssignRole("org.admin", "owner"), false);
  });

  it("stops non-admins from escalating beyond their own permissions", () => {
    assert.equal(canAssignRole("music.editor", "music.contributor"), true);
    assert.equal(canAssignRole("music.contributor", "music.editor"), false);
    assert.equal(canAssignRole("org.member", "planning.manager"), false);
    assert.equal(canAssignRole("planning.lead", "planning.manager"), false);
  });

  it("always allows the baseline assignment", () => {
    assert.equal(canAssignRole("org.member", "org.member"), true);
    assert.equal(canAssignRole("org.member", ""), true);
  });
});

describe("whereMemberHasAnyRole", () => {
  it("matches whole CSV tokens with prefix, suffix, and middle clauses", () => {
    const filter = whereMemberHasAnyRole("music.editor");
    assert.deepEqual(filter, {
      OR: [
        { role: "music.editor" },
        { role: { startsWith: "music.editor," } },
        { role: { endsWith: ",music.editor" } },
        { role: { contains: ",music.editor," } },
      ],
    });
  });

  it("expands lists and splits CSV input", () => {
    const filter = whereMemberHasAnyRole(["owner,admin"]);
    assert.equal(filter.OR.length, 8);
    assert.deepEqual(filter.OR[0], { role: "owner" });
    assert.deepEqual(filter.OR[4], { role: "admin" });
  });
});

describe("role presets", () => {
  it("always includes the baseline role", () => {
    for (const preset of Object.values(ROLE_PRESETS)) {
      assert.ok(preset.includes("org.member"));
    }
  });
});
