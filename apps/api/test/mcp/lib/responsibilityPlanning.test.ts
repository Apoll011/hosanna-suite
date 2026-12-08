// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  exclusiveMemberIdsForEvent,
  findAssignmentConflicts,
  findMatchingAssignmentRule,
  normalizeExternalNames,
  parseRuleSet,
  resolvePool,
  responsibleMemberIds,
  suggestAssignment,
  type PlanningDefinition,
  type PlanningEvent,
} from "../../../src/mcp/lib/responsibilityPlanning.js";

const MEMBERS = [
  { memberId: "mem-a", name: "Ana" },
  { memberId: "mem-b", name: "Bruno" },
  { memberId: "mem-c", name: "Carla" },
];
const TEAMS = [{ id: "team-1", name: "Vocals", memberIds: ["mem-a", "mem-b"] }];

function definition(overrides: Partial<PlanningDefinition> = {}): PlanningDefinition {
  return {
    id: "def-1",
    label: "Worship leader",
    strategy: "rotate",
    strategyConfig: { count: 1 },
    assignmentRules: { version: 1, rules: [] },
    teamIds: [],
    memberIds: [],
    ...overrides,
  };
}

function event(overrides: Partial<PlanningEvent> = {}): PlanningEvent {
  return {
    id: "event-1",
    title: "Sunday service",
    date: "2026-08-02",
    type: "service",
    time: "10:00",
    durationMinutes: 90,
    responsibilities: [],
    ...overrides,
  };
}

describe("responsibility planning — pools and rules", () => {
  it("resolves direct members and team members, ignoring unknown ids", () => {
    const pool = resolvePool({
      teamIds: ["team-1", "team-missing"],
      memberIds: ["mem-c", "mem-unknown"],
      members: MEMBERS,
      teams: TEAMS,
    });
    assert.deepEqual(
      pool.members.map((member) => member.memberId),
      ["mem-a", "mem-b", "mem-c"],
    );
    assert.deepEqual(pool.missingTeamIds, ["team-missing"]);
    assert.deepEqual(pool.missingMemberIds, ["mem-unknown"]);
    assert.deepEqual(pool.members[0]!.teamIds, ["team-1"]);
  });

  it("rejects malformed rule sets and matches the first applicable rule", () => {
    assert.equal(parseRuleSet({ version: 2, rules: [] }), undefined);
    assert.equal(parseRuleSet([]), undefined);

    const ruleSet = parseRuleSet({
      version: 1,
      rules: [
        {
          id: "sunday",
          name: "Sunday",
          conditionType: "weekday",
          conditions: { weekdays: [0] },
          strategy: "rotate",
          strategyConfig: {},
        },
        {
          id: "summer",
          name: "Summer",
          conditionType: "dateRange",
          conditions: { startsOn: "2026-06-01", endsOn: "2026-08-31" },
          strategy: "fixed",
          strategyConfig: { memberId: "mem-a" },
        },
      ],
    });
    const matched = findMatchingAssignmentRule(ruleSet, {
      date: "2026-08-02",
      type: "service",
    });
    assert.equal(matched?.id, "sunday");
  });
});

