/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import test from "node:test";
import type { Organization } from "../src/contexts/AuthContext";
import { getEligibleResponsibilityMemberIds } from "../src/lib/responsibilityEligibility";

test("resolves eligible members from selected people and teams", () => {
  const organization: Organization = {
    id: "org",
    name: "Church",
    slug: "church",
    createdAt: new Date(0),
    members: [
      {
        id: "member-a",
        organizationId: "org",
        role: "member",
        createdAt: new Date(0),
        userId: "user-a",
        user: { id: "user-a", email: "", name: "A" },
      },
      {
        id: "member-b",
        organizationId: "org",
        role: "member",
        createdAt: new Date(0),
        userId: "user-b",
        user: { id: "user-b", email: "", name: "B" },
      },
      {
        id: "member-c",
        organizationId: "org",
        role: "member",
        createdAt: new Date(0),
        userId: "user-c",
        user: { id: "user-c", email: "", name: "C" },
      },
    ],
  };

  assert.deepEqual(
    getEligibleResponsibilityMemberIds(
      { memberIds: ["member-a"], teamIds: ["team-1"] },
      organization,
      [{ id: "team-1", name: "Team", userIds: ["user-b", "user-c", "missing-user"] }],
    ),
    ["member-a", "member-b", "member-c"],
  );
});
