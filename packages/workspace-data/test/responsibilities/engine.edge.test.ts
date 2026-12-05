// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildResponsibilityHistory,
  DEFAULT_DELEGATION_STRATEGY,
  DELEGATION_STRATEGIES,
  exclusiveMemberIdsForEvent,
  findAssignmentConflicts,
  findMatchingAssignmentRule,
  getDelegationStrategy,
  resolvePool,
  suggestAssignment,
} from "../../src/responsibilities/strategies.js";
import type { ResponsibilityAssignment, ResponsibilityDefinition } from "../../src/types/index.js";

const EVENT = {
  id: "event",
  title: "Sunday service",
  date: "2026-12-13",
  type: "Service",
  time: "10:00",
  durationMinutes: 60,
};

const baseDefinition: ResponsibilityDefinition = {
  id: "worship",
  label: "Worship",
  icon: "music",
  color: "violet",
  sortOrder: 0,
  teamIds: [],
  memberIds: [],
  strategy: "rotate",
  strategyConfig: {},
};

function pool(ids: string[]) {
  return {
    members: ids.map((memberId) => ({ memberId, teamIds: [] as string[] })),
    missingTeamIds: [] as string[],
    missingMemberIds: [] as string[],
  };
}

function assignment(
  definitionId: string,
  memberIds: string[],
  id = `assignment-${definitionId}`,
): ResponsibilityAssignment {
  return {
    id,
    definitionId,
    assignees: memberIds.map((memberId) => ({ type: "member" as const, memberId })),
    source: "manual",
    status: "accepted",
  };
}

describe("pool resolution edge cases", () => {
  it("deduplicates a person listed directly and through a selected team", () => {
    const resolved = resolvePool({
      teamIds: ["team-a", "team-b"],
      memberIds: ["member-1", "member-1"],
      teams: [
        { id: "team-a", memberIds: ["member-1", "member-2"] },
        { id: "team-b", memberIds: ["member-1"] },
      ],
      members: [],
    });

    assert.deepEqual(resolved.members, [
      { memberId: "member-1", teamIds: ["team-a", "team-b"] },
      { memberId: "member-2", teamIds: ["team-a"] },
    ]);
  });

  it("adds directory members that belong to a selected team", () => {
    const resolved = resolvePool({
      teamIds: ["team-a"],
      memberIds: [],
      teams: [],
      members: [
        { memberId: "member-2", teamIds: ["team-a", "team-x"] },
        { memberId: "member-3", teamIds: ["team-x"] },
      ],
    });

    assert.deepEqual(
      resolved.members.map((member) => member.memberId),
      ["member-2"],
    );
    assert.deepEqual(resolved.members[0]?.teamIds, ["team-a"]);
  });

  it("reports unknown teams and members when the directory is provided", () => {
    const resolved = resolvePool({
      teamIds: ["team-a", "team-missing"],
      memberIds: ["member-1", "member-missing"],
      teams: [{ id: "team-a", memberIds: ["member-1"] }],
      members: [],
      knownMemberIds: ["member-1"],
    });

    assert.deepEqual(resolved.missingTeamIds, ["team-missing"]);
    assert.deepEqual(resolved.missingMemberIds, ["member-missing"]);
    assert.deepEqual(
      resolved.members.map((member) => member.memberId),
      ["member-1"],
    );
  });

  it("returns an empty pool for an empty configuration", () => {
    assert.deepEqual(resolvePool({ teamIds: [], memberIds: [], teams: [], members: [] }), {
      members: [],
      missingTeamIds: [],
      missingMemberIds: [],
    });
  });
});

describe("delegation strategy registry", () => {
  it("registers every built-in strategy and defaults to manual", () => {
    assert.deepEqual(Object.keys(DELEGATION_STRATEGIES).sort(), [
      "all",
      "fixed",
      "manual",
      "periodRotate",
      "rotate",
    ]);
    assert.equal(DEFAULT_DELEGATION_STRATEGY, "manual");
    assert.equal(getDelegationStrategy("unknown").id, "manual");
    assert.equal(getDelegationStrategy("rotate").id, "rotate");
  });

  it("keeps manual as a no-op", () => {
    const result = suggestAssignment({
      definition: { ...baseDefinition, strategy: "manual" },
      pool: pool(["member-a"]),
      event: EVENT,
      history: [],
    });
    assert.deepEqual(result, { memberIds: [], reason: "manual", strategy: "manual" });
  });
});

