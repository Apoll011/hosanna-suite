// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { invitationOrganizationName, parsePendingInvitations } from "../lib/invitations";

const NOW = Date.parse("2026-12-01T12:00:00.000Z");

describe("parsePendingInvitations", () => {
  it("returns only pending invitations", () => {
    const result = parsePendingInvitations(
      [
        {
          id: "inv-1",
          organizationId: "org-1",
          organizationName: "Grace Church",
          email: "user@example.com",
          role: "org.member,music.editor",
          status: "pending",
          createdAt: "2026-11-30T12:00:00.000Z",
        },
        { id: "inv-2", organizationId: "org-2", status: "accepted" },
        { id: "inv-3", organizationId: "org-3", status: "rejected" },
        { id: "inv-4", organizationId: "org-4", status: "canceled" },
      ],
      NOW,
    );

    assert.equal(result.length, 1);
    assert.equal(result[0].id, "inv-1");
    assert.equal(result[0].organizationName, "Grace Church");
    assert.equal(result[0].role, "org.member,music.editor");
  });

  it("drops malformed rows and rows without an organization", () => {
    const result = parsePendingInvitations(
      [
        null,
        "invitation",
        {},
        { id: "inv-1", status: "pending" },
        { organizationId: "org-1", status: "pending" },
        { id: "inv-2", organizationId: "org-2", status: "pending" },
      ],
      NOW,
    );

    assert.deepEqual(
      result.map((invitation) => invitation.id),
      ["inv-2"],
    );
  });

  it("drops expired invitations", () => {
    const result = parsePendingInvitations(
      [
        {
          id: "expired",
          organizationId: "org-1",
          status: "pending",
          expiresAt: "2026-11-30T12:00:00.000Z",
        },
        {
          id: "active",
          organizationId: "org-2",
          status: "pending",
          expiresAt: "2026-12-02T12:00:00.000Z",
        },
      ],
      NOW,
    );

    assert.deepEqual(
      result.map((invitation) => invitation.id),
      ["active"],
    );
  });

  it("returns an empty list for non-array payloads", () => {
    assert.deepEqual(parsePendingInvitations(undefined, NOW), []);
    assert.deepEqual(parsePendingInvitations({ data: [] }, NOW), []);
  });

  it("reads Date instances and empty organization names", () => {
    const [invitation] = parsePendingInvitations(
      [
        {
          id: "inv-1",
          organizationId: "org-1",
          organizationName: "   ",
          status: "pending",
          createdAt: new Date("2026-11-30T12:00:00.000Z"),
        },
      ],
      NOW,
    );

    assert.equal(invitation.organizationName, null);
    assert.equal(invitation.createdAt, "2026-11-30T12:00:00.000Z");
    assert.equal(invitationOrganizationName(invitation), "org-1");
  });

  it("uses the organization name when present", () => {
    const [invitation] = parsePendingInvitations(
      [
        {
          id: "inv-1",
          organizationId: "org-1",
          organizationName: "Hope Church",
          status: "pending",
        },
      ],
      NOW,
    );

    assert.equal(invitationOrganizationName(invitation), "Hope Church");
  });
});
