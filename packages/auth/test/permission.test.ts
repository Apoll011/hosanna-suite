// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  admin,
  orgAdmin,
  orgMember,
  owner,
  canAssignRole,
  roles,
  statement,
  toPermissionRequest,
} from "../src/index.js";

describe("toPermissionRequest", () => {
  it("splits resource.action into a request object", () => {
    assert.deepEqual(toPermissionRequest("song.create"), {
      song: ["create"],
    });
    assert.deepEqual(toPermissionRequest("billing.manage"), {
      billing: ["manage"],
    });
    assert.deepEqual(toPermissionRequest("notification.sent"), {
      notification: ["sent"],
    });
  });
});

describe("statement resources", () => {
  it("exposes Hosanna custom resources alongside organization defaults", () => {
    for (const resource of [
      "billing",
      "song",
      "service",
      "folder",
      "collection",
      "agenda",
      "settings",
      "ai",
      "library",
      "export",
      "backup",
      "notification",
      "member",
      "team",
    ] as const) {
      assert.ok(resource in statement);
      assert.ok(Array.isArray(statement[resource]));
      assert.ok(statement[resource].length > 0);
    }
  });
});

describe("roles catalog", () => {
  it("registers the area-scoped role catalog", () => {
    assert.deepEqual(Object.keys(roles).sort(), [
      "admin",
      "music.contributor",
      "music.editor",
      "music.librarian",
      "org.admin",
      "org.inviter",
      "org.member",
      "org.member-viewer",
      "owner",
      "planning.administrator",
      "planning.coordinator",
      "planning.participant",
      "platform.ai-user",
      "platform.notifier",
      "team.editor",
      "team.manager",
      "team.viewer",
    ]);
  });

  it("keeps admin as a governance alias of org.admin", () => {
    assert.equal(admin, orgAdmin);
  });
});

describe("role authorization", () => {
  it("allows the baseline member read access and denies mutations", () => {
    assert.equal(orgMember.authorize(toPermissionRequest("song.access")).success, true);
    assert.equal(orgMember.authorize(toPermissionRequest("folder.access")).success, true);
    assert.equal(orgMember.authorize(toPermissionRequest("folder.create")).success, false);
    assert.equal(orgMember.authorize(toPermissionRequest("service.access")).success, true);
    assert.equal(orgMember.authorize(toPermissionRequest("collection.access")).success, true);
    assert.equal(orgMember.authorize(toPermissionRequest("agenda.access")).success, true);
    assert.equal(orgMember.authorize(toPermissionRequest("song.create")).success, false);
    assert.equal(orgMember.authorize(toPermissionRequest("settings.manage")).success, false);
    assert.equal(orgMember.authorize(toPermissionRequest("member.access")).success, false);
    assert.equal(orgMember.authorize(toPermissionRequest("team.access")).success, false);
  });

  it("keeps member, invitation, and team read roles narrow", () => {
    assert.equal(
      roles["org.member-viewer"].authorize(toPermissionRequest("member.access")).success,
      true,
    );
    assert.equal(
      roles["org.member-viewer"].authorize(toPermissionRequest("member.update")).success,
      false,
    );
    assert.equal(
      roles["org.inviter"].authorize(toPermissionRequest("invitation.create")).success,
      true,
    );
    assert.equal(
      roles["org.inviter"].authorize(toPermissionRequest("invitation.cancel")).success,
      false,
    );
    assert.equal(roles["team.viewer"].authorize(toPermissionRequest("team.access")).success, true);
    assert.equal(roles["team.viewer"].authorize(toPermissionRequest("team.update")).success, false);
    assert.equal(roles["team.editor"].authorize(toPermissionRequest("team.update")).success, true);
    assert.equal(roles["team.editor"].authorize(toPermissionRequest("team.delete")).success, false);
    assert.equal(roles["team.manager"].authorize(toPermissionRequest("team.delete")).success, true);
  });

  it("allows role assignments only when the actor holds every granted permission", () => {
    assert.equal(canAssignRole(["team.editor"], ["team.viewer"]), true);
    assert.equal(canAssignRole(["org.member"], ["team.viewer"]), false);
  });

  it("allows owner full billing and backup control", () => {
    assert.equal(owner.authorize(toPermissionRequest("billing.manage")).success, true);
    assert.equal(owner.authorize(toPermissionRequest("backup.import")).success, true);
    assert.equal(owner.authorize(toPermissionRequest("song.delete")).success, true);
    assert.equal(owner.authorize(toPermissionRequest("ai.manage")).success, true);
  });

  it("restricts governance admins from content deletion, billing, and backup import", () => {
    assert.equal(orgAdmin.authorize(toPermissionRequest("member.update")).success, true);
    assert.equal(orgAdmin.authorize(toPermissionRequest("settings.manage")).success, true);
    assert.equal(orgAdmin.authorize(toPermissionRequest("song.delete")).success, false);
    assert.equal(orgAdmin.authorize(toPermissionRequest("song.update")).success, false);
    assert.equal(orgAdmin.authorize(toPermissionRequest("billing.manage")).success, false);
    assert.equal(orgAdmin.authorize(toPermissionRequest("backup.import")).success, false);
    assert.equal(orgAdmin.authorize(toPermissionRequest("backup.export")).success, true);
  });

  it("scopes music roles by content depth", () => {
    assert.equal(
      roles["music.contributor"].authorize(toPermissionRequest("song.update")).success,
      true,
    );
    assert.equal(
      roles["music.contributor"].authorize(toPermissionRequest("song.delete")).success,
      false,
    );
    assert.equal(
      roles["music.editor"].authorize(toPermissionRequest("folder.update")).success,
      true,
    );
    assert.equal(
      roles["music.editor"].authorize(toPermissionRequest("song.delete")).success,
      false,
    );
    assert.equal(
      roles["music.librarian"].authorize(toPermissionRequest("collection.delete")).success,
      true,
    );
    assert.equal(
      roles["music.librarian"].authorize(toPermissionRequest("settings.manage")).success,
      false,
    );
  });

  it("scopes planning roles by coordination depth", () => {
    assert.equal(
      roles["planning.participant"].authorize(toPermissionRequest("service.update")).success,
      true,
    );
    assert.equal(
      roles["planning.participant"].authorize(toPermissionRequest("service.create")).success,
      false,
    );
    assert.equal(
      roles["planning.administrator"].authorize(toPermissionRequest("service.delete")).success,
      true,
    );
    assert.equal(
      roles["planning.administrator"].authorize(toPermissionRequest("team.update")).success,
      false,
    );
  });

  it("keeps notifications and AI opt-in roles narrow", () => {
    assert.equal(
      roles["platform.notifier"].authorize(toPermissionRequest("notification.sent")).success,
      true,
    );
    assert.equal(
      roles["platform.notifier"].authorize(toPermissionRequest("song.update")).success,
      false,
    );
    assert.equal(roles["platform.ai-user"].authorize(toPermissionRequest("ai.use")).success, true);
    assert.equal(
      roles["platform.ai-user"].authorize(toPermissionRequest("ai.manage")).success,
      false,
    );
  });
});