describe("responsibility planning — strategies", () => {
  const pool = resolvePool({
    teamIds: [],
    memberIds: ["mem-a", "mem-b", "mem-c"],
    members: MEMBERS,
    teams: TEAMS,
  });

  it("rotate prefers the member with fewer assignments", () => {
    const result = suggestAssignment({
      definition: definition(),
      pool,
      event: event(),
      history: [
        { date: "2026-07-26", memberIds: ["mem-a"] },
        { date: "2026-07-19", memberIds: ["mem-b"] },
      ],
      unavailableMemberIds: [],
    });
    assert.equal(result.strategy, "rotate");
    assert.deepEqual(result.memberIds, ["mem-c"]);
  });

  it("rotate skips blocked members", () => {
    const result = suggestAssignment({
      definition: definition(),
      pool,
      event: event(),
      history: [],
      unavailableMemberIds: ["mem-a"],
    });
    assert.deepEqual(result.memberIds, ["mem-b"]);
  });

  it("fixed returns nothing when the chosen member is blocked", () => {
    const result = suggestAssignment({
      definition: definition({
        strategy: "fixed",
        strategyConfig: { memberId: "mem-a" },
      }),
      pool,
      event: event(),
      history: [],
      unavailableMemberIds: ["mem-a"],
    });
    assert.equal(result.reason, "fixed_member_unavailable");
    assert.deepEqual(result.memberIds, []);
  });

  it("periodRotate follows the configured sequence and window", () => {
    const result = suggestAssignment({
      definition: definition({
        strategy: "periodRotate",
        strategyConfig: {
          anchorDate: "2026-08-02",
          period: "week",
          interval: 1,
          sequence: ["mem-a", "mem-b"],
        },
      }),
      pool,
      event: event({ date: "2026-08-09" }),
      history: [],
      unavailableMemberIds: [],
    });
    assert.equal(result.reason, "period_rotate");
    assert.deepEqual(result.memberIds, ["mem-b"]);
  });

  it("uses a matching rule pool and strategy instead of the definition default", () => {
    const ruleSet = parseRuleSet({
      version: 1,
      rules: [
        {
          id: "carla-only",
          name: "Carla only",
          conditionType: "eventType",
          conditions: { eventTypes: ["service"] },
          pool: { teamIds: [], memberIds: ["mem-c"] },
          strategy: "all",
          strategyConfig: {},
        },
      ],
    });
    const result = suggestAssignment({
      definition: definition({ assignmentRules: ruleSet }),
      pool,
      rulePool: resolvePool({
        teamIds: [],
        memberIds: ["mem-c"],
        members: MEMBERS,
        teams: TEAMS,
      }),
      rule: ruleSet!.rules[0],
      event: event(),
      history: [],
      unavailableMemberIds: [],
    });
    assert.equal(result.strategy, "all");
    assert.equal(result.ruleId, "carla-only");
    assert.deepEqual(result.memberIds, ["mem-c"]);
  });

  it("does not assign anyone when every pool member is unavailable", () => {
    const result = suggestAssignment({
      definition: definition({ strategy: "all", strategyConfig: {} }),
      pool,
      event: event(),
      history: [],
      unavailableMemberIds: ["mem-a", "mem-b", "mem-c"],
    });
    assert.equal(result.reason, "all_unavailable");
    assert.deepEqual(result.memberIds, []);
  });
});

describe("responsibility planning — assignments and conflicts", () => {
  it("normalizes external assignee names and drops duplicates", () => {
    assert.deepEqual(normalizeExternalNames([" Guest ", "guest", "", "Ana"]), ["Guest", "Ana"]);
    assert.deepEqual(normalizeExternalNames(undefined), []);
  });

  it("extracts only linked member assignees", () => {
    assert.deepEqual(
      responsibleMemberIds([
        {
          definitionId: "def-1",
          assignees: [
            { type: "member", memberId: "mem-a" },
            { type: "external", name: "Guest" },
            { memberId: "mem-b" },
          ],
        },
      ]),
      ["mem-a"],
    );
  });

  it("reports overlapping events that already use the selected member", () => {
    const target = event();
    const conflicts = findAssignmentConflicts({
      events: [
        target,
        event({
          id: "event-2",
          title: "Rehearsal",
          time: "10:30",
          responsibilities: [
            {
              definitionId: "def-2",
              assignees: [{ type: "member", memberId: "mem-a" }],
            },
          ],
        }),
        event({
          id: "event-3",
          title: "Evening",
          time: "19:00",
          responsibilities: [
            {
              definitionId: "def-3",
              assignees: [{ type: "member", memberId: "mem-a" }],
            },
          ],
        }),
      ],
      targetEvent: target,
      memberIds: ["mem-a"],
      targetDefinitionId: "def-1",
      memberNameById: new Map(MEMBERS.map((member) => [member.memberId, member.name])),
    });
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0]!.eventId, "event-2");
    assert.equal(conflicts[0]!.memberName, "Ana");
    assert.equal(conflicts[0]!.reason, "overlap");
  });
});

