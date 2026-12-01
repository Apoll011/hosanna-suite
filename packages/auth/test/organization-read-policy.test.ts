// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { filterOrganizationReadData } from "../src/server/organizationReadPolicy.js";

describe("filterOrganizationReadData", () => {
  const organization = {
    members: [
      { id: "m1", userId: "u1", role: "org.member", user: { email: "one@example.com" } },
      { id: "m2", userId: "u2", role: "org.member", user: { email: "two@example.com" } },
    ],
    teams: [{ id: "t1", name: "Music" }],
  };

  it("keeps only the caller's membership and hides teams without read access", () => {
    assert.deepEqual(
      filterOrganizationReadData(organization, "u1", { members: false, teams: false }),
      {
        members: [organization.members[0]],
        teams: [],
      },
    );
  });

  it("returns organization member data and teams only when separately allowed", () => {
    assert.deepEqual(
      filterOrganizationReadData(organization, "u1", { members: true, teams: false }),
      {
        members: organization.members,
        teams: [],
      },
    );
    assert.deepEqual(
      filterOrganizationReadData(organization, "u1", { members: false, teams: true }),
      {
        members: [organization.members[0]],
        teams: organization.teams,
      },
    );
  });
});