describe("all strategy", () => {
  it("returns the whole available pool and skips unavailable people", () => {
    const result = suggestAssignment({
      definition: { ...baseDefinition, strategy: "all" },
      pool: pool(["member-a", "member-b", "member-c"]),
      event: EVENT,
      history: [],
      unavailableMemberIds: ["member-b"],
    });

    assert.deepEqual(result.memberIds, ["member-a", "member-c"]);
    assert.equal(result.reason, "all");
  });

  it("distinguishes an empty pool from a fully unavailable pool", () => {
    assert.equal(
      suggestAssignment({
        definition: { ...baseDefinition, strategy: "all" },
        pool: pool([]),
        event: EVENT,
        history: [],
      }).reason,
      "empty_pool",
    );
    assert.equal(
      suggestAssignment({
        definition: { ...baseDefinition, strategy: "all" },
        pool: pool(["member-a"]),
        event: EVENT,
        history: [],
        unavailableMemberIds: ["member-a"],
      }).reason,
      "all_unavailable",
    );
  });
});

describe("rotate strategy", () => {
  it("breaks ties by least recent assignment date, then by member id", () => {
    const poolIds = ["member-a", "member-b", "member-c"];
    const byDate = suggestAssignment({
      definition: baseDefinition,
      pool: pool(poolIds),
      event: EVENT,
      history: [
        { eventId: "e1", date: "2026-11-01", memberIds: ["member-a"] },
        { eventId: "e2", date: "2026-11-15", memberIds: ["member-b"] },
        { eventId: "e3", date: "2026-11-08", memberIds: ["member-c"] },
      ],
    });
    assert.deepEqual(byDate.memberIds, ["member-a"]);

    const byId = suggestAssignment({
      definition: baseDefinition,
      pool: pool(poolIds),
      event: EVENT,
      history: [],
    });
    assert.deepEqual(byId.memberIds, ["member-a"]);
  });

  it("prefers the fewest past assignments before recency", () => {
    const result = suggestAssignment({
      definition: baseDefinition,
      pool: pool(["member-a", "member-b"]),
      event: EVENT,
      history: [
        { eventId: "e1", date: "2026-11-01", memberIds: ["member-a"] },
        { eventId: "e2", date: "2026-11-08", memberIds: ["member-a"] },
        { eventId: "e3", date: "2026-11-15", memberIds: ["member-b"] },
      ],
    });

    assert.deepEqual(result.memberIds, ["member-b"]);
  });

  it("clamps the requested count to the available pool", () => {
    const result = suggestAssignment({
      definition: { ...baseDefinition, strategyConfig: { count: 9 } },
      pool: pool(["member-a", "member-b"]),
      event: EVENT,
      history: [],
    });
    assert.deepEqual(result.memberIds, ["member-a", "member-b"]);
    assert.equal(result.reason, "rotate");

    const fractional = suggestAssignment({
      definition: { ...baseDefinition, strategyConfig: { count: 2.8 } },
      pool: pool(["member-a", "member-b", "member-c"]),
      event: EVENT,
      history: [],
    });
    assert.equal(fractional.memberIds.length, 2);
  });

  it("treats invalid counts as one person", () => {
    for (const count of [-3, 0, Number.NaN, Number.POSITIVE_INFINITY, "2"]) {
      const result = suggestAssignment({
        definition: {
          ...baseDefinition,
          strategyConfig: { count } as Record<string, unknown>,
        },
        pool: pool(["member-a", "member-b"]),
        event: EVENT,
        history: [],
      });
      assert.equal(result.memberIds.length, 1, `count=${String(count)}`);
    }
  });
});

