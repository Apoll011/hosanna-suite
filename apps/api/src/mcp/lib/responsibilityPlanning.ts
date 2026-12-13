// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { McpContext } from "../context.js";
import { requireWriteEntitlement } from "../context.js";
import { syncCache } from "../../services/syncCache.service.js";
import {
  aggregateAssignmentStatus,
  initializeAssignees,
  mergeAssigneeResponseState,
  notifyPendingAssignees,
} from "../../services/assignmentRequest.service.js";
import { blockoutOccursOn } from "../../lib/availability.js";

export type DelegationStrategyId = "manual" | "all" | "rotate" | "fixed" | "periodRotate";
export type ResponsibilityStrategyConfig = {
  count?: number;
  memberId?: string;
  anchorDate?: string;
  period?: "week" | "month" | "days";
  interval?: number;
  sequence?: string[];
  skipUnavailable?: boolean;
  avoidTogether?: [string, string][];
  [key: string]: unknown;
};
export type ResponsibilityRule = {
  id: string;
  name: string;
  conditionType: "weekday" | "eventType" | "dateRange";
  conditions: {
    weekdays?: number[];
    eventTypes?: string[];
    startsOn?: string;
    endsOn?: string;
  };
  pool?: { teamIds: string[]; memberIds: string[] };
  strategy: DelegationStrategyId;
  strategyConfig: ResponsibilityStrategyConfig;
};
export type ResponsibilityRuleSet = { version: 1; rules: ResponsibilityRule[] };
export type PlanningDefinition = {
  id: string;
  label: string;
  strategy: string;
  strategyConfig: unknown;
  assignmentRules: unknown;
  teamIds: string[];
  memberIds: string[];
  incompatibleDefinitionIds?: string[];
};
export type PlanningEvent = {
  id: string;
  title: string;
  date: string;
  type: string;
  time: string;
  durationMinutes: number;
  responsibilities: unknown;
};

export type PlanningMember = { memberId: string; name: string };
export type PlanningTeam = { id: string; name: string; memberIds: string[] };

export type ResolvedPool = {
  members: Array<{ memberId: string; teamIds: string[] }>;
  missingTeamIds: string[];
  missingMemberIds: string[];
};

export type AssignmentSuggestion = {
  definitionId: string;
  label: string;
  strategy: DelegationStrategyId;
  ruleId?: string;
  memberIds: string[];
  members: Array<{ memberId: string; name: string }>;
  reason: string;
  poolMemberIds: string[];
  unavailableMemberIds: string[];
  historySize: number;
  conflicts: AssignmentConflict[];
};

export type AssignmentConflict = {
  memberId: string;
  memberName: string | null;
  eventId: string;
  eventTitle: string;
  definitionId: string;
  reason: "exclusive" | "overlap";
};

type AssignmentAssignee =
  | { type: "member"; memberId: string; notified?: boolean }
  | { type: "external"; name: string; notified?: boolean };

type StoredAssignment = {
  id: string;
  definitionId: string;
  ruleId?: string;
  assignees: AssignmentAssignee[];
  source: string;
  status: "pending" | "accepted" | "declined";
};

const STRATEGIES: readonly DelegationStrategyId[] = [
  "manual",
  "all",
  "rotate",
  "fixed",
  "periodRotate",
];

function parseStrategy(value: unknown): DelegationStrategyId {
  return typeof value === "string" && STRATEGIES.includes(value as DelegationStrategyId)
    ? (value as DelegationStrategyId)
    : "manual";
}

function parseStrategyConfig(value: unknown): ResponsibilityStrategyConfig {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as ResponsibilityStrategyConfig)
    : {};
}

export function parseRuleSet(value: unknown): ResponsibilityRuleSet | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as { version?: unknown; rules?: unknown };
  if (raw.version !== 1 || !Array.isArray(raw.rules)) return undefined;
  return { version: 1, rules: raw.rules as ResponsibilityRule[] };
}

function avoidPairs(config: ResponsibilityStrategyConfig): [string, string][] {
  if (!Array.isArray(config.avoidTogether)) return [];
  return config.avoidTogether.filter(
    (pair): pair is [string, string] =>
      Array.isArray(pair) &&
      pair.length === 2 &&
      typeof pair[0] === "string" &&
      typeof pair[1] === "string",
  );
}

