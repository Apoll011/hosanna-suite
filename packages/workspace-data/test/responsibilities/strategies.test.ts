// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  exclusiveMemberIdsForEvent,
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
      {
        memberIds: [],
        reason: "all_unavailable",
        strategy: "rotate",
      },
    );
  });

  it("keeps excluded people apart while filling a rotation when alternatives exist", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        strategyConfig: {
          count: 3,
          avoidTogether: [["member-b", "member-c"]],
        },
      },
      pool: {
        members: ["member-a", "member-b", "member-c", "member-d", "member-e"].map((memberId) => ({
          memberId,
          teamIds: [],
        })),
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "event",
        title: "Service",
        date: "2026-12-13",
        time: "10:00",
        durationMinutes: 60,
      },
      history: [],
    });

    assert.deepEqual(result.memberIds, ["member-a", "member-b", "member-d"]);
    assert.equal(result.reason, "rotate");
  });

  it("returns fewer assignments rather than violating an exclusion pair", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        strategyConfig: {
          count: 2,
          avoidTogether: [["member-b", "member-c"]],
        },
      },
      pool: {
        members: ["member-b", "member-c"].map((memberId) => ({ memberId, teamIds: [] })),
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "event",
        title: "Service",
        date: "2026-12-13",
        time: "10:00",
        durationMinutes: 60,
      },
      history: [],
    });

    assert.equal(result.memberIds.length, 1);
    assert.equal(result.reason, "rotate_limited_by_pair_rules");
  });

  it("applies avoid-together pairs to the all strategy", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        strategy: "all",
        strategyConfig: { avoidTogether: [["member-a", "member-c"]] },
      },
      pool: {
        members: ["member-a", "member-b", "member-c"].map((memberId) => ({
          memberId,
          teamIds: [],
        })),
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "event",
        title: "Service",
        date: "2026-12-13",
        time: "10:00",
        durationMinutes: 60,
      },
      history: [],
    });

    assert.deepEqual(result.memberIds, ["member-a", "member-b"]);
  });

  it("keeps a rule-specific pool within the responsibility's eligible pool", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        assignmentRules: {
          version: 1,
          rules: [
            {
              id: "weekday",
              name: "Sunday",
              conditionType: "weekday",
              conditions: { weekdays: [0] },
              pool: { teamIds: [], memberIds: ["member-b", "outside-pool"] },
              strategy: "all",
              strategyConfig: {},
            },
          ],
        },
      },
      pool: {
        members: ["member-a", "member-b"].map((memberId) => ({ memberId, teamIds: [] })),
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "event",
        title: "Sunday",
        date: "2026-12-13",
        time: "10:00",
        durationMinutes: 60,
      },
      history: [],
      resolveRulePool: () => ({
        members: ["member-b", "outside-pool"].map((memberId) => ({
          memberId,
          teamIds: [],
        })),
        missingTeamIds: [],
        missingMemberIds: [],
      }),
    });

    assert.deepEqual(result.memberIds, ["member-b"]);
  });

  it("uses the first matching weekday rule and resolves its strategy and pool", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        strategy: "manual",
        assignmentRules: {
          version: 1,
          rules: [
            {
              id: "sunday",
              name: "Sunday team",
              conditionType: "weekday",
              conditions: { weekdays: [0] },
              strategy: "all",
              strategyConfig: {},
            },
            {
              id: "weekdays",
              name: "Weekday rotation",
              conditionType: "weekday",
              conditions: {},
              strategy: "fixed",
              strategyConfig: { memberId: "member-a" },
            },
          ],
        },
      },
      pool: {
        members: ["member-a", "member-b"].map((memberId) => ({
          memberId,
          teamIds: [],
        })),
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "sunday-event",
        title: "Sunday service",
        date: "2026-12-13",
        type: "Service",
        time: "10:00",
        durationMinutes: 60,
      },
      history: [],
    });

    assert.deepEqual(result, {
      memberIds: ["member-a", "member-b"],
      reason: "all",
      strategy: "all",
      ruleId: "sunday",
    });
  });

  it("rotates by configured calendar month, independent of event count", () => {
    const monthly = {
      ...definition,
      strategy: "manual" as const,
      assignmentRules: {
        version: 1 as const,
        rules: [
          {
            id: "monthly",
            name: "Monthly rotation",
            conditionType: "dateRange" as const,
            conditions: { startsOn: "2026-01-01" },
            strategy: "periodRotate" as const,
            strategyConfig: {
              period: "month" as const,
              interval: 1,
              anchorDate: "2026-01-01",
              sequence: ["member-a", "member-b"],
            },
          },
        ],
      },
    };
    const pool = {
      members: ["member-a", "member-b"].map((memberId) => ({ memberId, teamIds: [] })),
      missingTeamIds: [],
      missingMemberIds: [],
    };
    const suggestInMonth = (date: string) =>
      suggestAssignment({
        definition: monthly,
        pool,
        event: { id: date, title: "Service", date, time: "10:00", durationMinutes: 60 },
        history: [],
      });

    assert.deepEqual(suggestInMonth("2026-01-04").memberIds, ["member-a"]);
    assert.deepEqual(suggestInMonth("2026-01-25").memberIds, ["member-a"]);
    assert.deepEqual(suggestInMonth("2026-02-11").memberIds, ["member-b"]);
    assert.deepEqual(suggestInMonth("2026-03-01").memberIds, ["member-a"]);
  });

  it("matches event type and weekday conditions case-insensitively", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        strategy: "manual",
        assignmentRules: {
          version: 1,
          rules: [
            {
              id: "wednesday-music",
              name: "Wednesday music",
              conditionType: "weekday",
              conditions: { weekdays: [3], eventTypes: ["music rehearsal"] },
              strategy: "fixed",
              strategyConfig: { memberId: "member-a" },
            },
          ],
        },
      },
      pool: {
        members: [{ memberId: "member-a", teamIds: [] }],
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "wednesday",
        date: "2026-12-09",
        title: "Rehearsal",
        type: "Music Rehearsal",
        time: "19:00",
        durationMinutes: 60,
      },
      history: [],
    });
    assert.deepEqual(result.memberIds, ["member-a"]);
    assert.equal(result.ruleId, "wednesday-music");
  });

  it("falls back to the definition strategy when no rule matches", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        assignmentRules: {
          version: 1,
          rules: [
            {
              id: "sunday-only",
              name: "Sunday only",
              conditionType: "weekday",
              conditions: { weekdays: [0] },
              strategy: "all",
              strategyConfig: {},
            },
          ],
        },
      },
      pool: {
        members: [{ memberId: "member-a", teamIds: [] }],
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "wednesday-event",
        title: "Rehearsal",
        type: "Rehearsal",
        date: "2026-12-09",
        time: "19:00",
        durationMinutes: 60,
      },
      history: [],
    });

    assert.equal(result.strategy, "rotate");
    assert.equal(result.ruleId, undefined);
  });

  it("returns an empty suggestion for an empty rule-specific pool", () => {
    const result = suggestAssignment({
      definition: {
        ...definition,
        assignmentRules: {
          version: 1,
          rules: [
            {
              id: "empty",
              name: "Empty pool",
              conditionType: "dateRange",
              conditions: { startsOn: "2026-01-01" },
              pool: { teamIds: [], memberIds: [] },
              strategy: "all",
              strategyConfig: {},
            },
          ],
        },
      },
      pool: {
        members: [{ memberId: "member-a", teamIds: [] }],
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: {
        id: "event",
        title: "Service",
        type: "Service",
        date: "2026-12-13",
        time: "10:00",
        durationMinutes: 60,
      },
      history: [],
      resolveRulePool: () => ({
        members: [],
        missingTeamIds: [],
        missingMemberIds: [],
      }),
    });

    assert.deepEqual(result.memberIds, []);
    assert.equal(result.reason, "empty_pool");
  });

  it("allows the same person in two responsibilities of one event unless the pair is exclusive", () => {
    const events = [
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
            assignees: [{ type: "member" as const, memberId: "member-a" }],
            source: "manual" as const,
            status: "accepted" as const,
          },
        ],
      },
    ];

    assert.deepEqual(findAssignmentConflicts(events, "event", ["member-a"], "sound"), []);

    const exclusive = findAssignmentConflicts(events, "event", ["member-a"], "sound", {
      exclusiveDefinitionIds: ["welcome"],
    });
    assert.equal(exclusive.length, 1);
    assert.equal(exclusive[0]?.definitionId, "welcome");
    assert.equal(exclusive[0]?.reason, "exclusive");
  });

  it("still flags overlapping events for the same person", () => {
    const conflicts = findAssignmentConflicts(
      [
        {
          id: "event",
          title: "Sunday service",
          date: "2026-12-13",
          time: "10:00",
          durationMinutes: 60,
          responsibilities: [],
        },
        {
          id: "rehearsal",
          title: "Rehearsal",
          date: "2026-12-13",
          time: "10:30",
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
    assert.equal(conflicts[0]?.eventId, "rehearsal");
    assert.equal(conflicts[0]?.reason, "overlap");
  });

  it("skips people already assigned to an exclusive responsibility", () => {
    const pool = {
      members: [
        { memberId: "member-a", teamIds: [] },
        { memberId: "member-b", teamIds: [] },
      ],
      missingTeamIds: [],
      missingMemberIds: [],
    };
    const event = {
      id: "event",
      title: "Sunday service",
      date: "2026-12-13",
      time: "10:00",
      durationMinutes: 60,
    };
    const rotate: ResponsibilityDefinition = {
      ...definition,
      teamIds: [],
      memberIds: ["member-a", "member-b"],
      incompatibleDefinitionIds: ["welcome"],
    };

    const excluded = exclusiveMemberIdsForEvent(
      {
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
      rotate,
    );
    assert.deepEqual(excluded, ["member-a"]);

    const result = suggestAssignment({
      definition: rotate,
      pool,
      event,
      history: [],
      excludedMemberIds: excluded,
    });
    assert.deepEqual(result.memberIds, ["member-b"]);
  });
});
