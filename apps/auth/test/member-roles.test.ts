// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  INVITE_ROLE_IDS,
  ROLE_GROUPS,
  availablePresets,
  canRemoveRole,
  canSaveAccess,
  grantableRoles,
  inheritedRoles,
  isGrantable,
  isLastMemberManager,
  isOnlyOrganizationOwner,
  matchingPreset,
  memberRoleIds,
  planOrganizationOwnershipTransfer,
  presetRoles,
  wouldLoseMemberManagement,
  toggleRole,
} from "../lib/organization/memberRoles";

describe("memberRoleIds", () => {
  it("keeps the read-only baseline for every non-owner assignment", () => {
    assert.deepEqual(memberRoleIds("music.editor"), ["music.editor", "org.member"]);
    assert.deepEqual(memberRoleIds("org.admin"), ["org.admin", "org.member"]);
  });

  it("treats owner as exclusive", () => {
    assert.deepEqual(memberRoleIds("owner,music.editor"), ["owner"]);
  });

  it("drops unknown tokens and falls back to the baseline", () => {
    assert.deepEqual(memberRoleIds("legacy_admin"), ["org.member"]);
    assert.deepEqual(memberRoleIds(null), ["org.member"]);
  });
});

describe("role catalog", () => {
  it("offers every assignable role except owner", () => {
    assert.deepEqual(
      INVITE_ROLE_IDS,
      ROLE_GROUPS.flatMap((group) => group.roles),
    );
    assert.equal(INVITE_ROLE_IDS.includes("owner"), false);
  });

  it("includes the governance admin alias only through org.admin", () => {
    assert.equal(INVITE_ROLE_IDS.includes("org.admin"), true);
    assert.equal(INVITE_ROLE_IDS.includes("admin"), false);
  });
});

describe("inherited roles", () => {
  it("marks every non-owner role as inherited for an owner", () => {
    const inherited = inheritedRoles("owner");
    assert.equal(inherited.has("owner"), false);
    assert.equal(inherited.has("org.admin"), true);
    assert.equal(inherited.has("music.editor"), true);
  });

  it("inherits roles whose permissions the selected role fully covers", () => {
    const inherited = inheritedRoles("org.member,music.editor");
    assert.equal(inherited.has("music.contributor"), true);
    assert.equal(inherited.has("music.editor"), false);
    assert.equal(inherited.has("org.admin"), false);
  });

  it("does not inherit anything from the baseline member role", () => {
    assert.deepEqual(inheritedRoles("org.member"), new Set());
  });
});

describe("grantable roles", () => {
  it("lets an owner grant every non-owner role", () => {
    assert.deepEqual(grantableRoles(["owner"]), [...INVITE_ROLE_IDS]);
  });

  it("lets a governance admin grant every non-owner role", () => {
    assert.deepEqual(grantableRoles(["org.admin"]), [...INVITE_ROLE_IDS]);
  });

  it("limits a music editor to roles whose permissions they already hold", () => {
    const roles = grantableRoles(["org.member", "music.editor"]);
    assert.ok(roles.includes("music.contributor"));
    assert.ok(!roles.includes("music.librarian"));
    assert.ok(!roles.includes("org.admin"));
  });

  it("never offers owner", () => {
    assert.equal(isGrantable(["owner"], "owner"), false);
  });

  it("blocks saving a set that contains an ungrantable role", () => {
    assert.equal(canSaveAccess(["org.member"], ["org.member"]), true);
    assert.equal(canSaveAccess(["org.member"], ["org.member", "org.admin"]), false);
    assert.equal(canSaveAccess(["owner"], ["org.member", "team.editor"]), true);
    assert.equal(canSaveAccess(["owner"], ["owner"]), false);
  });
});