export function resolvePool(input: {
  teamIds: string[];
  memberIds: string[];
  members: PlanningMember[];
  teams: PlanningTeam[];
}): ResolvedPool {
  const known = new Set(input.members.map((member) => member.memberId));
  const teamById = new Map(input.teams.map((team) => [team.id, team]));
  const memberTeams = new Map<string, Set<string>>();

  const addMember = (memberId: string, teamIds: string[]) => {
    if (!known.has(memberId)) return;
    const set = memberTeams.get(memberId) ?? new Set<string>();
    for (const teamId of teamIds) set.add(teamId);
    memberTeams.set(memberId, set);
  };

  for (const memberId of input.memberIds) addMember(memberId, []);
  for (const teamId of input.teamIds) {
    const team = teamById.get(teamId);
    if (!team) continue;
    for (const memberId of team.memberIds) addMember(memberId, [teamId]);
  }

  return {
    members: [...memberTeams.entries()]
      .map(([memberId, teamIds]) => ({ memberId, teamIds: [...teamIds].sort() }))
      .sort((a, b) => a.memberId.localeCompare(b.memberId)),
    missingTeamIds: input.teamIds.filter((id) => !teamById.has(id)),
    missingMemberIds: input.memberIds.filter((id) => !known.has(id)),
  };
}

export function findMatchingAssignmentRule(
  ruleSet: ResponsibilityRuleSet | undefined,
  event: Pick<PlanningEvent, "date" | "type">,
): ResponsibilityRule | undefined {
  if (!ruleSet) return undefined;
  const date = event.date;
  const parsedDate = Date.parse(`${date}T00:00:00.000Z`);
  const weekday = Number.isNaN(parsedDate) ? -1 : new Date(parsedDate).getUTCDay();
  const eventType = event.type?.trim().toLocaleLowerCase();
  return ruleSet.rules.find((rule) => {
    const conditions = rule.conditions ?? {};
    if (rule.conditionType === "weekday" && !conditions.weekdays?.includes(weekday)) {
      return false;
    }
    if (
      rule.conditionType === "eventType" &&
      (!conditions.eventTypes?.length ||
        !conditions.eventTypes.some((type) => type.trim().toLocaleLowerCase() === eventType))
    ) {
      return false;
    }
    if (rule.conditionType === "dateRange" && !conditions.startsOn && !conditions.endsOn) {
      return false;
    }
    if (
      rule.conditionType !== "weekday" &&
      conditions.weekdays?.length &&
      !conditions.weekdays.includes(weekday)
    ) {
      return false;
    }
    if (
      conditions.eventTypes?.length &&
      rule.conditionType !== "eventType" &&
      !conditions.eventTypes.some((type) => type.trim().toLocaleLowerCase() === eventType)
    ) {
      return false;
    }
    if (conditions.startsOn && date < conditions.startsOn) return false;
    if (conditions.endsOn && date > conditions.endsOn) return false;
    return true;
  });
}

function countAssignments(history: Array<{ date: string; memberIds: string[] }>) {
  const counts = new Map<string, number>();
  const lastDate = new Map<string, string>();
  for (const entry of history) {
    for (const memberId of entry.memberIds) {
      counts.set(memberId, (counts.get(memberId) ?? 0) + 1);
      const previous = lastDate.get(memberId);
      if (!previous || entry.date > previous) lastDate.set(memberId, entry.date);
    }
  }
  return { counts, lastDate };
}

function dayNumber(date: string): number | null {
  const parsed = Date.parse(`${date}T00:00:00.000Z`);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 86_400_000);
}

function periodIndex(eventDate: string, anchorDate: string, period: unknown, interval: unknown) {
  const amount =
    typeof interval === "number" && Number.isInteger(interval) && interval > 0 ? interval : 1;
  if (period === "month") {
    const [eventYear, eventMonth] = eventDate.split("-").map(Number);
    const [anchorYear, anchorMonth] = anchorDate.split("-").map(Number);
    if (!eventYear || !eventMonth || !anchorYear || !anchorMonth) return null;
    return Math.floor(((eventYear - anchorYear) * 12 + eventMonth - anchorMonth) / amount);
  }
  const eventDay = dayNumber(eventDate);
  const anchorDay = dayNumber(anchorDate);
  if (eventDay === null || anchorDay === null) return null;
  const daysPerPeriod = (period === "week" ? 7 : 1) * amount;
  return Math.floor((eventDay - anchorDay) / daysPerPeriod);
}

function applyAvoidTogether(memberIds: string[], config: ResponsibilityStrategyConfig): string[] {
  const pairs = avoidPairs(config);
  const selected: string[] = [];
  for (const memberId of memberIds) {
    const blocked = selected.some((selectedId) =>
      pairs.some(
        ([left, right]) =>
          (left === memberId && right === selectedId) ||
          (right === memberId && left === selectedId),
      ),
    );
    if (!blocked) selected.push(memberId);
  }
  return selected;
}

