// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { McpContext } from "../context.js";
import { requireWriteEntitlement } from "../context.js";
import { syncCache } from "../../services/syncCache.service.js";
import {
  aggregateAssignmentStatus,
  initializeAssignees,
  mergeAssigneeResponseState,
} from "../../services/assignmentRequest.service.js";
import { blockoutOccursOn } from "../../lib/availability.js";
import { can } from "../../middleware/auth.js";
import { sendAgendaNotification, type NotificationKind } from "./notifications.js";
import {
  assertIdentifier,
  findAgendaEventById,
  getOrgRuntimeProfile,
  identifierSchema,
  loadAgendaEvent,
  normalizeComparableName,
  resolveOrgMembers,
  updateAgendaEventCas,
} from "./identifiers.js";
import { McpToolError } from "./toolErrors.js";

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

export type PlanningMember = {
  memberId: string;
  name: string;
  email?: string | null;
  role?: string | null;
  userId?: string;
};
export type PlanningTeam = { id: string; name: string; memberIds: string[] };

export type ResolvedPool = {
  members: Array<{ memberId: string; teamIds: string[] }>;
  missingTeamIds: string[];
  missingMemberIds: string[];
};

export type AvailabilityStatus = "available" | "unavailable" | "unknown";

export type PlanningAvailability = {
  status: AvailabilityStatus;
  available: boolean | null;
  availabilityKnown: boolean;
  conflictBehavior: "warn" | "block";
  conflictNotifications: boolean;
  matchedBlockouts: unknown[];
};

export type PlanningCandidate = {
  memberId: string;
  name: string;
  email: string | null;
  role: string | null;
  teamIds: string[];
  teamNames: string[];
  inRulePool: boolean;
  eligible: boolean;
  eligibilityReason: string | null;
  selected: boolean;
  rank: number | null;
  confidence: number;
  availability: PlanningAvailability;
  history: { count: number; lastDate: string | null };
  conflicts: AssignmentConflict[];
  duplicateName: boolean;
};