describe("fixed strategy", () => {
  it("reports each failure reason", () => {
    const run = (strategyConfig: Record<string, unknown>, unavailableMemberIds?: string[]) =>
      suggestAssignment({
        definition: { ...baseDefinition, strategy: "fixed", strategyConfig },
        pool: pool(["member-a"]),
        event: EVENT,
        history: [],
        unavailableMemberIds,
      }).reason;

    assert.equal(run({}), "fixed_member_missing");
    assert.equal(run({ memberId: "" }), "fixed_member_missing");
    assert.equal(run({ memberId: "member-b" }), "fixed_member_ineligible");
    assert.equal(run({ memberId: "member-a" }, ["member-a"]), "fixed_member_unavailable");
    assert.deepEqual(
      suggestAssignment({
        definition: {
          ...baseDefinition,
          strategy: "fixed",
          strategyConfig: { memberId: "member-a" },
        },
        pool: pool(["member-a"]),
        event: EVENT,
        history: [],
      }),
      { memberIds: ["member-a"], reason: "fixed", strategy: "fixed" },
    );
  });
});

describe("period rotate strategy", () => {
  const weeklyDefinition: ResponsibilityDefinition = {
    ...baseDefinition,
    strategy: "periodRotate",
    strategyConfig: {
      period: "week",
      interval: 2,
      anchorDate: "2026-01-04",
      sequence: ["member-a", "member-b"],
    },
  };

  it("steps through the sequence by anchored period", () => {
    const suggestOn = (date: string) =>
      suggestAssignment({
        definition: weeklyDefinition,
        pool: pool(["member-a", "member-b"]),
        event: { ...EVENT, date },
        history: [],
      });

    assert.deepEqual(suggestOn("2026-01-04").memberIds, ["member-a"]);
    assert.deepEqual(suggestOn("2026-01-11").memberIds, ["member-a"]);
    assert.deepEqual(suggestOn("2026-01-18").memberIds, ["member-b"]);
    assert.deepEqual(suggestOn("2026-01-03").memberIds, ["member-b"]);
  });

  it("filters the configured sequence to eligible people and deduplicates it", () => {
    const result = suggestAssignment({
      definition: {
        ...baseDefinition,
        strategy: "periodRotate",
        strategyConfig: {
          period: "month",
          interval: 1,
          anchorDate: "2026-01-01",
          sequence: ["member-b", "member-b", "outsider"],
        },
      },
      pool: pool(["member-a", "member-b"]),
      event: { ...EVENT, date: "2026-03-01" },
      history: [],
    });

    assert.deepEqual(result.memberIds, ["member-b"]);
  });

  it("falls back to a sorted interval when no sequence is configured", () => {
    const result = suggestAssignment({
      definition: {
        ...baseDefinition,
        strategy: "periodRotate",
        strategyConfig: { period: "month", interval: 1, anchorDate: "2026-01-01" },
      },
      pool: pool(["member-b", "member-a"]),
      event: { ...EVENT, date: "2026-02-01" },
      history: [],
    });

    assert.deepEqual(result.memberIds, ["member-b"]);
  });

  it("rolls over daily periods", () => {
    const definition: ResponsibilityDefinition = {
      ...baseDefinition,
      strategy: "periodRotate",
      strategyConfig: {
        period: "days",
        interval: 3,
        anchorDate: "2026-01-01",
        sequence: ["member-a", "member-b"],
      },
    };
    const suggestOn = (date: string) =>
      suggestAssignment({
        definition,
        pool: pool(["member-a", "member-b"]),
        event: { ...EVENT, date },
        history: [],
      }).memberIds;

    assert.deepEqual(suggestOn("2026-01-01"), ["member-a"]);
    assert.deepEqual(suggestOn("2026-01-03"), ["member-a"]);
    assert.deepEqual(suggestOn("2026-01-04"), ["member-b"]);
    assert.deepEqual(suggestOn("2026-01-07"), ["member-a"]);
  });

  it("reports an excluded anchored person distinctly", () => {
    const result = suggestAssignment({
      definition: weeklyDefinition,
      pool: pool(["member-a", "member-b"]),
      event: { ...EVENT, date: "2026-01-04" },
      history: [],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(result.memberIds, []);
    assert.equal(result.reason, "period_member_excluded");
  });

  it("skips to the next person only when skipUnavailable is enabled", () => {
    const skipDefinition: ResponsibilityDefinition = {
      ...weeklyDefinition,
      strategyConfig: { ...weeklyDefinition.strategyConfig, skipUnavailable: true },
    };
    const unavailable = suggestAssignment({
      definition: skipDefinition,
      pool: pool(["member-a", "member-b"]),
      event: { ...EVENT, date: "2026-01-04" },
      history: [],
      unavailableMemberIds: ["member-a"],
    });
    assert.deepEqual(unavailable.memberIds, ["member-b"]);
    assert.equal(unavailable.reason, "period_rotate_skipped");

    const excluded = suggestAssignment({
      definition: skipDefinition,
      pool: pool(["member-a", "member-b"]),
      event: { ...EVENT, date: "2026-01-04" },
      history: [],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(excluded.memberIds, ["member-b"]);

    const everyoneBlocked = suggestAssignment({
      definition: skipDefinition,
      pool: pool(["member-a", "member-b"]),
      event: { ...EVENT, date: "2026-01-04" },
      history: [],
      unavailableMemberIds: ["member-b"],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(everyoneBlocked.memberIds, []);
    assert.equal(everyoneBlocked.reason, "all_unavailable");
  });

  it("returns explicit reasons for invalid configuration and unavailable picks", () => {
    const invalid = suggestAssignment({
      definition: {
        ...baseDefinition,
        strategy: "periodRotate",
        strategyConfig: { period: "month", interval: 1, anchorDate: "" },
      },
      pool: pool(["member-a"]),
      event: EVENT,
      history: [],
    });
    assert.equal(invalid.reason, "invalid_period");

    const unavailable = suggestAssignment({
      definition: weeklyDefinition,
      pool: pool(["member-a", "member-b"]),
      event: { ...EVENT, date: "2026-01-04" },
      history: [],
      unavailableMemberIds: ["member-a"],
    });
    assert.deepEqual(unavailable.memberIds, []);
    assert.equal(unavailable.reason, "period_member_unavailable");

    const empty = suggestAssignment({
      definition: weeklyDefinition,
      pool: pool([]),
      event: EVENT,
      history: [],
    });
    assert.equal(empty.reason, "empty_pool");
  });
});

describe("assignment rules", () => {
  it("ignores rule sets that are not version 1", () => {
    const rule = findMatchingAssignmentRule(
      { version: 2, rules: [] } as unknown as ResponsibilityDefinition["assignmentRules"],
      EVENT,
    );
    assert.equal(rule, undefined);
  });

  it("matches an open ended date range from either side", () => {
    const endOnly = {
      version: 1 as const,
      rules: [
        {
          id: "until-december",
          name: "Until December",
          conditionType: "dateRange" as const,
          conditions: { endsOn: "2026-12-01" },
          strategy: "all" as const,
          strategyConfig: {},
        },
      ],
    };

    assert.equal(findMatchingAssignmentRule(endOnly, EVENT), undefined);
    assert.equal(
      findMatchingAssignmentRule(endOnly, { ...EVENT, date: "2026-11-30" })?.id,
      "until-december",
    );
  });

  it("requires both the date range and the weekday when both are configured", () => {
    const ruleSet = {
      version: 1 as const,
      rules: [
        {
          id: "sunday-season",
          name: "Sunday season",
          conditionType: "dateRange" as const,
          conditions: { weekdays: [0], startsOn: "2026-12-01", endsOn: "2026-12-31" },
          strategy: "all" as const,
          strategyConfig: {},
        },
      ],
    };

    assert.equal(findMatchingAssignmentRule(ruleSet, EVENT)?.id, "sunday-season");
    assert.equal(findMatchingAssignmentRule(ruleSet, { ...EVENT, date: "2026-12-14" }), undefined);
    assert.equal(findMatchingAssignmentRule(ruleSet, { ...EVENT, date: "2027-01-03" }), undefined);
  });

  it("does not match an event type rule when the event has no type", () => {
    const ruleSet = {
      version: 1 as const,
      rules: [
        {
          id: "rehearsal",
          name: "Rehearsal",
          conditionType: "eventType" as const,
          conditions: { eventTypes: ["rehearsal"] },
          strategy: "all" as const,
          strategyConfig: {},
        },
      ],
    };

    assert.equal(findMatchingAssignmentRule(ruleSet, { ...EVENT, type: undefined }), undefined);
    assert.equal(
      findMatchingAssignmentRule(ruleSet, { ...EVENT, type: "  REHEARSAL " })?.id,
      "rehearsal",
    );
  });

  it("uses the rule strategy config and inherits the definition pool", () => {
    let resolveCalls = 0;
    const result = suggestAssignment({
      definition: {
        ...baseDefinition,
        strategy: "manual",
        strategyConfig: {},
        assignmentRules: {
          version: 1,
          rules: [
            {
              id: "two-people",
              name: "Two people",
              conditionType: "weekday",
              conditions: { weekdays: [0] },
              strategy: "all",
              strategyConfig: { avoidTogether: [["member-a", "member-b"]] },
            },
          ],
        },
      },
      pool: pool(["member-a", "member-b", "member-c"]),
      event: EVENT,
      history: [],
      resolveRulePool: () => {
        resolveCalls += 1;
        return pool(["member-c"]);
      },
    });

    assert.equal(resolveCalls, 0);
    assert.deepEqual(result.memberIds, ["member-a", "member-c"]);
    assert.equal(result.strategy, "all");
    assert.equal(result.ruleId, "two-people");
  });
});

describe("suggestion exclusions", () => {
  it("skips excluded members in rotate and all", () => {
    const rotate = suggestAssignment({
      definition: baseDefinition,
      pool: pool(["member-a", "member-b"]),
      event: EVENT,
      history: [],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(rotate.memberIds, ["member-b"]);

    const all = suggestAssignment({
      definition: { ...baseDefinition, strategy: "all" },
      pool: pool(["member-a", "member-b"]),
      event: EVENT,
      history: [],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(all.memberIds, ["member-b"]);
  });

  it("reports exclusions separately from unavailable people", () => {
    const excluded = suggestAssignment({
      definition: { ...baseDefinition, strategy: "all" },
      pool: pool(["member-a"]),
      event: EVENT,
      history: [],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(excluded.memberIds, []);
    assert.equal(excluded.reason, "all_excluded");

    const unavailable = suggestAssignment({
      definition: { ...baseDefinition, strategy: "all" },
      pool: pool(["member-a"]),
      event: EVENT,
      history: [],
      unavailableMemberIds: ["member-a"],
    });
    assert.equal(unavailable.reason, "all_unavailable");
  });

  it("distinguishes exclusion from unavailability in rotate", () => {
    const excluded = suggestAssignment({
      definition: baseDefinition,
      pool: pool(["member-a", "member-b"]),
      event: EVENT,
      history: [],
      excludedMemberIds: ["member-a", "member-b"],
    });
    assert.equal(excluded.reason, "all_excluded");

    const mixed = suggestAssignment({
      definition: baseDefinition,
      pool: pool(["member-a", "member-b"]),
      event: EVENT,
      history: [],
      unavailableMemberIds: ["member-a"],
      excludedMemberIds: ["member-b"],
    });
    assert.equal(mixed.reason, "all_unavailable");
  });

  it("never assigns an excluded fixed person", () => {
    const result = suggestAssignment({
      definition: {
        ...baseDefinition,
        strategy: "fixed",
        strategyConfig: { memberId: "member-a" },
      },
      pool: pool(["member-a"]),
      event: EVENT,
      history: [],
      excludedMemberIds: ["member-a"],
    });
    assert.deepEqual(result.memberIds, []);
    assert.equal(result.reason, "fixed_member_excluded");
  });
});

describe("exclusive responsibilities", () => {
  it("collects members already assigned to linked responsibilities", () => {
    const event = {
      responsibilities: [
        assignment("worship", ["member-a"]),
        assignment("sermon", ["member-b", "member-c"]),
        assignment("sound", ["member-d"]),
      ],
    };
    const definition: ResponsibilityDefinition = {
      ...baseDefinition,
      id: "sermon",
      incompatibleDefinitionIds: ["worship"],
    };

    assert.deepEqual(exclusiveMemberIdsForEvent(event, definition), ["member-a"]);
    assert.deepEqual(
      exclusiveMemberIdsForEvent(event, { ...definition, incompatibleDefinitionIds: [] }),
      [],
    );
  });

  it("ignores external assignees and the definition's own assignment", () => {
    const event = {
      responsibilities: [
        {
          ...assignment("worship", ["member-a"]),
          assignees: [
            { type: "external" as const, name: "Guest worship leader" },
            { type: "member" as const, memberId: "member-a" },
          ],
        },
        assignment("sermon", ["member-z"]),
      ],
    };
    const definition: ResponsibilityDefinition = {
      ...baseDefinition,
      id: "sermon",
      incompatibleDefinitionIds: ["worship", "sermon"],
    };

    assert.deepEqual(exclusiveMemberIdsForEvent(event, definition), ["member-a"]);
  });
});

describe("history", () => {
  const events = [
    {
      id: "old",
      date: "2026-10-04",
      responsibilities: [assignment("worship", ["member-a"])],
    },
    {
      id: "recent",
      date: "2026-11-29",
      responsibilities: [
        assignment("worship", ["member-b"]),
        assignment("sound", ["member-c"]),
        {
          ...assignment("worship", ["member-d"]),
          assignees: [{ type: "external" as const, name: "Guest" }],
        },
      ],
    },
  ];

  it("collects member assignments in ascending date order", () => {
    assert.deepEqual(buildResponsibilityHistory(events, "worship"), [
      { eventId: "old", date: "2026-10-04", memberIds: ["member-a"] },
      { eventId: "recent", date: "2026-11-29", memberIds: ["member-b"] },
    ]);
  });

  it("filters by date and excludes the target event", () => {
    assert.deepEqual(buildResponsibilityHistory(events, "worship", { beforeDate: "2026-11-01" }), [
      { eventId: "old", date: "2026-10-04", memberIds: ["member-a"] },
    ]);
    assert.deepEqual(
      buildResponsibilityHistory(events, "worship", { excludeEventId: "recent" }).map(
        (entry) => entry.eventId,
      ),
      ["old"],
    );
    assert.deepEqual(buildResponsibilityHistory(events, "unknown"), []);
  });
});

describe("service auto-fill scenario", () => {
  const people = ["ana", "bruno", "carla"];
  const worship: ResponsibilityDefinition = {
    ...baseDefinition,
    id: "worship",
    incompatibleDefinitionIds: ["sermon"],
  };
  const sermon: ResponsibilityDefinition = {
    ...baseDefinition,
    id: "sermon",
    incompatibleDefinitionIds: ["worship"],
  };
  const leader: ResponsibilityDefinition = { ...baseDefinition, id: "leader" };

  function fill(definitions: ResponsibilityDefinition[]): ResponsibilityAssignment[] {
    const assignments: ResponsibilityAssignment[] = [];
    for (const definition of definitions) {
      const excluded = exclusiveMemberIdsForEvent({ responsibilities: assignments }, definition);
      const result = suggestAssignment({
        definition,
        pool: pool(people),
        event: EVENT,
        history: [],
        excludedMemberIds: excluded,
      });
      if (result.memberIds.length > 0) {
        assignments.push(assignment(definition.id, result.memberIds));
      }
    }
    return assignments;
  }

  const assignedTo = (assignments: ResponsibilityAssignment[], definitionId: string) =>
    assignments.find((entry) => entry.definitionId === definitionId)?.assignees;

  it("keeps the exclusive pair apart while allowing combined roles", () => {
    const assignments = fill([worship, sermon, leader]);

    assert.deepEqual(assignedTo(assignments, "worship"), [{ type: "member", memberId: "ana" }]);
    assert.deepEqual(assignedTo(assignments, "sermon"), [{ type: "member", memberId: "bruno" }]);
    assert.deepEqual(assignedTo(assignments, "leader"), [{ type: "member", memberId: "ana" }]);
  });

  it("produces the same separation when the order is reversed", () => {
    const assignments = fill([sermon, worship]);

    assert.deepEqual(assignedTo(assignments, "sermon"), [{ type: "member", memberId: "ana" }]);
    assert.deepEqual(assignedTo(assignments, "worship"), [{ type: "member", memberId: "bruno" }]);
  });

  it("only warns for the exclusive pair, not for combined roles", () => {
    const assignments = fill([worship, sermon, leader]);
    const event = {
      id: EVENT.id,
      title: EVENT.title,
      date: EVENT.date,
      time: EVENT.time,
      durationMinutes: EVENT.durationMinutes,
      responsibilities: assignments,
    };

    const leaderMembers = ["ana"];
    assert.deepEqual(findAssignmentConflicts([event], EVENT.id, leaderMembers, "leader"), []);
    assert.deepEqual(
      findAssignmentConflicts([event], EVENT.id, leaderMembers, "worship", {
        exclusiveDefinitionIds: worship.incompatibleDefinitionIds,
      }),
      [],
    );
  });
});

describe("conflict detection", () => {
  const targetEvent = {
    id: "event",
    title: "Sunday service",
    date: "2026-12-13",
    time: "10:00",
    durationMinutes: 60,
    responsibilities: [assignment("sermon", ["member-a"])],
  };

  it("returns nothing without members or a matching target event", () => {
    assert.deepEqual(findAssignmentConflicts([targetEvent], "event", [], "worship"), []);
    assert.deepEqual(
      findAssignmentConflicts([targetEvent], "missing", ["member-a"], "worship"),
      [],
    );
  });

  it("flags exclusive pairs inside one event", () => {
    const conflicts = findAssignmentConflicts([targetEvent], "event", ["member-a"], "worship", {
      exclusiveDefinitionIds: ["sermon"],
    });
    assert.deepEqual(conflicts, [
      {
        memberId: "member-a",
        eventId: "event",
        eventTitle: "Sunday service",
        definitionId: "sermon",
        reason: "exclusive",
      },
    ]);
  });

  it("allows an unrelated pair inside one event", () => {
    assert.deepEqual(findAssignmentConflicts([targetEvent], "event", ["member-a"], "worship"), []);
  });

  it("flags the same person in overlapping events regardless of the pair", () => {
    const events = [
      { ...targetEvent, responsibilities: [] },
      {
        id: "rehearsal",
        title: "Rehearsal",
        date: "2026-12-13",
        time: "10:30",
        durationMinutes: 60,
        responsibilities: [assignment("sound", ["member-a"])],
      },
    ];
    const conflicts = findAssignmentConflicts(events, "event", ["member-a"], "worship");
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0]?.eventId, "rehearsal");
    assert.equal(conflicts[0]?.reason, "overlap");
  });

  it("ignores events that only touch or happen on another day", () => {
    const touching = [
      { ...targetEvent, responsibilities: [] },
      {
        id: "later",
        title: "Later",
        date: "2026-12-13",
        time: "11:00",
        durationMinutes: 60,
        responsibilities: [assignment("sound", ["member-a"])],
      },
    ];
    assert.deepEqual(findAssignmentConflicts(touching, "event", ["member-a"], "worship"), []);

    const nextDay = [
      { ...targetEvent, responsibilities: [] },
      {
        id: "tomorrow",
        title: "Tomorrow",
        date: "2026-12-14",
        time: "10:00",
        durationMinutes: 60,
        responsibilities: [assignment("sound", ["member-a"])],
      },
    ];
    assert.deepEqual(findAssignmentConflicts(nextDay, "event", ["member-a"], "worship"), []);
  });

  it("reports every exclusive partner that holds a selected member", () => {
    const event = {
      ...targetEvent,
      responsibilities: [assignment("sermon", ["member-a"]), assignment("leader", ["member-b"])],
    };
    const conflicts = findAssignmentConflicts(
      [event],
      "event",
      ["member-a", "member-b"],
      "worship",
      { exclusiveDefinitionIds: ["sermon", "leader"] },
    );

    assert.deepEqual(
      conflicts.map((conflict) => `${conflict.definitionId}:${conflict.memberId}`).sort(),
      ["leader:member-b", "sermon:member-a"],
    );
  });

  it("ignores the responsibility being edited", () => {
    const events = [
      {
        ...targetEvent,
        responsibilities: [assignment("worship", ["member-a"])],
      },
    ];
    assert.deepEqual(findAssignmentConflicts(events, "event", ["member-a"], "worship"), []);
  });
});