function exclusionReason(
  pool: ResolvedPool,
  unavailableMemberIds: string[],
  excludedMemberIds: string[],
): "all_excluded" | "all_unavailable" {
  const unavailable = new Set(unavailableMemberIds);
  const excluded = new Set(excludedMemberIds);
  const exclusionIsSoleBlocker =
    pool.members.some(
      (member) => !unavailable.has(member.memberId) && excluded.has(member.memberId),
    ) &&
    pool.members.every(
      (member) => !unavailable.has(member.memberId) || excluded.has(member.memberId),
    );
  return exclusionIsSoleBlocker ? "all_excluded" : "all_unavailable";
}

function resolveStrategy(input: {
  strategy: DelegationStrategyId;
  config: ResponsibilityStrategyConfig;
  pool: ResolvedPool;
  event: Pick<PlanningEvent, "date">;
  history: Array<{ date: string; memberIds: string[] }>;
  unavailableMemberIds: string[];
  excludedMemberIds: string[];
}): { memberIds: string[]; reason: string } {
  const { strategy, config, pool, event, history, excludedMemberIds } = input;
  const unavailable = new Set(input.unavailableMemberIds);
  const excluded = new Set(excludedMemberIds);
  if (strategy === "manual") return { memberIds: [], reason: "manual" };
  if (pool.members.length === 0) return { memberIds: [], reason: "empty_pool" };

  const available = pool.members
    .map((member) => member.memberId)
    .filter((memberId) => !unavailable.has(memberId) && !excluded.has(memberId));
  if (available.length === 0) {
    return {
      memberIds: [],
      reason: exclusionReason(pool, input.unavailableMemberIds, excludedMemberIds),
    };
  }

  if (strategy === "all") {
    return { memberIds: applyAvoidTogether(available, config), reason: "all" };
  }

  if (strategy === "fixed") {
    const memberId = config.memberId;
    if (typeof memberId !== "string" || !memberId) {
      return { memberIds: [], reason: "fixed_member_missing" };
    }
    if (!pool.members.some((member) => member.memberId === memberId)) {
      return { memberIds: [], reason: "fixed_member_ineligible" };
    }
    if (unavailable.has(memberId)) {
      return { memberIds: [], reason: "fixed_member_unavailable" };
    }
    if (excluded.has(memberId)) {
      return { memberIds: [], reason: "fixed_member_excluded" };
    }
    return { memberIds: [memberId], reason: "fixed" };
  }

  if (strategy === "periodRotate") {
    const anchorDate = typeof config.anchorDate === "string" ? config.anchorDate : "";
    const index = periodIndex(event.date, anchorDate, config.period, config.interval);
    if (index === null) return { memberIds: [], reason: "invalid_period" };
    const eligible = new Set(pool.members.map((member) => member.memberId));
    const configured = Array.isArray(config.sequence)
      ? config.sequence.filter(
          (memberId): memberId is string => typeof memberId === "string" && eligible.has(memberId),
        )
      : [];
    const sequence =
      configured.length > 0
        ? [...new Set(configured)]
        : [...eligible].sort((a, b) => a.localeCompare(b));
    if (sequence.length === 0) return { memberIds: [], reason: "empty_pool" };
    const start = ((index % sequence.length) + sequence.length) % sequence.length;
    const anchored = sequence[start]!;
    if (!unavailable.has(anchored) && !excluded.has(anchored)) {
      return { memberIds: [anchored], reason: "period_rotate" };
    }
    if (config.skipUnavailable !== true) {
      return {
        memberIds: [],
        reason: unavailable.has(anchored) ? "period_member_unavailable" : "period_member_excluded",
      };
    }
    for (let offset = 1; offset < sequence.length; offset += 1) {
      const candidate = sequence[(start + offset) % sequence.length]!;
      if (!unavailable.has(candidate) && !excluded.has(candidate)) {
        return { memberIds: [candidate], reason: "period_rotate_skipped" };
      }
    }
    return {
      memberIds: [],
      reason: exclusionReason(
        { ...pool, members: sequence.map((memberId) => ({ memberId, teamIds: [] })) },
        input.unavailableMemberIds,
        excludedMemberIds,
      ),
    };
  }

  const rawCount = config.count;
  const requested = typeof rawCount === "number" && Number.isFinite(rawCount) ? rawCount : 1;
  const count = Math.max(1, Math.min(Math.trunc(requested), available.length));
  const { counts, lastDate } = countAssignments(history);
  const ranked = [...available].sort((a, b) => {
    const countDiff = (counts.get(a) ?? 0) - (counts.get(b) ?? 0);
    if (countDiff !== 0) return countDiff;
    const aDate = lastDate.get(a) ?? "";
    const bDate = lastDate.get(b) ?? "";
    if (aDate !== bDate) return aDate.localeCompare(bDate);
    return a.localeCompare(b);
  });
  const selected = applyAvoidTogether(ranked, config).slice(0, count);
  return {
    memberIds: selected,
    reason: selected.length < count ? "rotate_limited_by_pair_rules" : "rotate",
  };
}