export type DuplicateNameContext = {
  name: string;
  memberIds: string[];
  members: Array<{
    memberId: string;
    name: string;
    role: string | null;
    teamIds: string[];
    teamNames: string[];
    email: string | null;
  }>;
  note: string;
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
  blockedMemberIds: string[];
  historySize: number;
  conflicts: AssignmentConflict[];
  readOnly: true;
  saved: false;
  eventId: string;
  eventDate: string;
  timezone: string;
  candidates: PlanningCandidate[];
  ranking: string[];
  confidence: number;
  incompatibleMemberIds: string[];
  duplicateNames: DuplicateNameContext[];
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
  | { type: "member"; memberId: string; name?: string; notified?: boolean }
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
  memberById: Map<string, PlanningMember>;
  teamNameById: Map<string, string>;
  teamIdsByMemberId: Map<string, string[]>;
  duplicateNameGroups: Array<{ name: string; memberIds: string[] }>;
}> {
  const [memberRows, teamRows] = await Promise.all([
    ctx.db.member.findMany({
      where: { organizationId: ctx.orgId },
      select: {
        id: true,
        userId: true,
        role: true,
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    ctx.db.team.findMany({
      where: { organizationId: ctx.orgId },
      select: {
        id: true,
        name: true,
        teammembers: { select: { userId: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);
  const memberIdByUserId = new Map(memberRows.map((member) => [member.userId, member.id]));
  const members: PlanningMember[] = memberRows.map((member) => ({
    memberId: member.id,
    name: member.user?.name?.trim() || member.id,
    email: member.user?.email ?? null,
    role: member.role,
    userId: member.userId,
  }));
  const teams: PlanningTeam[] = teamRows.map((team) => ({
    id: team.id,
    name: team.name,
    memberIds: team.teammembers
      .map((entry) => memberIdByUserId.get(entry.userId))
      .filter((memberId): memberId is string => Boolean(memberId)),
  }));
  const teamIdsByMemberId = new Map<string, string[]>();
  for (const team of teams) {
    for (const memberId of team.memberIds) {
      const existing = teamIdsByMemberId.get(memberId);
      if (existing) existing.push(team.id);
      else teamIdsByMemberId.set(memberId, [team.id]);
    }
  }
  const groups = new Map<string, { name: string; memberIds: string[] }>();
  for (const member of members) {
    const key = normalizeComparableName(member.name);
    if (!key) continue;
    const group = groups.get(key) ?? { name: member.name.trim(), memberIds: [] };
    group.memberIds.push(member.memberId);
    groups.set(key, group);
  }
  const duplicateNameGroups = [...groups.values()].filter((group) => group.memberIds.length > 1);
  return {
    members,
    teams,
    memberNameById: new Map(members.map((member) => [member.memberId, member.name])),
    memberById: new Map(members.map((member) => [member.memberId, member])),
    teamNameById: new Map(teams.map((team) => [team.id, team.name])),
    teamIdsByMemberId,
    duplicateNameGroups,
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

type PlanningContext = {
  directory: Awaited<ReturnType<typeof loadDirectory>>;
  blockouts: Array<{
    memberId: string;
    startDate: string;
    endDate: string;
    recurrence: string;
    recurrenceConfig: unknown;
  }>;
  settingsByMember: Map<
    string,
    { conflictBehavior: "warn" | "block"; conflictNotifications: boolean }
  >;
  events: PlanningEvent[];
  partnerIdsByDefinition: Map<string, string[]>;
  timezone: string;
};

async function loadPlanningContext(
  ctx: McpContext,
  event: PlanningEvent,
): Promise<PlanningContext> {
  const [directory, blockouts, settings, eventRows, definitions, org] = await Promise.all([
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
    ctx.db.availabilitySettings.findMany({
      select: { memberId: true, conflictBehavior: true, conflictNotifications: true },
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
    ctx.db.responsibilityDefinition.findMany({
      select: { id: true, incompatibleDefinitionIds: true },
    }),
    getOrgRuntimeProfile(ctx),
  ]);
  const partnerIdsByDefinition = new Map<string, string[]>();
  const addPartner = (from: string, to: string) => {
    if (!from || !to || from === to) return;
    const set = new Set(partnerIdsByDefinition.get(from) ?? []);
    set.add(to);
    partnerIdsByDefinition.set(from, [...set]);
  };
  for (const definition of definitions) {
    for (const partnerId of definition.incompatibleDefinitionIds ?? []) {
      addPartner(definition.id, partnerId);
      addPartner(partnerId, definition.id);
    }
  }
  return {
    directory,
    blockouts,
    settingsByMember: new Map(
      settings.map((row) => [
        row.memberId,
        {
          conflictBehavior:
            row.conflictBehavior === "block" ? ("block" as const) : ("warn" as const),
          conflictNotifications: row.conflictNotifications,
        },
      ]),
    ),
    events: eventRows as PlanningEvent[],
    partnerIdsByDefinition,
    timezone: org.timezone,
  };
}

function availabilityFor(
  context: Pick<PlanningContext, "blockouts" | "settingsByMember">,
  memberId: string,
  date: string,
): PlanningAvailability {
  const memberBlockouts = context.blockouts.filter((blockout) => blockout.memberId === memberId);
  const matchedBlockouts = memberBlockouts.filter((blockout) => blockoutOccursOn(blockout, date));
  const status: AvailabilityStatus =
    matchedBlockouts.length > 0
      ? "unavailable"
      : memberBlockouts.length > 0
        ? "available"
        : "unknown";
  const settings = context.settingsByMember.get(memberId) ?? {
    conflictBehavior: "warn" as const,
    conflictNotifications: true,
  };
  return {
    status,
    available: status === "unknown" ? null : status === "available",
    availabilityKnown: status !== "unknown",
    conflictBehavior: settings.conflictBehavior,
    conflictNotifications: settings.conflictNotifications,
    matchedBlockouts: matchedBlockouts.map((blockout) => ({ ...blockout })),
  };
}

function symmetricPartnerIds(
  definition: PlanningDefinition,
  context: Pick<PlanningContext, "partnerIdsByDefinition">,
): string[] {
  const ids = new Set<string>(definition.incompatibleDefinitionIds ?? []);
  for (const id of context.partnerIdsByDefinition.get(definition.id) ?? []) ids.add(id);
  ids.delete(definition.id);
  return [...ids];
}

function exclusiveMemberIdsForEventWithDefinitions(
  event: PlanningEvent,
  definition: PlanningDefinition,
  partnerIds: string[],
): string[] {
  const partners = new Set(partnerIds);
  if (partners.size === 0) return [];
  const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
  const excluded = new Set<string>();
  for (const assignment of assignments) {
    if (!assignment || typeof assignment !== "object") continue;
    const record = assignment as { definitionId?: unknown };
    if (record.definitionId === definition.id) continue;
    if (typeof record.definitionId !== "string" || !partners.has(record.definitionId)) continue;
    for (const memberId of responsibleMemberIds([record])) excluded.add(memberId);
  }
  return [...excluded];
}

type IncompatibleAssignment = {
  memberId: string;
  memberName: string | null;
  definitionId: string;
  incompatibleDefinitionId: string;
  incompatibleLabel: string | null;
};

function incompatibleAssignmentsForMembers(
  event: PlanningEvent,
  definition: PlanningDefinition,
  memberIds: string[],
  context: Pick<PlanningContext, "partnerIdsByDefinition">,
  labels?: Map<string, string>,
): IncompatibleAssignment[] {
  if (memberIds.length === 0) return [];
  const selected = new Set(memberIds);
  const partners = new Set(symmetricPartnerIds(definition, context));
  if (partners.size === 0) return [];
  const results: IncompatibleAssignment[] = [];
  const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
  for (const assignment of assignments) {
    if (!assignment || typeof assignment !== "object") continue;
    const record = assignment as { definitionId?: unknown };
    if (typeof record.definitionId !== "string") continue;
    if (record.definitionId === definition.id || !partners.has(record.definitionId)) continue;
    for (const memberId of responsibleMemberIds([record])) {
      if (!selected.has(memberId)) continue;
      results.push({
        memberId,
        memberName: null,
        definitionId: definition.id,
        incompatibleDefinitionId: record.definitionId,
        incompatibleLabel: labels?.get(record.definitionId) ?? null,
      });
    }
  }
  return results;
}

function eventsWithTarget(context: PlanningContext, target: PlanningEvent): PlanningEvent[] {
  let found = false;
  const events = context.events.map((candidate) => {
    if (candidate.id !== target.id) return candidate;
    found = true;
    return { ...candidate, ...target };
  });
  if (!found) events.push(target);
  return events;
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
  const context = await loadPlanningContext(ctx, event);
  return suggestForEventWithContext(ctx, event, definition, context);
}

async function suggestForEventWithContext(
  ctx: McpContext,
  event: PlanningEvent,
  definition: PlanningDefinition,
  context: PlanningContext,
): Promise<AssignmentSuggestion> {
  void ctx;
  const { directory, timezone } = context;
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
  const ruleMemberIds = rulePool
    ? new Set(
        rulePool.members
          .filter((member) => allowedMemberIds.has(member.memberId))
          .map((member) => member.memberId),
      )
    : undefined;
  const effectivePool = rulePool
    ? {
        ...rulePool,
        members: rulePool.members.filter((member) => allowedMemberIds.has(member.memberId)),
      }
    : pool;
  const partnerIds = symmetricPartnerIds(definition, context);
  const excludedMemberIds = exclusiveMemberIdsForEventWithDefinitions(
    event,
    definition,
    partnerIds,
  );
  const effectiveEvents = eventsWithTarget(context, event);
  const history = historyFor(effectiveEvents, definition.id, event.date, event.id);
  const availabilityByMember = new Map<string, PlanningAvailability>();
  const unavailableMemberIds: string[] = [];
  const blockedMemberIds: string[] = [];
  for (const member of directory.members) {
    const availability = availabilityFor(context, member.memberId, event.date);
    availabilityByMember.set(member.memberId, availability);
    if (availability.status === "unavailable") {
      unavailableMemberIds.push(member.memberId);
      if (availability.conflictBehavior === "block") blockedMemberIds.push(member.memberId);
    }
  }
  const result = suggestAssignment({
    definition,
    pool,
    rulePool,
    rule,
    event,
    history,
    unavailableMemberIds: blockedMemberIds,
    excludedMemberIds,
  });
  const { counts, lastDate } = countAssignments(history);
  const selectedSet = new Set(result.memberIds);
  const excludedSet = new Set(excludedMemberIds);
  const conflicts = findAssignmentConflicts({
    events: effectiveEvents,
    targetEvent: event,
    memberIds: result.memberIds,
    targetDefinitionId: definition.id,
    memberNameById: directory.memberNameById,
    exclusiveDefinitionIds: partnerIds,
  });
  const duplicateMemberIdSet = new Set(
    directory.duplicateNameGroups.flatMap((group) => group.memberIds),
  );
  const candidates: PlanningCandidate[] = effectivePool.members.map((poolMember) => {
    const member = directory.memberById.get(poolMember.memberId)!;
    const availability = availabilityByMember.get(member.memberId)!;
    const memberConflicts = findAssignmentConflicts({
      events: effectiveEvents,
      targetEvent: event,
      memberIds: [member.memberId],
      targetDefinitionId: definition.id,
      memberNameById: directory.memberNameById,
      exclusiveDefinitionIds: partnerIds,
    });
    const unavailable = availability.status === "unavailable";
    const blocked = unavailable && availability.conflictBehavior === "block";
    const excluded = excludedSet.has(member.memberId);
    const eligible = !blocked && !excluded;
    const eligibilityReason = excluded
      ? "incompatible_responsibility"
      : blocked
        ? "unavailable_blocked"
        : unavailable
          ? "unavailable_warn"
          : availability.status === "unknown"
            ? "availability_unknown"
            : "eligible";
    const selected = selectedSet.has(member.memberId);
    const confidence = !eligible
      ? 0
      : memberConflicts.length > 0
        ? 0.35
        : unavailable
          ? 0.45
          : availability.status === "unknown"
            ? 0.65
            : selected
              ? 0.95
              : 0.8;
    return {
      memberId: member.memberId,
      name: member.name,
      email: member.email ?? null,
      role: member.role ?? null,
      teamIds: poolMember.teamIds,
      teamNames: poolMember.teamIds
        .map((teamId) => directory.teamNameById.get(teamId))
        .filter((teamName): teamName is string => Boolean(teamName)),
      inRulePool: ruleMemberIds ? ruleMemberIds.has(member.memberId) : true,
      eligible,
      eligibilityReason,
      selected,
      rank: null,
      confidence,
      availability,
      history: {
        count: counts.get(member.memberId) ?? 0,
        lastDate: lastDate.get(member.memberId) ?? null,
      },
      conflicts: memberConflicts,
      duplicateName: duplicateMemberIdSet.has(member.memberId),
    };
  });
  const ranking = [...candidates]
    .filter((candidate) => candidate.eligible)
    .sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1;
      if (a.history.count !== b.history.count) return a.history.count - b.history.count;
      const aDate = a.history.lastDate ?? "";
      const bDate = b.history.lastDate ?? "";
      if (aDate !== bDate) return aDate.localeCompare(bDate);
      return a.memberId.localeCompare(b.memberId);
    })
    .map((candidate) => candidate.memberId);
  for (const [index, memberId] of ranking.entries()) {
    const candidate = candidates.find((entry) => entry.memberId === memberId);
    if (candidate) candidate.rank = index + 1;
  }
  const selectedCandidates = candidates.filter((candidate) => candidate.selected);
  const confidence =
    result.memberIds.length === 0
      ? 0
      : Math.round(
          (selectedCandidates.reduce((sum, candidate) => sum + candidate.confidence, 0) /
            selectedCandidates.length) *
            100,
        ) / 100;
  const poolIdSet = new Set(candidates.map((candidate) => candidate.memberId));
  const duplicateNames: DuplicateNameContext[] = directory.duplicateNameGroups
    .filter((group) => group.memberIds.some((memberId) => poolIdSet.has(memberId)))
    .map((group) => ({
      name: group.name,
      memberIds: group.memberIds,
      members: group.memberIds.map((memberId) => {
        const member = directory.memberById.get(memberId);
        const teamIds = directory.teamIdsByMemberId.get(memberId) ?? [];
        return {
          memberId,
          name: member?.name ?? group.name,
          role: member?.role ?? null,
          teamIds,
          teamNames: teamIds
            .map((teamId) => directory.teamNameById.get(teamId))
            .filter((teamName): teamName is string => Boolean(teamName)),
          email: member?.email ?? null,
        };
      }),
      note: "Multiple organization members share this display name. Always treat memberId as the identity key and name as a display label only.",
    }));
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
    blockedMemberIds,
    historySize: history.length,
    conflicts,
    readOnly: true,
    saved: false,
    eventId: event.id,
    eventDate: event.date,
    timezone,
    candidates,
    ranking,
    confidence,
    incompatibleMemberIds: excludedMemberIds,
    duplicateNames,
  };
}

export function normalizeStoredAssignmentsForInsights(input: unknown): Array<{
  definitionId: string;
  assignees: Array<
    | { type: "member"; memberId: string; notified?: boolean }
    | { type: "external"; name: string; notified?: boolean }
  >;
  incompatibleDefinitionIds?: string[];
}> {
  return normalizeStoredAssignments(input).map((assignment) => ({
    definitionId: assignment.definitionId,
    assignees: assignment.assignees,
  }));
}

function normalizeStoredAssignments(input: unknown): StoredAssignment[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((assignment) => {
    if (!assignment || typeof assignment !== "object") return [];
    const record = assignment as Record<string, unknown>;
    const definitionId = typeof record.definitionId === "string" ? record.definitionId.trim() : "";
    if (!definitionId) return [];
    const assignees: Array<AssignmentAssignee & Record<string, unknown>> = [];
    for (const raw of Array.isArray(record.assignees) ? record.assignees : []) {
      if (!raw || typeof raw !== "object") continue;
      const assignee = raw as Record<string, unknown>;
      if (
        assignee.type === "member" &&
        typeof assignee.memberId === "string" &&
        assignee.memberId.trim()
      ) {
        const normalizedName =
          typeof assignee.name === "string" && assignee.name.trim()
            ? assignee.name.trim()
            : undefined;
        assignees.push({
          ...assignee,
          type: "member",
          memberId: assignee.memberId.trim(),
          ...(normalizedName ? { name: normalizedName } : {}),
          ...(typeof assignee.notified === "boolean" ? { notified: assignee.notified } : {}),
        });
        continue;
      }
      if (typeof assignee.name === "string" && assignee.name.trim()) {
        assignees.push({
          ...assignee,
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
        ...record,
        id: typeof record.id === "string" && record.id.trim() ? record.id : randomUUID(),
        definitionId,
        ...(typeof record.ruleId === "string" && record.ruleId.trim()
          ? { ruleId: record.ruleId }
          : {}),
        assignees,
        source: typeof record.source === "string" && record.source ? record.source : "manual",
        status,
      } as StoredAssignment,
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
    return {
      ...(assignment as Record<string, unknown>),
      ...next,
      id: (assignment as { id?: unknown }).id ?? next.id,
    };
  });
  if (!replaced) result.push(next);
  return result;
}

type PlanningLoadedEvent = PlanningEvent & { updatedAt: Date };

async function loadEvent(ctx: McpContext, eventId: string): Promise<PlanningLoadedEvent> {
  return loadAgendaEvent<PlanningLoadedEvent>(ctx, eventId, {
    select: {
      id: true,
      title: true,
      date: true,
      type: true,
      time: true,
      durationMinutes: true,
      responsibilities: true,
      updatedAt: true,
    },
  });
}

async function loadDefinition(ctx: McpContext, definitionId: string): Promise<PlanningDefinition> {
  assertIdentifier(definitionId, "responsibilityDefinition", "definitionId");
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
  if (!definition) {
    throw new McpToolError("NOT_FOUND", "Responsibility definition not found or archived.", {
      entity: "responsibilityDefinition",
      identifier: definitionId,
      field: "definitionId",
      suggestedAction:
        "Call responsibilities_list (includeArchived=true to inspect archived definitions) and use an active id.",
    });
  }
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

function uniqueMemberIds(ids: string[] | undefined): string[] {
  if (!ids?.length) return [];
  const out: string[] = [];
  for (const raw of ids) {
    const id = assertIdentifier(raw, "member", "memberIds");
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

function assertExpectedUpdatedAt(
  current: { updatedAt: Date; id?: string },
  expected: string | undefined,
) {
  if (!expected) return;
  const parsed = new Date(expected);
  if (Number.isNaN(parsed.getTime())) {
    throw new McpToolError("INVALID_INPUT", "updatedAt must be a valid ISO timestamp.", {
      field: "updatedAt",
      details: { value: expected },
    });
  }
  if (current.updatedAt.getTime() !== parsed.getTime()) {
    throw new McpToolError(
      "CONCURRENT_MODIFICATION",
      "Agenda event was modified elsewhere; refresh and retry with the current updatedAt.",
      {
        entity: "agendaEvent",
        identifier: current.id,
        field: "updatedAt",
        retryable: true,
        details: {
          expectedUpdatedAt: expected,
          actualUpdatedAt: current.updatedAt.toISOString(),
        },
        suggestedAction: "Call agenda_get and retry with the fresh updatedAt.",
      },
    );
  }
}

function eventWithSavedResponsibilities(
  event: PlanningLoadedEvent,
  responsibilities: unknown[],
  updatedAt: Date,
): PlanningLoadedEvent {
  return { ...event, responsibilities, updatedAt };
}

async function assertMemberReferences(ctx: McpContext, memberIds: string[]) {
  if (memberIds.length === 0) return [];
  return resolveOrgMembers(ctx, memberIds, { field: "memberIds" });
}

function buildMemberNameMap(
  directory: { memberNameById: Map<string, string> },
  resolvedMembers: Array<{ memberId: string; name: string }>,
): Map<string, string> {
  const names = new Map(directory.memberNameById);
  for (const member of resolvedMembers) {
    if (member.name.trim()) names.set(member.memberId, member.name.trim());
  }
  return names;
}

function dedupeAssignees(
  memberIds: string[],
  externalNames: string[],
  memberNameById?: ReadonlyMap<string, string>,
): Array<
  | { type: "member"; memberId: string; name: string; notified: boolean }
  | { type: "external"; name: string; notified: boolean }
> {
  const seenMembers = new Set<string>();
  const uniqueMembers = memberIds.filter((memberId) => {
    if (seenMembers.has(memberId)) return false;
    seenMembers.add(memberId);
    return true;
  });
  const names = normalizeExternalNames(externalNames);
  return [
    ...uniqueMembers.map((memberId) => ({
      type: "member" as const,
      memberId,
      name: memberNameById?.get(memberId)?.trim() || memberId,
      notified: false,
    })),
    ...names.map((name) => ({ type: "external" as const, name, notified: false })),
  ];
}

async function saveResponsibilities(
  ctx: McpContext,
  event: PlanningLoadedEvent,
  responsibilities: unknown[],
  expectedUpdatedAt?: string,
): Promise<PlanningLoadedEvent> {
  assertExpectedUpdatedAt(event, expectedUpdatedAt);
  const updated = await updateAgendaEventCas<Record<string, unknown>>(ctx, event, {
    responsibilities,
  });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  const saved = { ...(updated as unknown as PlanningLoadedEvent) };
  if (!Array.isArray(saved.responsibilities)) {
    throw new McpToolError(
      "INTERNAL_ERROR",
      "Agenda event update did not return saved responsibilities.",
      {
        entity: "agendaEvent",
        identifier: event.id,
        retryable: true,
        suggestedAction: "Call agenda_get to verify the persisted state before retrying.",
      },
    );
  }
  return saved;
}

function buildStoredAssignment(input: {
  existing?: StoredAssignment;
  definitionId: string;
  assignees: unknown[];
  source: string;
  ruleId?: string;
  status?: "pending" | "accepted" | "declined";
}): StoredAssignment {
  return {
    ...(input.existing ?? {}),
    id: input.existing?.id ?? randomUUID(),
    definitionId: input.definitionId,
    ...(input.ruleId ? { ruleId: input.ruleId } : {}),
    assignees: input.assignees as AssignmentAssignee[],
    source: input.source,
    status:
      input.status ??
      aggregateAssignmentStatus(input.assignees, input.existing?.status ?? "pending"),
  };
}

async function checkAssignmentGuards(input: {
  event: PlanningLoadedEvent;
  definition: PlanningDefinition;
  memberIds: string[];
  context: PlanningContext;
  overrideIncompatible: boolean;
  overrideAvailability: boolean;
  labels?: Map<string, string>;
}): Promise<{
  conflicts: AssignmentConflict[];
  incompatible: IncompatibleAssignment[];
  memberAvailability: Record<string, PlanningAvailability>;
  unavailableMemberIds: string[];
  warnings: string[];
}> {
  const { event, definition, memberIds, context } = input;
  const partnerIds = symmetricPartnerIds(definition, context);
  const effectiveEvents = eventsWithTarget(context, event);
  const conflicts = findAssignmentConflicts({
    events: effectiveEvents,
    targetEvent: event,
    memberIds,
    targetDefinitionId: definition.id,
    memberNameById: context.directory.memberNameById,
    exclusiveDefinitionIds: partnerIds,
  });
  const incompatible = incompatibleAssignmentsForMembers(
    event,
    definition,
    memberIds,
    context,
    input.labels,
  ).map((entry) => ({
    ...entry,
    memberName: context.directory.memberNameById.get(entry.memberId) ?? null,
  }));
  const memberAvailability: Record<string, PlanningAvailability> = {};
  const unavailableMemberIds: string[] = [];
  const blockedMemberIds: string[] = [];
  for (const memberId of memberIds) {
    const availability = availabilityFor(context, memberId, event.date);
    memberAvailability[memberId] = availability;
    if (availability.status === "unavailable") {
      unavailableMemberIds.push(memberId);
      if (availability.conflictBehavior === "block") blockedMemberIds.push(memberId);
    }
  }
  if (incompatible.length > 0 && !input.overrideIncompatible) {
    throw new McpToolError(
      "INCOMPATIBLE_ASSIGNMENT",
      "Member is already assigned to an incompatible responsibility on this event.",
      {
        entity: "agendaAssignment",
        identifier: incompatible[0]!.memberId,
        field: "memberIds",
        details: { incompatible, definitionId: definition.id, eventId: event.id },
        suggestedAction:
          "Pick another member, remove the conflicting assignment first, or pass overrideIncompatible=true with explicit user approval.",
      },
    );
  }
  if (blockedMemberIds.length > 0 && !input.overrideAvailability) {
    throw new McpToolError(
      "AVAILABILITY_CONFLICT",
      "Member is unavailable on this event date and their conflict preference is block.",
      {
        entity: "agendaAssignment",
        identifier: blockedMemberIds[0],
        field: "memberIds",
        details: {
          unavailableMemberIds: blockedMemberIds,
          eventId: event.id,
          eventDate: event.date,
          memberAvailability,
        },
        suggestedAction:
          "Choose an available member, update availability, or pass overrideAvailability=true with explicit user approval.",
      },
    );
  }
  const warnings: string[] = [];
  if (unavailableMemberIds.length > 0 && blockedMemberIds.length === 0) {
    warnings.push(
      `Unavailable on ${event.date} (conflictBehavior=warn): ${unavailableMemberIds.join(", ")}`,
    );
  }
  if (incompatible.length > 0 && input.overrideIncompatible) {
    warnings.push("Incompatible assignment saved because overrideIncompatible=true.");
  }
  if (blockedMemberIds.length > 0 && input.overrideAvailability) {
    warnings.push("Unavailable member saved because overrideAvailability=true.");
  }
  const unknownMemberIds = memberIds.filter(
    (memberId) => memberAvailability[memberId]?.status === "unknown",
  );
  if (unknownMemberIds.length > 0) {
    warnings.push(`Availability unknown for: ${unknownMemberIds.join(", ")}`);
  }
  return { conflicts, incompatible, memberAvailability, unavailableMemberIds, warnings };
}

function notRequestedNotification(reason?: string) {
  return {
    status: "not_requested" as const,
    dispatchSaved: false,
    assignmentSaved: true,
    ...(reason ? { reason } : {}),
  };
}

function assertCanNotify(ctx: McpContext) {
  if (can(ctx.user, "notification.sent")) return;
  throw new McpToolError("PERMISSION_DENIED", "Missing permission: notification.sent", {
    entity: "notification",
    field: "notify",
    suggestedAction:
      "Ask an organization admin for notification.sent, or call the assignment tool with notify=false and notify separately.",
  });
}

type AssignmentNotificationOutcome = {
  status: string;
  dispatchSaved: boolean;
  assignmentSaved: boolean;
  reason?: string;
  dispatchId?: string;
  idempotencyKey?: string;
  deliveredMemberIds?: string[];
  failedMemberIds?: string[];
  recipients?: unknown;
  eventSync?: unknown;
  idempotent?: boolean;
  error?: string;
  retryable?: boolean;
};

async function notifyAssignmentMembers(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId?: string;
    memberIds: string[];
    kind: NotificationKind;
    idempotencyKey?: string;
  },
): Promise<AssignmentNotificationOutcome> {
  if (input.memberIds.length === 0) {
    return notRequestedNotification("no_linked_members");
  }
  try {
    const result = await sendAgendaNotification(ctx, {
      eventId: input.eventId,
      definitionId: input.definitionId,
      memberIds: input.memberIds,
      kind: input.kind,
      idempotencyKey: input.idempotencyKey,
    });
    return {
      status: result.notification.status,
      dispatchSaved: result.notification.dispatchSaved,
      assignmentSaved: true,
      dispatchId: result.notification.dispatchId,
      idempotencyKey: result.notification.idempotencyKey,
      deliveredMemberIds: result.notification.deliveredMemberIds,
      failedMemberIds: result.notification.failedMemberIds,
      recipients: result.dispatch.recipients,
      eventSync: result.eventSync,
      idempotent: result.idempotent,
    };
  } catch (error) {
    return {
      status: "failed",
      dispatchSaved: false,
      assignmentSaved: true,
      error: error instanceof Error ? error.message : String(error),
      retryable: error instanceof McpToolError ? error.retryable : false,
    };
  }
}

function combineNotificationOutcomes(
  outcomes: AssignmentNotificationOutcome[],
): AssignmentNotificationOutcome {
  if (outcomes.length === 0) return notRequestedNotification();
  if (outcomes.length === 1) return outcomes[0]!;
  const statuses = outcomes.map((outcome) => outcome.status);
  const delivered = [...new Set(outcomes.flatMap((outcome) => outcome.deliveredMemberIds ?? []))];
  const failed = [...new Set(outcomes.flatMap((outcome) => outcome.failedMemberIds ?? []))];
  const allSent = statuses.every((status) => status === "sent");
  const anySent = statuses.some((status) => status === "sent" || status === "partial");
  const status = allSent ? "sent" : anySent ? "partial" : "failed";
  return {
    status,
    dispatchSaved: outcomes.some((outcome) => outcome.dispatchSaved),
    assignmentSaved: outcomes.every((outcome) => outcome.assignmentSaved),
    deliveredMemberIds: delivered,
    failedMemberIds: failed,
    recipients: outcomes.flatMap((outcome) =>
      Array.isArray(outcome.recipients) ? outcome.recipients : [],
    ),
  } as AssignmentNotificationOutcome;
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
    overrideIncompatible?: boolean;
    overrideAvailability?: boolean;
    expectedUpdatedAt?: string;
    notify?: boolean;
  },
) {
  requireWriteEntitlement(ctx);
  if (input.notify) assertCanNotify(ctx);
  const [event, definition] = await Promise.all([
    loadEvent(ctx, input.eventId),
    loadDefinition(ctx, input.definitionId),
  ]);
  assertExpectedUpdatedAt(event, input.expectedUpdatedAt);
  const existing = normalizeStoredAssignments(event.responsibilities).find(
    (assignment) => assignment.definitionId === definition.id,
  );
  const hasExplicitAssignees = input.memberIds !== undefined || input.externalNames !== undefined;
  const useSuggestion = input.useSuggestion ?? !hasExplicitAssignees;
  if (!useSuggestion && !hasExplicitAssignees) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Pass memberIds or externalNames, or omit them to apply the computed suggestion.",
      {
        entity: "agendaAssignment",
        field: "memberIds",
        suggestedAction: "Provide at least one memberId/externalName, or set useSuggestion=true.",
      },
    );
  }
  if (
    useSuggestion &&
    existing &&
    existing.source === "manual" &&
    existing.assignees.length > 0 &&
    !input.replaceManual
  ) {
    throw new McpToolError(
      "CONFLICT",
      "This responsibility already has manual assignees. Pass replaceManual=true to overwrite them.",
      {
        entity: "agendaAssignment",
        identifier: definition.id,
        field: "replaceManual",
        details: {
          eventId: event.id,
          definitionId: definition.id,
          manualAssignees: existing.assignees,
        },
        suggestedAction:
          "Keep the manual assignment, use agenda_assignment_add/remove_assignee for targeted changes, or pass replaceManual=true with explicit approval.",
      },
    );
  }
  const context = await loadPlanningContext(ctx, event);
  const suggestion = useSuggestion
    ? await suggestForEventWithContext(ctx, event, definition, context)
    : undefined;
  const memberIds = useSuggestion
    ? (suggestion?.memberIds ?? [])
    : uniqueMemberIds(input.memberIds);
  const externalNames = useSuggestion ? [] : normalizeExternalNames(input.externalNames);
  if (useSuggestion && memberIds.length === 0) {
    return {
      applied: false,
      saved: false,
      reason: suggestion?.reason ?? "no_suggestion",
      suggestion,
      event,
      assignment: existing ?? null,
      notification: notRequestedNotification("no_suggestion"),
    };
  }
  const resolvedMembers = useSuggestion ? [] : await assertMemberReferences(ctx, memberIds);
  const memberNameById = buildMemberNameMap(context.directory, resolvedMembers);
  const assignmentIds = useSuggestion ? memberIds : memberIds;
  const labels = new Map<string, string>();
  const guards = await checkAssignmentGuards({
    event,
    definition,
    memberIds: assignmentIds,
    context,
    overrideIncompatible: input.overrideIncompatible === true,
    overrideAvailability: input.overrideAvailability === true,
    labels,
  });
  const source = useSuggestion && suggestion ? `auto:${suggestion.strategy}` : "manual";
  const nextAssigneesRaw = dedupeAssignees(memberIds, externalNames, memberNameById);
  const mergedAssignees = mergeAssigneeResponseState(nextAssigneesRaw, existing?.assignees);
  const assignees = await initializeAssignees(mergedAssignees, ctx.orgId, ctx.user.id);
  const assignment = buildStoredAssignment({
    existing,
    definitionId: definition.id,
    assignees,
    source,
    ruleId: useSuggestion ? suggestion?.ruleId : undefined,
    status: input.status,
  });
  const responsibilities = replaceInRawAssignments(
    event.responsibilities,
    definition.id,
    assignment,
  );
  const savedEvent = await saveResponsibilities(
    ctx,
    event,
    responsibilities,
    input.expectedUpdatedAt,
  );
  const savedAssignment =
    normalizeStoredAssignments(savedEvent.responsibilities).find(
      (entry) => entry.definitionId === definition.id,
    ) ?? assignment;
  const notification = input.notify
    ? await notifyAssignmentMembers(ctx, {
        eventId: savedEvent.id,
        definitionId: definition.id,
        memberIds: memberIds,
        kind:
          existing && existing.source === "manual" && existing.assignees.length > 0
            ? "change"
            : "assignment",
      })
    : notRequestedNotification();
  return {
    applied: true,
    saved: true,
    event: savedEvent,
    assignment: savedAssignment,
    suggestion,
    unavailableMemberIds: guards.unavailableMemberIds,
    conflicts: guards.conflicts,
    incompatible: guards.incompatible,
    memberAvailability: guards.memberAvailability,
    warnings: guards.warnings,
    overrides: {
      incompatible: input.overrideIncompatible === true,
      availability: input.overrideAvailability === true,
    },
    notification,
  };
}

export async function autoAssignEvent(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionIds?: string[];
    dryRun?: boolean;
    overwriteManual?: boolean;
    expectedUpdatedAt?: string;
    notify?: boolean;
  },
) {
  const event = await loadEvent(ctx, input.eventId);
  assertExpectedUpdatedAt(event, input.expectedUpdatedAt);
  const requestedDefinitionIds = input.definitionIds?.length
    ? [
        ...new Set(
          input.definitionIds.map((id) =>
            assertIdentifier(id, "responsibilityDefinition", "definitionIds"),
          ),
        ),
      ]
    : undefined;
  const definitions = (await ctx.db.responsibilityDefinition.findMany({
    where: {
      archivedAt: null,
      ...(requestedDefinitionIds?.length ? { id: { in: requestedDefinitionIds } } : {}),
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
  if (requestedDefinitionIds?.length) {
    const found = new Set(definitions.map((definition) => definition.id));
    const missing = requestedDefinitionIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new McpToolError(
        "NOT_FOUND",
        "One or more responsibility definitions were not found or are archived.",
        {
          entity: "responsibilityDefinition",
          identifier: missing[0],
          field: "definitionIds",
          details: { missingDefinitionIds: missing },
          suggestedAction: "Call responsibilities_list to see active responsibility ids.",
        },
      );
    }
  }
  const context = await loadPlanningContext(ctx, event);
  const current = normalizeStoredAssignments(event.responsibilities);
  const existingByDefinition = new Map(
    current.map((assignment) => [assignment.definitionId, assignment]),
  );
  const dryRun = input.dryRun ?? true;
  if (!dryRun) {
    requireWriteEntitlement(ctx);
    if (input.notify) assertCanNotify(ctx);
  }
  type AutoResult = {
    definitionId: string;
    label: string;
    status: string;
    reason: string;
    suggestion?: AssignmentSuggestion;
    assignedMemberIds?: string[];
    skippedConflictMemberIds?: string[];
    conflicts?: AssignmentConflict[];
    applied?: boolean;
    saved?: boolean;
  };
  const results: AutoResult[] = [];
  const labels = new Map(definitions.map((definition) => [definition.id, definition.label]));
  let nextAssignments: unknown[] = Array.isArray(event.responsibilities)
    ? [...event.responsibilities]
    : [];
  let plannedWrites = 0;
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
        applied: false,
        saved: false,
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
        applied: false,
        saved: false,
      });
      continue;
    }
    const targetEvent = { ...event, responsibilities: nextAssignments };
    const suggestion = await suggestForEventWithContext(ctx, targetEvent, definition, context);
    if (suggestion.memberIds.length === 0) {
      results.push({
        definitionId: definition.id,
        label: definition.label,
        status: "no_suggestion",
        reason: suggestion.reason,
        suggestion,
        applied: false,
        saved: false,
      });
      continue;
    }
    const conflictedMemberIds = new Set(suggestion.conflicts.map((conflict) => conflict.memberId));
    const skippedConflictMemberIds = suggestion.memberIds.filter((memberId) =>
      conflictedMemberIds.has(memberId),
    );
    const conflictFreeMemberIds = suggestion.memberIds.filter(
      (memberId) => !conflictedMemberIds.has(memberId),
    );
    if (conflictFreeMemberIds.length === 0) {
      results.push({
        definitionId: definition.id,
        label: definition.label,
        status: "rejected_conflict",
        reason: "member_conflicts",
        suggestion,
        assignedMemberIds: [],
        skippedConflictMemberIds,
        conflicts: suggestion.conflicts,
        applied: false,
        saved: false,
      });
      continue;
    }
    const selectedMemberIds = conflictFreeMemberIds;
    const selectedSet = new Set(selectedMemberIds);
    const selectedSuggestion: AssignmentSuggestion = {
      ...suggestion,
      memberIds: selectedMemberIds,
      members: suggestion.members.filter((member) => selectedSet.has(member.memberId)),
      candidates: suggestion.candidates.map((candidate) => ({
        ...candidate,
        selected: selectedSet.has(candidate.memberId),
      })),
    };
    const guards = await checkAssignmentGuards({
      event: targetEvent,
      definition,
      memberIds: selectedMemberIds,
      context,
      overrideIncompatible: true,
      overrideAvailability: true,
      labels,
    });
    const assignees = await initializeAssignees(
      mergeAssigneeResponseState(
        selectedMemberIds.map((memberId) => ({
          type: "member" as const,
          memberId,
          name: context.directory.memberNameById.get(memberId) ?? memberId,
          notified: false,
        })),
        existing?.assignees,
      ),
      ctx.orgId,
      ctx.user.id,
    );
    const assignment = buildStoredAssignment({
      existing,
      definitionId: definition.id,
      assignees,
      source: `auto:${selectedSuggestion.strategy}`,
      ruleId: selectedSuggestion.ruleId,
    });
    const next = replaceInRawAssignments(nextAssignments, definition.id, assignment);
    const changed = JSON.stringify(next) !== JSON.stringify(nextAssignments);
    if (changed) plannedWrites += 1;
    nextAssignments = next;
    results.push({
      definitionId: definition.id,
      label: definition.label,
      status: dryRun ? "suggested" : changed ? "assigned" : "unchanged",
      reason: dryRun
        ? selectedSuggestion.reason
        : changed
          ? "applied"
          : "already_matches_suggestion",
      suggestion: selectedSuggestion,
      assignedMemberIds: selectedMemberIds,
      skippedConflictMemberIds,
      conflicts: [...suggestion.conflicts, ...guards.conflicts],
      applied: !dryRun && changed,
      saved: !dryRun && changed,
    });
  }
  const summary = {
    total: results.length,
    suggested: results.filter((result) => result.status === "suggested").length,
    assigned: results.filter((result) => result.status === "assigned").length,
    unchanged: results.filter((result) => result.status === "unchanged").length,
    skipped: results.filter((result) => result.status.startsWith("skipped")).length,
    rejected: results.filter((result) => result.status.startsWith("rejected")).length,
    noSuggestion: results.filter((result) => result.status === "no_suggestion").length,
  };
  if (dryRun) {
    return {
      dryRun: true,
      saved: false,
      changed: plannedWrites > 0,
      event,
      results,
      summary,
      verification: { verified: false, note: "Dry run only; nothing was written." },
      notification: notRequestedNotification("dry_run"),
    };
  }
  if (plannedWrites === 0) {
    return {
      dryRun: false,
      saved: true,
      changed: false,
      applied: false,
      event,
      results,
      summary,
      verification: {
        verified: true,
        persisted: true,
        note: "Assignments already matched suggestions.",
      },
      notification: notRequestedNotification("no_changes"),
    };
  }
  if (!input.dryRun) requireWriteEntitlement(ctx);
  const savedEvent = await saveResponsibilities(
    ctx,
    { ...event, updatedAt: event.updatedAt },
    nextAssignments,
    input.expectedUpdatedAt,
  );
  const verified = verifyAutoAssignments(savedEvent.responsibilities, results);
  if (!verified.ok) {
    throw new McpToolError(
      "INTERNAL_ERROR",
      "Auto-assignment was written but verification failed.",
      {
        entity: "agendaEvent",
        identifier: event.id,
        retryable: true,
        details: verified,
        suggestedAction: "Call agenda_get to inspect the persisted responsibilities.",
      },
    );
  }
  const notificationOutcomes = input.notify
    ? await Promise.all(
        results
          .filter(
            (result) => result.status === "assigned" && (result.assignedMemberIds?.length ?? 0) > 0,
          )
          .map((result) =>
            notifyAssignmentMembers(ctx, {
              eventId: savedEvent.id,
              definitionId: result.definitionId,
              memberIds: result.assignedMemberIds ?? [],
              kind: "assignment",
            }),
          ),
      )
    : [];
  const notification = input.notify
    ? combineNotificationOutcomes(notificationOutcomes)
    : notRequestedNotification();
  return {
    dryRun: false,
    saved: true,
    changed: true,
    applied: true,
    event: savedEvent,
    results,
    summary,
    verification: { verified: true, persisted: true, ...verified },
    notification,
  };
}

function verifyAutoAssignments(
  responsibilities: unknown,
  results: Array<{
    definitionId: string;
    status: string;
    assignedMemberIds?: string[];
  }>,
): { ok: boolean; missing: Array<{ definitionId: string; memberIds: string[] }> } {
  const stored = normalizeStoredAssignments(responsibilities);
  const missing: Array<{ definitionId: string; memberIds: string[] }> = [];
  for (const result of results) {
    if (result.status !== "assigned" || !result.assignedMemberIds?.length) continue;
    const assignment = stored.find((entry) => entry.definitionId === result.definitionId);
    const storedMemberIds = new Set(responsibleMemberIds(assignment ? [assignment] : []));
    const absent = result.assignedMemberIds.filter((memberId) => !storedMemberIds.has(memberId));
    if (absent.length > 0) {
      missing.push({ definitionId: result.definitionId, memberIds: absent });
    }
  }
  return { ok: missing.length === 0, missing };
}

export async function addAssignmentAssignees(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId: string;
    memberIds?: string[];
    externalNames?: string[];
    status?: "pending" | "accepted" | "declined";
    overrideIncompatible?: boolean;
    overrideAvailability?: boolean;
    expectedUpdatedAt?: string;
    notify?: boolean;
  },
) {
  requireWriteEntitlement(ctx);
  if (input.notify) assertCanNotify(ctx);
  const memberIds = uniqueMemberIds(input.memberIds);
  const externalNames = normalizeExternalNames(input.externalNames);
  if (memberIds.length === 0 && externalNames.length === 0) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Provide at least one memberId or externalName to add.",
      {
        entity: "agendaAssignment",
        field: "memberIds",
      },
    );
  }
  const [event, definition] = await Promise.all([
    loadEvent(ctx, input.eventId),
    loadDefinition(ctx, input.definitionId),
  ]);
  assertExpectedUpdatedAt(event, input.expectedUpdatedAt);
  const resolvedMembers = await assertMemberReferences(ctx, memberIds);
  const context = await loadPlanningContext(ctx, event);
  const memberNameById = buildMemberNameMap(context.directory, resolvedMembers);
  const assignments = normalizeStoredAssignments(event.responsibilities);
  const existing = assignments.find((assignment) => assignment.definitionId === definition.id);
  const existingMemberIds = new Set(responsibleMemberIds(existing ? [existing] : []));
  const existingExternalNames = new Set(
    (existing?.assignees ?? []).flatMap((assignee) =>
      assignee.type === "external" && "name" in assignee
        ? [assignee.name.trim().toLocaleLowerCase()]
        : [],
    ),
  );
  const duplicateMemberIds = memberIds.filter((id) => existingMemberIds.has(id));
  const duplicateExternalNames = externalNames.filter((name) =>
    existingExternalNames.has(name.trim().toLocaleLowerCase()),
  );
  if (duplicateMemberIds.length > 0 || duplicateExternalNames.length > 0) {
    throw new McpToolError(
      "DUPLICATE_ASSIGNMENT",
      "One or more assignees are already assigned to this responsibility.",
      {
        entity: "agendaAssignment",
        identifier: duplicateMemberIds[0] ?? duplicateExternalNames[0],
        field: duplicateMemberIds.length > 0 ? "memberIds" : "externalNames",
        details: {
          eventId: event.id,
          definitionId: definition.id,
          duplicateMemberIds,
          duplicateExternalNames,
        },
        suggestedAction:
          "Remove the existing assignee first with agenda_assignment_remove_assignee, or omit already assigned people.",
      },
    );
  }
  const labels = new Map<string, string>();
  const guards = await checkAssignmentGuards({
    event,
    definition,
    memberIds,
    context,
    overrideIncompatible: input.overrideIncompatible === true,
    overrideAvailability: input.overrideAvailability === true,
    labels,
  });
  const existingAssignees = existing?.assignees ?? [];
  const additionsRaw = dedupeAssignees(memberIds, externalNames, memberNameById);
  const mergedForInit = mergeAssigneeResponseState(additionsRaw, existingAssignees);
  const initializedNew = await initializeAssignees(mergedForInit, ctx.orgId, ctx.user.id);
  const assignees = [...existingAssignees, ...initializedNew];
  const assignment = buildStoredAssignment({
    existing,
    definitionId: definition.id,
    assignees,
    source: "manual",
    status: input.status ?? existing?.status,
  });
  const responsibilities = replaceInRawAssignments(
    event.responsibilities,
    definition.id,
    assignment,
  );
  const savedEvent = await saveResponsibilities(
    ctx,
    event,
    responsibilities,
    input.expectedUpdatedAt,
  );
  const notification = input.notify
    ? await notifyAssignmentMembers(ctx, {
        eventId: savedEvent.id,
        definitionId: definition.id,
        memberIds,
        kind: existing ? "change" : "assignment",
      })
    : notRequestedNotification();
  return {
    added: true,
    saved: true,
    event: savedEvent,
    assignment,
    addedMemberIds: memberIds,
    addedExternalNames: externalNames,
    conflicts: guards.conflicts,
    incompatible: guards.incompatible,
    memberAvailability: guards.memberAvailability,
    warnings: guards.warnings,
    notification,
  };
}

export async function removeAssignmentAssignee(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId?: string;
    memberId?: string;
    externalName?: string;
    expectedUpdatedAt?: string;
    notify?: boolean;
  },
) {
  requireWriteEntitlement(ctx);
  if (input.notify) assertCanNotify(ctx);
  if (!input.memberId && !input.externalName?.trim()) {
    throw new McpToolError("INVALID_INPUT", "Provide memberId or externalName to remove.", {
      entity: "agendaAssignment",
      field: "memberId",
    });
  }
  if (input.definitionId) {
    assertIdentifier(input.definitionId, "responsibilityDefinition", "definitionId");
  }
  if (input.memberId) assertIdentifier(input.memberId, "member", "memberId");
  const event = await loadEvent(ctx, input.eventId);
  assertExpectedUpdatedAt(event, input.expectedUpdatedAt);
  const assignments = normalizeStoredAssignments(event.responsibilities);
  const normalizedExternal = input.externalName?.trim().toLocaleLowerCase();
  const matchesAssignment = (assignment: StoredAssignment) => {
    if (input.definitionId && assignment.definitionId !== input.definitionId) return false;
    return assignment.assignees.some((assignee) => {
      if (input.memberId && assignee.type === "member" && assignee.memberId === input.memberId) {
        return true;
      }
      if (
        normalizedExternal &&
        assignee.type === "external" &&
        "name" in assignee &&
        assignee.name.trim().toLocaleLowerCase() === normalizedExternal
      ) {
        return true;
      }
      return false;
    });
  };
  const matched = assignments.filter(matchesAssignment);
  if (matched.length === 0) {
    throw new McpToolError("NOT_FOUND", "Assignee not found on this event responsibility.", {
      entity: "agendaAssignment",
      identifier: input.memberId ?? input.externalName,
      field: input.memberId ? "memberId" : "externalName",
      details: {
        eventId: event.id,
        definitionId: input.definitionId ?? null,
        memberId: input.memberId ?? null,
        externalName: input.externalName ?? null,
      },
      suggestedAction: "Call agenda_get to inspect current responsibility assignees.",
    });
  }
  if (!input.definitionId && matched.length > 1) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Assignee appears under multiple responsibilities. Pass definitionId to target one.",
      {
        entity: "agendaAssignment",
        field: "definitionId",
        details: {
          eventId: event.id,
          candidateDefinitionIds: matched.map((assignment) => assignment.definitionId),
        },
      },
    );
  }
  const removed: Array<{
    definitionId: string;
    assignee: AssignmentAssignee;
    responsibilityRemoved: boolean;
  }> = [];
  const rawAssignments = Array.isArray(event.responsibilities)
    ? [...(event.responsibilities as unknown[])]
    : [];
  const nextRaw: unknown[] = [];
  for (const raw of rawAssignments) {
    if (!raw || typeof raw !== "object") {
      nextRaw.push(raw);
      continue;
    }
    const record = raw as Record<string, unknown>;
    const definitionId = typeof record.definitionId === "string" ? record.definitionId : "";
    const assignment = normalizeStoredAssignments([record])[0];
    if (!assignment || !matchesAssignment(assignment)) {
      nextRaw.push(raw);
      continue;
    }
    const keep: unknown[] = [];
    for (const assignee of assignment.assignees) {
      const matches =
        (input.memberId && assignee.type === "member" && assignee.memberId === input.memberId) ||
        (normalizedExternal &&
          assignee.type === "external" &&
          "name" in assignee &&
          assignee.name.trim().toLocaleLowerCase() === normalizedExternal);
      if (matches) {
        removed.push({ definitionId, assignee, responsibilityRemoved: false });
      } else {
        keep.push(assignee);
      }
    }
    if (keep.length === 0) {
      removed[removed.length - 1]!.responsibilityRemoved = true;
      continue;
    }
    nextRaw.push({
      ...record,
      assignees: keep,
      status: aggregateAssignmentStatus(keep, assignment.status),
    });
  }
  const savedEvent = await saveResponsibilities(ctx, event, nextRaw, input.expectedUpdatedAt);
  const removedMemberIds = removed.flatMap((entry) =>
    entry.assignee.type === "member" ? [entry.assignee.memberId] : [],
  );
  const notification = input.notify
    ? await notifyAssignmentMembers(ctx, {
        eventId: savedEvent.id,
        definitionId: input.definitionId ?? removed[0]?.definitionId,
        memberIds: removedMemberIds,
        kind: "removal",
      })
    : notRequestedNotification();
  return {
    removed: true,
    saved: true,
    event: savedEvent,
    removedAssignees: removed,
    notification,
  };
}

export async function updateAssignment(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId: string;
    updatedAt?: string;
    status?: "pending" | "accepted" | "declined";
    memberIds?: string[];
    externalNames?: string[];
    ruleId?: string;
    overrideIncompatible?: boolean;
    overrideAvailability?: boolean;
    notify?: boolean;
  },
) {
  requireWriteEntitlement(ctx);
  if (input.notify) assertCanNotify(ctx);
  if (input.memberIds === undefined && input.externalNames === undefined && !input.status) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Provide status, memberIds, or externalNames to update the assignment.",
      { entity: "agendaAssignment", field: "status" },
    );
  }
  const [event, definition] = await Promise.all([
    loadEvent(ctx, input.eventId),
    loadDefinition(ctx, input.definitionId),
  ]);
  assertExpectedUpdatedAt(event, input.updatedAt);
  const existing = normalizeStoredAssignments(event.responsibilities).find(
    (assignment) => assignment.definitionId === definition.id,
  );
  if (!existing) {
    throw new McpToolError("NOT_FOUND", "This responsibility is not assigned on the event.", {
      entity: "agendaAssignment",
      identifier: definition.id,
      field: "definitionId",
      details: { eventId: event.id, definitionId: definition.id },
      suggestedAction:
        "Use agenda_assignment_add or agenda_assignment_apply to create the assignment.",
    });
  }
  if (input.memberIds === undefined && input.externalNames === undefined) {
    const assignments = replaceInRawAssignments(event.responsibilities, definition.id, {
      ...existing,
      status: input.status ?? existing.status,
    } as StoredAssignment);
    const savedEvent = await saveResponsibilities(ctx, event, assignments, input.updatedAt);
    const assignment = normalizeStoredAssignments(savedEvent.responsibilities).find(
      (entry) => entry.definitionId === definition.id,
    )!;
    const notification = input.notify
      ? await notifyAssignmentMembers(ctx, {
          eventId: savedEvent.id,
          definitionId: definition.id,
          memberIds: responsibleMemberIds([existing]),
          kind: "change",
        })
      : notRequestedNotification();
    return {
      updated: true,
      saved: true,
      event: savedEvent,
      assignment,
      notification,
    };
  }
  const memberIds = uniqueMemberIds(input.memberIds);
  const externalNames = normalizeExternalNames(input.externalNames);
  const resolvedMembers = await assertMemberReferences(ctx, memberIds);
  const context = await loadPlanningContext(ctx, event);
  const memberNameById = buildMemberNameMap(context.directory, resolvedMembers);
  const labels = new Map<string, string>();
  const guards = await checkAssignmentGuards({
    event,
    definition,
    memberIds,
    context,
    overrideIncompatible: input.overrideIncompatible === true,
    overrideAvailability: input.overrideAvailability === true,
    labels,
  });
  const nextAssigneesRaw = dedupeAssignees(memberIds, externalNames, memberNameById);
  const merged = mergeAssigneeResponseState(nextAssigneesRaw, existing.assignees);
  const assignees = await initializeAssignees(merged, ctx.orgId, ctx.user.id);
  const assignment = buildStoredAssignment({
    existing,
    definitionId: definition.id,
    assignees,
    source: "manual",
    ruleId: input.ruleId,
    status: input.status,
  });
  const responsibilities = replaceInRawAssignments(
    event.responsibilities,
    definition.id,
    assignment,
  );
  const savedEvent = await saveResponsibilities(ctx, event, responsibilities, input.updatedAt);
  const savedAssignment =
    normalizeStoredAssignments(savedEvent.responsibilities).find(
      (entry) => entry.definitionId === definition.id,
    ) ?? assignment;
  const notification = input.notify
    ? await notifyAssignmentMembers(ctx, {
        eventId: savedEvent.id,
        definitionId: definition.id,
        memberIds,
        kind: "change",
      })
    : notRequestedNotification();
  return {
    updated: true,
    saved: true,
    event: savedEvent,
    assignment: savedAssignment,
    conflicts: guards.conflicts,
    incompatible: guards.incompatible,
    memberAvailability: guards.memberAvailability,
    warnings: guards.warnings,
    notification,
  };
}

export async function removeAssignment(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId: string;
    expectedUpdatedAt?: string;
    notify?: boolean;
  },
) {
  requireWriteEntitlement(ctx);
  if (input.notify) assertCanNotify(ctx);
  assertIdentifier(input.definitionId, "responsibilityDefinition", "definitionId");
  const event = await loadEvent(ctx, input.eventId);
  assertExpectedUpdatedAt(event, input.expectedUpdatedAt);
  const assignments = Array.isArray(event.responsibilities) ? event.responsibilities : [];
  const next = assignments.filter((assignment) => {
    if (!assignment || typeof assignment !== "object") return true;
    return (assignment as { definitionId?: unknown }).definitionId !== input.definitionId;
  });
  if (next.length === assignments.length) {
    return {
      removed: false,
      saved: false,
      eventId: event.id,
      definitionId: input.definitionId,
      event,
      reason: "not_assigned" as const,
      notification: notRequestedNotification("not_assigned"),
    };
  }
  const priorAssignment = normalizeStoredAssignments(event.responsibilities).find(
    (assignment) => assignment.definitionId === input.definitionId,
  );
  const previouslyAssignedMemberIds = responsibleMemberIds(
    priorAssignment ? [priorAssignment] : [],
  );
  const savedEvent = await saveResponsibilities(ctx, event, next, input.expectedUpdatedAt);
  const notification = input.notify
    ? await notifyAssignmentMembers(ctx, {
        eventId: savedEvent.id,
        definitionId: input.definitionId,
        memberIds: previouslyAssignedMemberIds,
        kind: "removal",
      })
    : notRequestedNotification();
  return {
    removed: true,
    saved: true,
    eventId: event.id,
    definitionId: input.definitionId,
    event: savedEvent,
    removedMemberIds: previouslyAssignedMemberIds,
    notification,
  };
}
