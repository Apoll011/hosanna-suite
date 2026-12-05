// SPDX-License-Identifier: AGPL-3.0-only

import type {
  ResponsibilityAssignmentRule,
  DelegationStrategyId,
  ResponsibilityAssignment,
  ResponsibilityConflict,
  ResponsibilityDefinition,
  ResponsibilityRuleSet,
} from "../types";

export interface ResolvedPoolMember {
  memberId: string;
  teamIds: string[];
}

export interface ResolvedPool {
  members: ResolvedPoolMember[];
  missingTeamIds: string[];
  missingMemberIds: string[];
}

export interface ResponsibilityStrategyEvent {
  id: string;
  date: string;
  type?: string;
  time: string;
  durationMinutes: number;
  title: string;
}

export interface ResponsibilityHistoryEntry {
  eventId: string;
  date: string;
  memberIds: string[];
}

export interface StrategyContext {
  definition: Pick<ResponsibilityDefinition, "id" | "label" | "strategy" | "strategyConfig">;
  pool: ResolvedPool;
  event: ResponsibilityStrategyEvent;
  history: ResponsibilityHistoryEntry[];
  unavailableMemberIds: string[];
  excludedMemberIds?: string[];
}

export interface StrategyResult {
  memberIds: string[];
  reason: string;
}

export interface ResolvedAssignmentSuggestion extends StrategyResult {
  strategy: DelegationStrategyId;
  ruleId?: string;
}

export interface DelegationStrategy {
  id: DelegationStrategyId;
  labelKey: string;
  resolve(context: StrategyContext): StrategyResult;
}

export interface AvailabilityProvider {
  unavailableMemberIds(input: {
    organizationId: string;
    memberIds: string[];
    startsAt: Date;
    endsAt: Date;
  }): Promise<string[]>;
}

export interface ResponsibilityDirectoryMember {
  memberId: string;
  teamIds?: string[];
}

export interface ResponsibilityDirectoryTeam {
  id: string;
  memberIds: string[];
}

export function resolvePool(input: {
  teamIds: string[];
  memberIds: string[];
  members: ResponsibilityDirectoryMember[];
  teams: ResponsibilityDirectoryTeam[];
  knownMemberIds?: string[];
}): ResolvedPool {
  const known = input.knownMemberIds ? new Set(input.knownMemberIds) : null;
  const teamById = new Map(input.teams.map((team) => [team.id, team]));
  const memberTeams = new Map<string, Set<string>>();

  const addMember = (memberId: string, teamIds: string[]) => {
    if (known && !known.has(memberId)) return;
    const set = memberTeams.get(memberId) ?? new Set<string>();
    for (const teamId of teamIds) set.add(teamId);
    memberTeams.set(memberId, set);
  };

  const missingTeamIds = input.teamIds.filter((id) => !teamById.has(id));
  const missingMemberIds = input.memberIds.filter((id) => known !== null && !known.has(id));

  for (const memberId of input.memberIds) addMember(memberId, []);

  for (const teamId of input.teamIds) {
    const team = teamById.get(teamId);
    if (!team) continue;
    for (const memberId of team.memberIds) addMember(memberId, [teamId]);
  }

  for (const member of input.members) {
    const shared = (member.teamIds ?? []).filter((teamId) => input.teamIds.includes(teamId));
    if (shared.length === 0) continue;
    addMember(member.memberId, shared);
  }

  const members = [...memberTeams.entries()]
    .map(([memberId, teamIds]) => ({
      memberId,
      teamIds: [...teamIds].sort(),
    }))
    .sort((a, b) => a.memberId.localeCompare(b.memberId));

  return { members, missingTeamIds, missingMemberIds };
}

