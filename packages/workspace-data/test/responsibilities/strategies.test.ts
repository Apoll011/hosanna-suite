// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findAssignmentConflicts,
  resolvePool,
  suggestAssignment,
} from "../../src/responsibilities/strategies.js";
import type { ResponsibilityDefinition } from "../../src/types/index.js";

const definition: ResponsibilityDefinition = {
  id: "sound",
  label: "Sound",
  icon: "volume",
  color: "sky",
  sortOrder: 0,
  teamIds: ["team-a"],
  memberIds: [],
  strategy: "rotate",
  strategyConfig: { count: 1 },
};

describe("responsibility strategies", () => {
  it("resolves team and explicit members without duplicates", () => {
    assert.deepEqual(
      resolvePool({
        teamIds: ["team-a"],
        memberIds: ["member-1"],
        teams: [{ id: "team-a", memberIds: ["member-1", "member-2"] }],
        members: [],
      }).members,
      [
        { memberId: "member-1", teamIds: ["team-a"] },
        { memberId: "member-2", teamIds: ["team-a"] },
      ],
    );
  });

  it("rotates deterministically and skips the unavailable pool", () => {
    const pool = {
      members: ["member-a", "member-b", "member-c"].map((memberId) => ({
        memberId,
        teamIds: ["team-a"],
      })),
      missingTeamIds: [],
      missingMemberIds: [],
    };
    const event = {
      id: "event-next",
      title: "Sunday",
      date: "2026-12-13",
      time: "10:00",
      durationMinutes: 60,
    };
    const result = suggestAssignment({
      definition,
      pool,
      event,
      history: [
        { eventId: "previous-a", date: "2026-11-29", memberIds: ["member-a"] },
        { eventId: "previous-b", date: "2026-12-06", memberIds: ["member-b"] },
      ],
    });
    assert.deepEqual(result.memberIds, ["member-c"]);
    assert.deepEqual(
      suggestAssignment({
        definition,
        pool,
        event,
        history: [],
        unavailableMemberIds: ["member-a", "member-b", "member-c"],
      }),
      { memberIds: [], reason: "all_unavailable" },
    );
  });

  it("finds overlapping assignments, including another responsibility on the same event", () => {
    const conflicts = findAssignmentConflicts(
      [
        {
          id: "event",
          title: "Sunday service",
          date: "2026-12-13",
          time: "10:00",
          durationMinutes: 60,
          responsibilities: [
            {
              id: "assignment",
              definitionId: "welcome",
              assignees: [{ type: "member", memberId: "member-a" }],
              source: "manual",
              status: "accepted",
            },
          ],
        },
      ],
      "event",
      ["member-a"],
      "sound",
    );
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0]?.definitionId, "welcome");
  });
});