export function suggestAssignment(input: {
  definition: PlanningDefinition;
  pool: ResolvedPool;
  rulePool?: ResolvedPool;
  rule?: ResponsibilityRule;
  event: Pick<PlanningEvent, "date" | "type">;
  history: Array<{ date: string; memberIds: string[] }>;
  unavailableMemberIds: string[];
  excludedMemberIds?: string[];
}): {
  strategy: DelegationStrategyId;
  ruleId?: string;
  memberIds: string[];
  reason: string;
} {
  const strategy = parseStrategy(input.rule?.strategy ?? input.definition.strategy);
  const config = parseStrategyConfig(input.rule?.strategyConfig ?? input.definition.strategyConfig);
  const allowed = new Set(input.pool.members.map((member) => member.memberId));
  const pool = input.rulePool
    ? {
        ...input.rulePool,
        members: input.rulePool.members.filter((member) => allowed.has(member.memberId)),
      }
    : input.pool;
  const result = resolveStrategy({
    strategy,
    config,
    pool,
    event: input.event,
    history: input.history,
    unavailableMemberIds: input.unavailableMemberIds,
    excludedMemberIds: input.excludedMemberIds ?? [],
  });
  return {
    ...result,
    memberIds: applyAvoidTogether(result.memberIds, config),
    strategy,
    ...(input.rule ? { ruleId: input.rule.id } : {}),
  };
}

export function responsibleMemberIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((assignment) => {
    if (!assignment || typeof assignment !== "object") return [];
    const assignees = (assignment as { assignees?: unknown }).assignees;
    if (!Array.isArray(assignees)) return [];
    return assignees.flatMap((assignee) => {
      if (!assignee || typeof assignee !== "object") return [];
      const record = assignee as { type?: unknown; memberId?: unknown };
      return record.type === "member" && typeof record.memberId === "string"
        ? [record.memberId]
        : [];
    });
  });
}

export function exclusiveMemberIdsForEvent(
  event: Pick<PlanningEvent, "responsibilities">,
  definition: PlanningDefinition,
): string[] {
  const partners = new Set(definition.incompatibleDefinitionIds ?? []);
  if (partners.size === 0) return [];
  const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
  const excluded = new Set<string>();
  for (const assignment of assignments) {
    if (!assignment || typeof assignment !== "object") continue;
    const record = assignment as { definitionId?: unknown; assignees?: unknown };
    if (record.definitionId === definition.id) continue;
    if (typeof record.definitionId !== "string" || !partners.has(record.definitionId)) continue;
    for (const memberId of responsibleMemberIds([record])) excluded.add(memberId);
  }
  return [...excluded];
}

export function findAssignmentConflicts(input: {
  events: PlanningEvent[];
  targetEvent: PlanningEvent;
  memberIds: string[];
  targetDefinitionId: string;
  memberNameById: Map<string, string>;
  exclusiveDefinitionIds?: string[];
}): AssignmentConflict[] {
  const { targetEvent, memberIds } = input;
  if (memberIds.length === 0) return [];
  const targetStart = new Date(`${targetEvent.date}T${targetEvent.time}`).getTime();
  const targetEnd = targetStart + targetEvent.durationMinutes * 60_000;
  const selected = new Set(memberIds);
  const exclusive = new Set(input.exclusiveDefinitionIds ?? []);
  const conflicts: AssignmentConflict[] = [];

  for (const event of input.events) {
    if (event.id !== targetEvent.id && event.date !== targetEvent.date) continue;
    const sameEvent = event.id === targetEvent.id;
    const start = new Date(`${event.date}T${event.time}`).getTime();
    const end = start + event.durationMinutes * 60_000;
    if (!sameEvent && (start >= targetEnd || end <= targetStart)) continue;
    const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
    for (const assignment of assignments) {
      if (!assignment || typeof assignment !== "object") continue;
      const record = assignment as {
        definitionId?: unknown;
        assignees?: unknown;
      };
      if (sameEvent && record.definitionId === input.targetDefinitionId) {
        continue;
      }
      if (typeof record.definitionId !== "string" || !Array.isArray(record.assignees)) continue;
      if (sameEvent && !exclusive.has(record.definitionId)) continue;
      for (const assignee of record.assignees) {
        if (!assignee || typeof assignee !== "object") continue;
        const candidate = assignee as { type?: unknown; memberId?: unknown };
        if (
          candidate.type === "member" &&
          typeof candidate.memberId === "string" &&
          selected.has(candidate.memberId)
        ) {
          conflicts.push({
            memberId: candidate.memberId,
            memberName: input.memberNameById.get(candidate.memberId) ?? null,
            eventId: event.id,
            eventTitle: event.title,
            definitionId: record.definitionId,
            reason: sameEvent ? "exclusive" : "overlap",
          });
        }
      }
    }
  }
  return conflicts;
}

