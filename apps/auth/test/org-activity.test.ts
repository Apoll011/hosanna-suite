// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  diffActivityRoles,
  organizationActivityKind,
  splitActivityRoles,
} from "../lib/organization/activity";

describe("organization activity", () => {
  it("recognizes organization membership and invitation events", () => {
    assert.equal(organizationActivityKind("organization_member_role_updated"), "memberRoleUpdated");
    assert.equal(organizationActivityKind("organization_member_invite_accepted"), "inviteAccepted");
    assert.equal(organizationActivityKind("organization_team_member_added"), "teamMemberAdded");
    assert.equal(organizationActivityKind("unrecognized_event"), null);
  });

  it("splits role lists and ignores empty tokens", () => {
    assert.deepEqual(splitActivityRoles(" music.editor, ,org.member "), [
      "music.editor",
      "org.member",
    ]);
    assert.deepEqual(splitActivityRoles(null), []);
  });

  it("reports only added and removed roles", () => {
    assert.deepEqual(
      diffActivityRoles(
        "team.manager,music.editor,org.member",
        "music.editor,org.member,music.librarian",
      ),
      { added: ["music.librarian"], removed: ["team.manager"] },
    );
  });
});