function countAssignments(history: ResponsibilityHistoryEntry[]) {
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

const manualStrategy: DelegationStrategy = {
  id: "manual",
  labelKey: "responsibility.strategy.manual",
  resolve: () => ({ memberIds: [], reason: "manual" }),
};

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

const allStrategy: DelegationStrategy = {
  id: "all",
  labelKey: "responsibility.strategy.all",
  resolve: ({ pool, unavailableMemberIds, excludedMemberIds }) => {
    if (pool.members.length === 0) return { memberIds: [], reason: "empty_pool" };
    const unavailable = new Set(unavailableMemberIds);
    const excluded = new Set(excludedMemberIds ?? []);
    const memberIds = pool.members
      .map((member) => member.memberId)
      .filter((memberId) => !unavailable.has(memberId) && !excluded.has(memberId));
    if (memberIds.length === 0) {
      return {
        memberIds: [],
        reason: exclusionReason(pool, unavailableMemberIds, excludedMemberIds ?? []),
      };
    }
    return { memberIds, reason: "all" };
  },
};

const rotateStrategy: DelegationStrategy = {
  id: "rotate",
  labelKey: "responsibility.strategy.rotate",
  resolve: ({ definition, pool, history, unavailableMemberIds, excludedMemberIds }) => {
    if (pool.members.length === 0) return { memberIds: [], reason: "empty_pool" };

    const unavailable = new Set(unavailableMemberIds);
    const excluded = new Set(excludedMemberIds ?? []);
    const available = pool.members
      .map((member) => member.memberId)
      .filter((memberId) => !unavailable.has(memberId) && !excluded.has(memberId));
    if (available.length === 0) {
      return {
        memberIds: [],
        reason: exclusionReason(pool, unavailableMemberIds, excludedMemberIds ?? []),
      };
    }

    const rawCount = definition.strategyConfig?.count;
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

    const avoidTogether = Array.isArray(definition.strategyConfig.avoidTogether)
      ? definition.strategyConfig.avoidTogether.filter(
          (pair): pair is [string, string] =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            typeof pair[0] === "string" &&
            typeof pair[1] === "string",
        )
      : [];
    const selected: string[] = [];
    for (const memberId of ranked) {
      if (
        selected.some((selectedId) =>
          avoidTogether.some(
            ([left, right]) =>
              (left === memberId && right === selectedId) ||
              (right === memberId && left === selectedId),
          ),
        )
      ) {
        continue;
      }
      selected.push(memberId);
      if (selected.length === count) break;
    }

    return {
      memberIds: selected,
      reason: selected.length < count ? "rotate_limited_by_pair_rules" : "rotate",
    };
  },
};

const fixedStrategy: DelegationStrategy = {
  id: "fixed",
  labelKey: "responsibility.strategy.fixed",
  resolve: ({ definition, pool, unavailableMemberIds, excludedMemberIds }) => {
    const memberId = definition.strategyConfig.memberId;
    if (typeof memberId !== "string" || !memberId) {
      return { memberIds: [], reason: "fixed_member_missing" };
    }
    if (!pool.members.some((member) => member.memberId === memberId)) {
      return { memberIds: [], reason: "fixed_member_ineligible" };
    }
    if (unavailableMemberIds.includes(memberId)) {
      return { memberIds: [], reason: "fixed_member_unavailable" };
    }
    if (excludedMemberIds?.includes(memberId)) {
      return { memberIds: [], reason: "fixed_member_excluded" };
    }
    return { memberIds: [memberId], reason: "fixed" };
  },
};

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

const periodRotateStrategy: DelegationStrategy = {
  id: "periodRotate",
  labelKey: "responsibility.strategy.periodRotate",
  resolve: ({ definition, pool, event, unavailableMemberIds, excludedMemberIds }) => {
    if (pool.members.length === 0) return { memberIds: [], reason: "empty_pool" };
    const config = definition.strategyConfig;
    const anchorDate = typeof config.anchorDate === "string" ? config.anchorDate : "";
    const index = periodIndex(event.date, anchorDate, config.period, config.interval);
    if (index === null) return { memberIds: [], reason: "invalid_period" };
    const unavailable = new Set(unavailableMemberIds);
    const excluded = new Set(excludedMemberIds ?? []);
    const eligible = new Set(pool.members.map((member) => member.memberId));
    const configuredSequence = Array.isArray(config.sequence)
      ? config.sequence.filter(
          (memberId): memberId is string => typeof memberId === "string" && eligible.has(memberId),
        )
      : [];
    const sequence =
      configuredSequence.length > 0
        ? [...new Set(configuredSequence)]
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
        unavailableMemberIds,
        excludedMemberIds ?? [],
      ),
    };
  },
};

export const DELEGATION_STRATEGIES: Record<DelegationStrategyId, DelegationStrategy> = {
  manual: manualStrategy,
  all: allStrategy,
  rotate: rotateStrategy,
  fixed: fixedStrategy,
  periodRotate: periodRotateStrategy,
};

export const DEFAULT_DELEGATION_STRATEGY: DelegationStrategyId = "manual";

export function getDelegationStrategy(strategy: string): DelegationStrategy {
  return DELEGATION_STRATEGIES[strategy as DelegationStrategyId] ?? DELEGATION_STRATEGIES.manual;
}

export const noopAvailabilityProvider: AvailabilityProvider = {
  async unavailableMemberIds() {
    return [];
  },
};