describe("presets", () => {
  it("includes the baseline in every preset", () => {
    for (const preset of ["musician", "worship-leader", "viewer"] as const) {
      assert.ok(presetRoles(preset).includes("org.member"));
    }
  });

  it("filters presets by what the actor may grant", () => {
    const ownerPresets = availablePresets(["owner"]);
    assert.ok(ownerPresets.includes("church-administrator"));
    const memberPresets = availablePresets(["org.member"]);
    assert.deepEqual(memberPresets, ["viewer"]);
  });

  it("recognises the preset a role set came from", () => {
    assert.equal(matchingPreset(ROLE_GROUPS[0].roles[0]), "viewer");
    assert.equal(matchingPreset("org.member,music.editor"), null);
  });
});

describe("toggleRole", () => {
  it("adds and removes a single role without touching the rest", () => {
    const next = toggleRole(["org.member"], "music.contributor", true);
    assert.deepEqual(next, ["music.contributor", "org.member"]);
    assert.deepEqual(toggleRole(next, "music.contributor", false), ["org.member"]);
  });

  it("ignores owner and the baseline", () => {
    assert.deepEqual(toggleRole(["org.member"], "owner", true), ["org.member"]);
    assert.deepEqual(toggleRole(["org.member"], "org.member", false), ["org.member"]);
  });
});

describe("organization owner guardrails", () => {
  const members = [
    { id: "owner-member", userId: "owner-1", role: "owner" },
    { id: "regular-member", userId: "member-1", role: "org.member" },
  ];

  it("detects the current user's sole ownership", () => {
    assert.equal(isOnlyOrganizationOwner(members, "owner-1"), true);
    assert.equal(isOnlyOrganizationOwner(members, "member-1"), false);
  });

  it("allows leaving when another owner exists", () => {
    assert.equal(
      isOnlyOrganizationOwner(
        [...members, { id: "second-owner", userId: "owner-2", role: "owner" }],
        "owner-1",
      ),
      false,
    );
  });

  it("plans a transfer that keeps the current owner as an admin", () => {
    const result = planOrganizationOwnershipTransfer(members, "owner-1", "regular-member");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.plan.currentOwnerNextRole, "org.admin,org.member");
    assert.equal(result.plan.targetOwner.id, "regular-member");
  });

  it("rejects transfers by non-owners, to self, or when another owner exists", () => {
    assert.deepEqual(planOrganizationOwnershipTransfer(members, "member-1", "owner-1"), {
      ok: false,
      reason: "not_owner",
    });
    assert.deepEqual(planOrganizationOwnershipTransfer(members, "owner-1", "owner-member"), {
      ok: false,
      reason: "invalid_target",
    });
    assert.deepEqual(
      planOrganizationOwnershipTransfer(
        [...members, { id: "owner-2", userId: "owner-2", role: "owner" }],
        "owner-1",
        "member-1",
      ),
      { ok: false, reason: "not_sole_owner" },
    );
  });
});

describe("member-management guardrails", () => {
  const members = [
    { id: "a", role: "owner" },
    { id: "b", role: "org.member,org.admin" },
    { id: "c", role: "org.member,music.editor" },
  ];

  it("detects losing member management when an admin role is removed", () => {
    assert.equal(wouldLoseMemberManagement("org.member,org.admin", "org.member"), true);
    assert.equal(
      wouldLoseMemberManagement("org.member,org.admin", "org.member,music.editor"),
      true,
    );
    assert.equal(wouldLoseMemberManagement("org.member,music.editor", "org.member"), false);
  });

  it("only flags the last member manager", () => {
    assert.equal(isLastMemberManager(members, "a"), false);
    assert.equal(isLastMemberManager(members, "b"), false);
    assert.equal(isLastMemberManager(members, "c"), false);
    assert.equal(isLastMemberManager([members[0], members[1]], "b"), false);
    assert.equal(isLastMemberManager([members[1], members[2]], "b"), true);
  });

  it("prevents removing the final member-management role", () => {
    assert.equal(
      canRemoveRole([members[1], members[2]], "b", "org.member,org.admin", "org.admin"),
      false,
    );
    assert.equal(
      canRemoveRole([members[0], members[1]], "b", "org.member,org.admin", "org.admin"),
      true,
    );
    assert.equal(
      canRemoveRole([members[1], members[2]], "b", "org.member,org.admin", "owner"),
      false,
    );
  });
});