async function loadDirectory(ctx: McpContext): Promise<{
  members: PlanningMember[];
  teams: PlanningTeam[];
  memberNameById: Map<string, string>;
}> {
  const [memberRows, teamRows] = await Promise.all([
    ctx.db.member.findMany({
      select: { id: true, userId: true, user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    ctx.db.team.findMany({
      select: {
        id: true,
        name: true,
        teammembers: { select: { userId: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);
  const memberIdByUserId = new Map(memberRows.map((member) => [member.userId, member.id]));
  const members = memberRows.map((member) => ({
    memberId: member.id,
    name: member.user.name,
  }));
  const teams = teamRows.map((team) => ({
    id: team.id,
    name: team.name,
    memberIds: team.teammembers
      .map((entry) => memberIdByUserId.get(entry.userId))
      .filter((memberId): memberId is string => Boolean(memberId)),
  }));
  return {
    members,
    teams,
    memberNameById: new Map(members.map((member) => [member.memberId, member.name])),
  };
}

function resolveDefinitionPool(
  definition: PlanningDefinition,
  directory: Pick<Awaited<ReturnType<typeof loadDirectory>>, "members" | "teams">,
): ResolvedPool {
  return resolvePool({
    teamIds: definition.teamIds,
    memberIds: definition.memberIds,
    members: directory.members,
    teams: directory.teams,
  });
}

async function loadPlanningContext(ctx: McpContext, event: PlanningEvent) {
  const [directory, blockouts, eventRows] = await Promise.all([
    loadDirectory(ctx),
    ctx.db.availabilityBlockout.findMany({
      where: { deleted: false },
      select: {
        memberId: true,
        startDate: true,
        endDate: true,
        recurrence: true,
        recurrenceConfig: true,
      },
    }),
    ctx.db.agendaEvent.findMany({
      where: { deleted: false, date: { lte: event.date } },
      select: {
        id: true,
        title: true,
        date: true,
        type: true,
        time: true,
        durationMinutes: true,
        responsibilities: true,
      },
      orderBy: [{ date: "asc" }],
    }),
  ]);
  const unavailableMemberIds = [
    ...new Set(
      blockouts
        .filter((blockout) => blockoutOccursOn(blockout, event.date))
        .map((blockout) => blockout.memberId),
    ),
  ];
  const events = eventRows as PlanningEvent[];
  return { directory, unavailableMemberIds, events };
}

function historyFor(
  events: PlanningEvent[],
  definitionId: string,
  beforeDate: string,
  excludeEventId: string,
) {
  const history: Array<{ date: string; memberIds: string[] }> = [];
  for (const event of events) {
    if (event.id === excludeEventId || event.date >= beforeDate) continue;
    const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
    for (const assignment of assignments) {
      if (!assignment || typeof assignment !== "object") continue;
      const record = assignment as { definitionId?: unknown; assignees?: unknown };
      if (record.definitionId !== definitionId) continue;
      const memberIds = responsibleMemberIds([record]);
      if (memberIds.length > 0) history.push({ date: event.date, memberIds });
    }
  }
  return history;
}

export async function suggestForEvent(
  ctx: McpContext,
  event: PlanningEvent,
  definition: PlanningDefinition,
): Promise<AssignmentSuggestion> {
  const { directory, unavailableMemberIds, events } = await loadPlanningContext(ctx, event);
  const pool = resolveDefinitionPool(definition, directory);
  const ruleSet = parseRuleSet(definition.assignmentRules);
  const rule = findMatchingAssignmentRule(ruleSet, event);
  const rulePool = rule?.pool
    ? resolvePool({
        teamIds: rule.pool.teamIds,
        memberIds: rule.pool.memberIds,
        members: directory.members,
        teams: directory.teams,
      })
    : undefined;
  const allowedMemberIds = new Set(pool.members.map((member) => member.memberId));
  const effectivePool = rulePool
    ? {
        ...rulePool,
        members: rulePool.members.filter((member) => allowedMemberIds.has(member.memberId)),
      }
    : pool;
  const history = historyFor(events, definition.id, event.date, event.id);
  const result = suggestAssignment({
    definition,
    pool,
    rulePool,
    rule,
    event,
    history,
    unavailableMemberIds,
    excludedMemberIds: exclusiveMemberIdsForEvent(event, definition),
  });
  return {
    definitionId: definition.id,
    label: definition.label,
    ...result,
    members: result.memberIds.map((memberId) => ({
      memberId,
      name: directory.memberNameById.get(memberId) ?? memberId,
    })),
    poolMemberIds: effectivePool.members.map((member) => member.memberId),
    unavailableMemberIds,
    historySize: history.length,
    conflicts: findAssignmentConflicts({
      events,
      targetEvent: event,
      memberIds: result.memberIds,
      targetDefinitionId: definition.id,
      memberNameById: directory.memberNameById,
      exclusiveDefinitionIds: definition.incompatibleDefinitionIds,
    }),
  };
}

async function conflictsForMembers(
  ctx: McpContext,
  event: PlanningEvent,
  definition: PlanningDefinition,
  directory: Awaited<ReturnType<typeof loadDirectory>>,
  memberIds: string[],
): Promise<AssignmentConflict[]> {
  if (memberIds.length === 0) return [];
  const eventRows = await ctx.db.agendaEvent.findMany({
    where: { deleted: false, date: { lte: event.date } },
    select: {
      id: true,
      title: true,
      date: true,
      type: true,
      time: true,
      durationMinutes: true,
      responsibilities: true,
    },
    orderBy: [{ date: "asc" }],
  });
  return findAssignmentConflicts({
    events: eventRows as PlanningEvent[],
    targetEvent: event,
    memberIds,
    targetDefinitionId: definition.id,
    memberNameById: directory.memberNameById,
    exclusiveDefinitionIds: definition.incompatibleDefinitionIds,
  });
}

function normalizeStoredAssignments(input: unknown): StoredAssignment[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((assignment) => {
    if (!assignment || typeof assignment !== "object") return [];
    const record = assignment as Record<string, unknown>;
    const definitionId = typeof record.definitionId === "string" ? record.definitionId.trim() : "";
    if (!definitionId) return [];
    const assignees: AssignmentAssignee[] = [];
    for (const raw of Array.isArray(record.assignees) ? record.assignees : []) {
      if (!raw || typeof raw !== "object") continue;
      const assignee = raw as Record<string, unknown>;
      if (
        assignee.type === "member" &&
        typeof assignee.memberId === "string" &&
        assignee.memberId.trim()
      ) {
        assignees.push({
          type: "member",
          memberId: assignee.memberId.trim(),
          ...(typeof assignee.notified === "boolean" ? { notified: assignee.notified } : {}),
        });
        continue;
      }
      if (typeof assignee.name === "string" && assignee.name.trim()) {
        assignees.push({
          type: "external",
          name: assignee.name.trim(),
          ...(typeof assignee.notified === "boolean" ? { notified: assignee.notified } : {}),
        });
      }
    }
    const status =
      record.status === "accepted" || record.status === "declined" ? record.status : "pending";
    return [
      {
        id: typeof record.id === "string" && record.id.trim() ? record.id : randomUUID(),
        definitionId,
        ...(typeof record.ruleId === "string" && record.ruleId.trim()
          ? { ruleId: record.ruleId }
          : {}),
        assignees,
        source: typeof record.source === "string" && record.source ? record.source : "manual",
        status,
      },
    ];
  });
}

function replaceInRawAssignments(
  current: unknown,
  definitionId: string,
  next: StoredAssignment,
): unknown[] {
  const raw = Array.isArray(current) ? [...current] : [];
  let replaced = false;
  const result = raw.map((assignment) => {
    if (!assignment || typeof assignment !== "object") return assignment;
    if ((assignment as { definitionId?: unknown }).definitionId !== definitionId) {
      return assignment;
    }
    replaced = true;
    return { ...next, id: (assignment as { id?: unknown }).id ?? next.id };
  });
  if (!replaced) result.push(next);
  return result;
}

async function loadEvent(ctx: McpContext, eventId: string): Promise<PlanningEvent> {
  const event = await ctx.db.agendaEvent.findFirst({
    where: { id: eventId, deleted: false },
    select: {
      id: true,
      title: true,
      date: true,
      type: true,
      time: true,
      durationMinutes: true,
      responsibilities: true,
    },
  });
  if (!event) throw new Error("Agenda event not found");
  return event as PlanningEvent;
}

async function loadDefinition(ctx: McpContext, definitionId: string): Promise<PlanningDefinition> {
  const definition = await ctx.db.responsibilityDefinition.findFirst({
    where: { id: definitionId, archivedAt: null },
    select: {
      id: true,
      label: true,
      strategy: true,
      strategyConfig: true,
      assignmentRules: true,
      teamIds: true,
      memberIds: true,
      incompatibleDefinitionIds: true,
    },
  });
  if (!definition) throw new Error("Responsibility not found or archived");
  return definition as PlanningDefinition;
}

export function normalizeExternalNames(names: string[] | undefined): string[] {
  if (!names?.length) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export async function applyAssignment(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId: string;
    memberIds?: string[];
    externalNames?: string[];
    useSuggestion?: boolean;
    status?: "pending" | "accepted" | "declined";
    replaceManual?: boolean;
  },
) {
  requireWriteEntitlement(ctx);
  const [event, definition] = await Promise.all([
    loadEvent(ctx, input.eventId),
    loadDefinition(ctx, input.definitionId),
  ]);
  const existing = normalizeStoredAssignments(event.responsibilities).find(
    (assignment) => assignment.definitionId === definition.id,
  );
  const hasExplicitAssignees = input.memberIds !== undefined || input.externalNames !== undefined;
  const useSuggestion = input.useSuggestion ?? !hasExplicitAssignees;
  if (!useSuggestion && !hasExplicitAssignees) {
    throw new Error(
      "Pass memberIds or externalNames, or omit useSuggestion to apply the computed suggestion.",
    );
  }
  if (
    useSuggestion &&
    existing &&
    existing.source === "manual" &&
    existing.assignees.length > 0 &&
    !input.replaceManual
  ) {
    throw new Error(
      "This responsibility already has manual assignees. Pass replaceManual=true to overwrite them.",
    );
  }
  const suggestion = useSuggestion ? await suggestForEvent(ctx, event, definition) : undefined;
  const memberIds = useSuggestion ? (suggestion?.memberIds ?? []) : (input.memberIds ?? []);
  const externalNames = useSuggestion ? [] : normalizeExternalNames(input.externalNames);
  if (useSuggestion && memberIds.length === 0) {
    return {
      applied: false,
      reason: suggestion?.reason ?? "no_suggestion",
      suggestion,
      event,
      assignment: existing ?? null,
    };
  }

  const directory = await loadDirectory(ctx);
  const known = new Set(directory.members.map((member) => member.memberId));
  const unknownMemberIds = memberIds.filter((memberId) => !known.has(memberId));
  if (unknownMemberIds.length > 0) {
    throw new Error(`Unknown org members: ${unknownMemberIds.join(", ")}`);
  }

  const conflicts = suggestion
    ? suggestion.conflicts
    : await conflictsForMembers(ctx, event, definition, directory, memberIds);
  const source = useSuggestion && suggestion ? `auto:${suggestion.strategy}` : "manual";
  const nextAssignees = mergeAssigneeResponseState(
    [
      ...memberIds.map((memberId) => ({ type: "member" as const, memberId, notified: false })),
      ...externalNames.map((name) => ({ type: "external" as const, name, notified: false })),
    ],
    existing?.assignees,
  );
  const assignees = await initializeAssignees(nextAssignees, ctx.orgId, ctx.user.id);
  const previousMemberIds = new Set(
    (existing?.assignees ?? []).flatMap((assignee) =>
      assignee.type === "member" ? [assignee.memberId] : [],
    ),
  );
  const assignment: StoredAssignment = {
    id: existing?.id ?? randomUUID(),
    definitionId: definition.id,
    ...(useSuggestion && suggestion?.ruleId ? { ruleId: suggestion.ruleId } : {}),
    assignees,
    source,
    status: aggregateAssignmentStatus(assignees, existing?.status ?? "pending"),
  };
  const responsibilities = replaceInRawAssignments(
    event.responsibilities,
    definition.id,
    assignment,
  );
  const updated = await ctx.db.agendaEvent.update({
    where: { id: event.id },
    data: { responsibilities },
  });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  await notifyPendingAssignees({
    organizationId: ctx.orgId,
    eventId: event.id,
    responsibilityId: assignment.id,
    assignees,
    responsibility: definition.label,
    eventTitle: event.title,
    href: "/account/assignment-requests",
    locale: ctx.locale,
    onlyMemberIds: memberIds.filter((memberId) => !previousMemberIds.has(memberId)),
  });
  return {
    applied: true,
    event: { ...event, responsibilities, updatedAt: updated.updatedAt },
    assignment,
    suggestion,
    unavailableMemberIds: suggestion?.unavailableMemberIds ?? [],
    conflicts,
  };
}

export async function autoAssignEvent(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionIds?: string[];
    dryRun?: boolean;
    overwriteManual?: boolean;
  },
) {
  const event = await loadEvent(ctx, input.eventId);
  const definitions = (await ctx.db.responsibilityDefinition.findMany({
    where: {
      archivedAt: null,
      ...(input.definitionIds?.length ? { id: { in: input.definitionIds } } : {}),
    },
    select: {
      id: true,
      label: true,
      strategy: true,
      strategyConfig: true,
      assignmentRules: true,
      teamIds: true,
      memberIds: true,
      incompatibleDefinitionIds: true,
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  })) as PlanningDefinition[];
  if (input.definitionIds?.length) {
    const requested = [...new Set(input.definitionIds)];
    const found = new Set(definitions.map((definition) => definition.id));
    const missing = requested.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new Error(`Unknown or archived responsibilities: ${missing.join(", ")}`);
    }
  }
  const current = normalizeStoredAssignments(event.responsibilities);
  const existingByDefinition = new Map(
    current.map((assignment) => [assignment.definitionId, assignment]),
  );
  const dryRun = input.dryRun ?? true;
  if (!dryRun) requireWriteEntitlement(ctx);
  const results: Array<
    | {
        definitionId: string;
        label: string;
        status: "suggested";
        suggestion: AssignmentSuggestion;
      }
    | { definitionId: string; label: string; status: string; reason: string }
  > = [];
  let nextAssignments: unknown[] = Array.isArray(event.responsibilities)
    ? [...event.responsibilities]
    : [];
  const pendingNotifications: Array<{
    assignees: unknown[];
    responsibility: string;
    responsibilityId: string;
    memberIds: string[];
  }> = [];

  for (const definition of definitions) {
    const existing = existingByDefinition.get(definition.id);
    const ruleSet = parseRuleSet(definition.assignmentRules);
    const rule = findMatchingAssignmentRule(ruleSet, event);
    const strategy = rule?.strategy ?? parseStrategy(definition.strategy);
    if (strategy === "manual") {
      results.push({
        definitionId: definition.id,
        label: definition.label,
        status: "skipped_manual",
        reason: "manual_strategy",
      });
      continue;
    }
    if (
      existing &&
      existing.source === "manual" &&
      existing.assignees.length > 0 &&
      !input.overwriteManual
    ) {
      results.push({
        definitionId: definition.id,
        label: definition.label,
        status: "skipped_manual_assignees",
        reason: "replace_manual_required",
      });
      continue;
    }
    const suggestion = await suggestForEvent(
      ctx,
      { ...event, responsibilities: nextAssignments },
      definition,
    );
    if (suggestion.memberIds.length === 0) {
      results.push({
        definitionId: definition.id,
        label: definition.label,
        status: "no_suggestion",
        reason: suggestion.reason,
      });
      continue;
    }
    results.push({
      definitionId: definition.id,
      label: definition.label,
      status: "suggested",
      suggestion,
    });
    const assignees = await initializeAssignees(
      mergeAssigneeResponseState(
        suggestion.memberIds.map((memberId) => ({
          type: "member" as const,
          memberId,
          notified: false,
        })),
        existing?.assignees,
      ),
      ctx.orgId,
      ctx.user.id,
    );
    const previousMemberIds = new Set(
      (existing?.assignees ?? []).flatMap((assignee) =>
        assignee.type === "member" ? [assignee.memberId] : [],
      ),
    );
    const assignment: StoredAssignment = {
      id: existing?.id ?? randomUUID(),
      definitionId: definition.id,
      ...(suggestion.ruleId ? { ruleId: suggestion.ruleId } : {}),
      assignees,
      source: `auto:${suggestion.strategy}`,
      status: aggregateAssignmentStatus(assignees, existing?.status ?? "pending"),
    };
    nextAssignments = replaceInRawAssignments(nextAssignments, definition.id, assignment);
    if (!dryRun) {
      pendingNotifications.push({
        assignees,
        responsibility: definition.label,
        responsibilityId: assignment.id,
        memberIds: suggestion.memberIds.filter((memberId) => !previousMemberIds.has(memberId)),
      });
    }
  }

  if (dryRun) {
    return { dryRun: true, event, results };
  }
  const updated = await ctx.db.agendaEvent.update({
    where: { id: event.id },
    data: { responsibilities: nextAssignments },
  });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  await Promise.all(
    pendingNotifications.map((notification) =>
      notifyPendingAssignees({
        organizationId: ctx.orgId,
        eventId: event.id,
        responsibilityId: notification.responsibilityId,
        assignees: notification.assignees,
        responsibility: notification.responsibility,
        eventTitle: event.title,
        href: "/account/assignment-requests",
        locale: ctx.locale,
        onlyMemberIds: notification.memberIds,
      }),
    ),
  );
  return {
    dryRun: false,
    event: { ...event, responsibilities: nextAssignments, updatedAt: updated.updatedAt },
    results,
  };
}

export async function removeAssignment(
  ctx: McpContext,
  input: { eventId: string; definitionId: string },
) {
  requireWriteEntitlement(ctx);
  const event = await loadEvent(ctx, input.eventId);
  const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
  const next = assignments.filter((assignment) => {
    if (!assignment || typeof assignment !== "object") return true;
    return (assignment as { definitionId?: unknown }).definitionId !== input.definitionId;
  });
  if (next.length === assignments.length) {
    return { removed: false, eventId: event.id, definitionId: input.definitionId };
  }
  const updated = await ctx.db.agendaEvent.update({
    where: { id: event.id },
    data: { responsibilities: next },
  });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  return {
    removed: true,
    eventId: event.id,
    definitionId: input.definitionId,
    event: { ...event, responsibilities: next, updatedAt: updated.updatedAt },
  };
}