export function buildResponsibilityHistory(
  events: Array<{ id: string; date: string; responsibilities: ResponsibilityAssignment[] }>,
  definitionId: string,
  options: { beforeDate?: string; excludeEventId?: string } = {},
): ResponsibilityHistoryEntry[] {
  const entries: ResponsibilityHistoryEntry[] = [];

  for (const event of events) {
    if (options.excludeEventId && event.id === options.excludeEventId) continue;
    if (options.beforeDate && event.date >= options.beforeDate) continue;

    for (const assignment of event.responsibilities) {
      if (assignment.definitionId !== definitionId) continue;
      const memberIds = assignment.assignees
        .filter((assignee) => assignee.type === "member")
        .map((assignee) => assignee.memberId);
      if (memberIds.length === 0) continue;
      entries.push({ eventId: event.id, date: event.date, memberIds });
    }
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export function suggestAssignment(input: {
  definition: ResponsibilityDefinition;
  pool: ResolvedPool;
  event: ResponsibilityStrategyEvent;
  history: ResponsibilityHistoryEntry[];
  unavailableMemberIds?: string[];
  excludedMemberIds?: string[];
  resolveRulePool?: (rule: ResponsibilityAssignmentRule) => ResolvedPool;
}): ResolvedAssignmentSuggestion {
  const rule = findMatchingAssignmentRule(input.definition.assignmentRules, input.event);
  const strategyId = rule?.strategy ?? input.definition.strategy;
  const strategyConfig = rule?.strategyConfig ?? input.definition.strategyConfig;
  const resolvedRulePool = rule?.pool ? input.resolveRulePool?.(rule) : undefined;
  const allowedMemberIds = new Set(input.pool.members.map((member) => member.memberId));
  const pool = resolvedRulePool
    ? {
        ...resolvedRulePool,
        members: resolvedRulePool.members.filter((member) => allowedMemberIds.has(member.memberId)),
      }
    : input.pool;
  const strategy = getDelegationStrategy(strategyId);
  const result = strategy.resolve({
    definition: { ...input.definition, strategy: strategyId, strategyConfig },
    pool,
    event: input.event,
    history: input.history,
    unavailableMemberIds: input.unavailableMemberIds ?? [],
    excludedMemberIds: input.excludedMemberIds ?? [],
  });
  const avoidTogether = Array.isArray(strategyConfig.avoidTogether)
    ? strategyConfig.avoidTogether.filter(
        (pair): pair is [string, string] =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          typeof pair[0] === "string" &&
          typeof pair[1] === "string",
      )
    : [];
  const memberIds: string[] = [];
  for (const memberId of result.memberIds) {
    if (
      memberIds.some((selectedId) =>
        avoidTogether.some(
          ([left, right]) =>
            (left === memberId && right === selectedId) ||
            (right === memberId && left === selectedId),
        ),
      )
    ) {
      continue;
    }
    memberIds.push(memberId);
  }
  return {
    ...result,
    memberIds,
    strategy: strategyId,
    ...(rule ? { ruleId: rule.id } : {}),
  };
}

export function findMatchingAssignmentRule(
  ruleSet: ResponsibilityRuleSet | undefined,
  event: ResponsibilityStrategyEvent,
): ResponsibilityAssignmentRule | undefined {
  if (ruleSet?.version !== 1) return undefined;
  const date = event.date;
  const parsedDate = Date.parse(`${date}T00:00:00.000Z`);
  const weekday = Number.isNaN(parsedDate) ? -1 : new Date(parsedDate).getUTCDay();
  const eventType = event.type?.trim().toLocaleLowerCase();
  return ruleSet.rules.find((rule) => {
    const conditions = rule.conditions;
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

export function findAssignmentConflicts(
  events: Array<{
    id: string;
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    responsibilities: ResponsibilityAssignment[];
  }>,
  targetEventId: string,
  memberIds: string[],
  targetDefinitionId?: string,
  options: { exclusiveDefinitionIds?: string[] } = {},
): ResponsibilityConflict[] {
  const target = events.find((event) => event.id === targetEventId);
  if (!target || memberIds.length === 0) return [];
  const targetStart = new Date(`${target.date}T${target.time}`).getTime();
  const targetEnd = targetStart + target.durationMinutes * 60_000;
  const selected = new Set(memberIds);
  const exclusive = new Set(options.exclusiveDefinitionIds ?? []);
  const conflicts: ResponsibilityConflict[] = [];

  for (const event of events) {
    if (event.date !== target.date) continue;
    const sameEvent = event.id === targetEventId;
    const start = new Date(`${event.date}T${event.time}`).getTime();
    const end = start + event.durationMinutes * 60_000;
    if (!sameEvent && (start >= targetEnd || end <= targetStart)) continue;

    for (const responsibility of event.responsibilities) {
      if (sameEvent && responsibility.definitionId === targetDefinitionId) continue;
      if (sameEvent && !exclusive.has(responsibility.definitionId)) continue;
      for (const assignee of responsibility.assignees) {
        if (assignee.type === "member" && selected.has(assignee.memberId)) {
          conflicts.push({
            memberId: assignee.memberId,
            eventId: event.id,
            eventTitle: event.title,
            definitionId: responsibility.definitionId,
            reason: sameEvent ? "exclusive" : "overlap",
          });
        }
      }
    }
  }
  return conflicts;
}

export function exclusiveMemberIdsForEvent(
  event: { responsibilities: ResponsibilityAssignment[] },
  definition: { id: string; incompatibleDefinitionIds?: string[] },
): string[] {
  const partners = new Set(definition.incompatibleDefinitionIds ?? []);
  if (partners.size === 0) return [];
  const memberIds = new Set<string>();
  for (const assignment of event.responsibilities) {
    if (assignment.definitionId === definition.id) continue;
    if (!partners.has(assignment.definitionId)) continue;
    for (const assignee of assignment.assignees) {
      if (assignee.type === "member") memberIds.add(assignee.memberId);
    }
  }
  return [...memberIds];
}