describe("responsibility planning — exclusive responsibilities", () => {
  const memberNameById = new Map(MEMBERS.map((member) => [member.memberId, member.name]));

  it("excludes people already assigned to a linked responsibility", () => {
    const target = event({
      responsibilities: [
        {
          definitionId: "sermon",
          assignees: [
            { type: "member", memberId: "mem-a" },
            { type: "external", name: "Guest preacher" },
          ],
        },
        {
          definitionId: "welcome",
          assignees: [{ type: "member", memberId: "mem-b" }],
        },
      ],
    });

    assert.deepEqual(exclusiveMemberIdsForEvent(target, { ...definition(), id: "worship" }), []);
    assert.deepEqual(
      exclusiveMemberIdsForEvent(target, {
        ...definition(),
        id: "worship",
        incompatibleDefinitionIds: ["sermon"],
      }),
      ["mem-a"],
    );
  });

  it("reports exclusive pairs inside one event with a distinct reason", () => {
    const target = event({
      responsibilities: [
        {
          definitionId: "sermon",
          assignees: [{ type: "member", memberId: "mem-a" }],
        },
      ],
    });

    const allowed = findAssignmentConflicts({
      events: [target],
      targetEvent: target,
      memberIds: ["mem-a"],
      targetDefinitionId: "worship",
      memberNameById,
    });
    assert.deepEqual(allowed, []);

    const exclusive = findAssignmentConflicts({
      events: [target],
      targetEvent: target,
      memberIds: ["mem-a"],
      targetDefinitionId: "worship",
      memberNameById,
      exclusiveDefinitionIds: ["sermon"],
    });
    assert.equal(exclusive.length, 1);
    assert.equal(exclusive[0]!.definitionId, "sermon");
    assert.equal(exclusive[0]!.reason, "exclusive");
  });

  it("skips excluded members before resolving the strategy", () => {
    const result = suggestAssignment({
      definition: definition({ strategy: "all" }),
      pool: {
        members: MEMBERS.map((member) => ({ memberId: member.memberId, teamIds: [] })),
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: { date: "2026-08-02", type: "service" },
      history: [],
      unavailableMemberIds: [],
      excludedMemberIds: ["mem-a"],
    });

    assert.deepEqual(result.memberIds, ["mem-b", "mem-c"]);
  });

  it("reports an all-excluded pool separately from unavailability", () => {
    const excluded = suggestAssignment({
      definition: definition({ strategy: "all" }),
      pool: {
        members: [{ memberId: "mem-a", teamIds: [] }],
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: { date: "2026-08-02", type: "service" },
      history: [],
      unavailableMemberIds: [],
      excludedMemberIds: ["mem-a"],
    });
    assert.equal(excluded.reason, "all_excluded");

    const unavailable = suggestAssignment({
      definition: definition({ strategy: "all" }),
      pool: {
        members: [{ memberId: "mem-a", teamIds: [] }],
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: { date: "2026-08-02", type: "service" },
      history: [],
      unavailableMemberIds: ["mem-a"],
    });
    assert.equal(unavailable.reason, "all_unavailable");
  });

  it("skips to the next person when period rotation opts into skipUnavailable", () => {
    const result = suggestAssignment({
      definition: definition({
        strategy: "periodRotate",
        strategyConfig: {
          period: "week",
          interval: 2,
          anchorDate: "2026-01-04",
          sequence: ["mem-a", "mem-b"],
          skipUnavailable: true,
        },
      }),
      pool: {
        members: [
          { memberId: "mem-a", teamIds: [] },
          { memberId: "mem-b", teamIds: [] },
        ],
        missingTeamIds: [],
        missingMemberIds: [],
      },
      event: event({ date: "2026-01-04" }),
      history: [],
      unavailableMemberIds: ["mem-a"],
    });
    assert.deepEqual(result.memberIds, ["mem-b"]);
    assert.equal(result.reason, "period_rotate_skipped");
  });
});
