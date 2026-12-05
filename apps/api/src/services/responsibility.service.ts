// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { OrgScopedPrisma } from "../database/prisma.js";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { AppError } from "../utils/errors.js";
import { syncCache } from "./syncCache.service.js";
import type {
  CreateResponsibilityInput,
  UpdateResponsibilityInput,
} from "../validators/responsibility.validators.js";

const COLLECTION = "responsibilityDefinitions" as const;
const MAX_ROTATE_COUNT = 50;

type DefinitionRow = {
  id: string;
  orgId: string;
  label: string;
  icon: string;
  color: string;
  description: string | null;
  instructions: string | null;
  sortOrder: number;
  teamIds: string[];
  memberIds: string[];
  strategy: string;
  strategyConfig: unknown;
  assignmentRules: unknown;
  incompatibleDefinitionIds: string[];
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function serializeResponsibilityDefinition(row: DefinitionRow) {
  return {
    id: row.id,
    label: row.label,
    icon: row.icon,
    color: row.color,
    description: row.description,
    instructions: row.instructions,
    sortOrder: row.sortOrder,
    teamIds: row.teamIds ?? [],
    memberIds: row.memberIds ?? [],
    strategy: row.strategy,
    strategyConfig:
      row.strategyConfig && typeof row.strategyConfig === "object" ? row.strategyConfig : {},
    assignmentRules:
      row.assignmentRules && typeof row.assignmentRules === "object"
        ? row.assignmentRules
        : { version: 1, rules: [] },
    incompatibleDefinitionIds: row.incompatibleDefinitionIds ?? [],
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function assertUnchanged(current: { updatedAt: Date }, clientUpdatedAt: Date, locale: string) {
  if (current.updatedAt.getTime() !== clientUpdatedAt.getTime()) {
    throw AppError.conflict(t(locale, "conflict.responsibility"));
  }
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
}

function normalizeAvoidTogether(config: Record<string, unknown>) {
  const raw = config.avoidTogether;
  if (raw === undefined) return {};
  if (
    !Array.isArray(raw) ||
    raw.length > 100 ||
    raw.some(
      (pair) =>
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        typeof pair[0] !== "string" ||
        !pair[0].trim() ||
        typeof pair[1] !== "string" ||
        !pair[1].trim() ||
        pair[0] === pair[1],
    )
  ) {
    throw AppError.badRequest("strategyConfig.avoidTogether must contain distinct member pairs.", {
      field: "strategyConfig.avoidTogether",
    });
  }
  const seen = new Set<string>();
  const pairs = (raw as [string, string][]).filter(([left, right]) => {
    const key = [left, right].sort().join("\u0000");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { avoidTogether: pairs };
}

function normalizeStrategyConfig(strategy: string, config: unknown): Record<string, unknown> {
  if (!config || typeof config !== "object") return {};

  const rawConfig = config as Record<string, unknown>;
  if (strategy === "manual") return {};
  if (strategy === "all") return normalizeAvoidTogether(rawConfig);
  if (strategy === "fixed") {
    if (typeof rawConfig.memberId !== "string" || !rawConfig.memberId.trim()) {
      throw AppError.badRequest("strategyConfig.memberId is required for fixed assignment.", {
        field: "strategyConfig.memberId",
      });
    }
    return { memberId: rawConfig.memberId.trim() };
  }
  if (strategy === "periodRotate") {
    const { anchorDate, period, interval, sequence } = rawConfig;
    if (
      typeof anchorDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(anchorDate) ||
      !["week", "month", "days"].includes(String(period)) ||
      !Number.isInteger(interval) ||
      Number(interval) < 1 ||
      Number(interval) > 366 ||
      (sequence !== undefined &&
        (!Array.isArray(sequence) || sequence.some((value) => typeof value !== "string")))
    ) {
      throw AppError.badRequest("strategyConfig is invalid for period rotation.", {
        field: "strategyConfig",
      });
    }
    return {
      anchorDate,
      period,
      interval,
      ...(typeof rawConfig.skipUnavailable === "boolean"
        ? { skipUnavailable: rawConfig.skipUnavailable }
        : {}),
      ...(Array.isArray(sequence) ? { sequence: [...new Set(sequence as string[])] } : {}),
    };
  }
  if (strategy !== "rotate") return {};

  const raw = rawConfig.count;
  if (raw === undefined || raw === null || raw === "") return normalizeAvoidTogether(rawConfig);

  const count = Number(raw);
  if (!Number.isInteger(count) || count < 1 || count > MAX_ROTATE_COUNT) {
    throw AppError.badRequest(
      `strategyConfig.count must be an integer between 1 and ${MAX_ROTATE_COUNT}.`,
      { field: "strategyConfig.count" },
    );
  }
  return { count, ...normalizeAvoidTogether(rawConfig) };
}

export class ResponsibilityService {
  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly tenantId: string,
    private readonly locale: string = DEFAULT_LOCALE,
  ) {}

  async invalidateCache() {
    await syncCache.invalidate(this.tenantId, COLLECTION);
  }

  async list(includeArchived = false) {
    const responsibilities = await this.db.responsibilityDefinition.findMany({
      where: includeArchived ? {} : { archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return { responsibilities: responsibilities.map(serializeResponsibilityDefinition) };
  }

  async getById(id: string) {
    const row = await this.db.responsibilityDefinition.findUnique({ where: { id } });
    if (!row) {
      throw AppError.notFound(
        "RESPONSIBILITY_NOT_FOUND",
        t(this.locale, "responsibility.not_found"),
      );
    }
    return row;
  }

  async create(input: CreateResponsibilityInput) {
    const label = input.label.trim();
    const teamIds = uniqueIds(input.teamIds);
    const memberIds = uniqueIds(input.memberIds);
    const incompatibleDefinitionIds = uniqueIds(input.incompatibleDefinitionIds);

    await this.assertLabelAvailable(label);
    await this.assertPoolBelongsToOrganization(
      [...teamIds, ...this.ruleTeamIds(input.assignmentRules)],
      [
        ...memberIds,
        ...this.ruleMemberIds(input.assignmentRules),
        ...this.strategyMemberIds(input.strategy, input.strategyConfig),
      ],
    );

    const strategyConfig = normalizeStrategyConfig(input.strategy, input.strategyConfig);
    const highest = await this.db.responsibilityDefinition.aggregate({
      _max: { sortOrder: true },
    });
    const sortOrder = (highest._max.sortOrder ?? -1) + 1;
    const id = randomUUID();
    const partnerUpdates = await this.incompatibilityPartnerUpdates(
      id,
      [],
      incompatibleDefinitionIds,
    );

    const [created] = await this.db.$transaction([
      this.db.responsibilityDefinition.create({
        data: {
          id,
          orgId: this.tenantId,
          label,
          icon: input.icon,
          color: input.color,
          description: input.description ?? null,
          instructions: input.instructions ?? null,
          sortOrder,
          teamIds,
          memberIds,
          strategy: input.strategy,
          strategyConfig,
          assignmentRules: input.assignmentRules ?? { version: 1, rules: [] },
          incompatibleDefinitionIds,
        },
      }),
      ...partnerUpdates,
    ]);

    await this.invalidateCache();
    return serializeResponsibilityDefinition(created);
  }

  async update(id: string, updatedAt: Date, patch: UpdateResponsibilityInput) {
    const current = await this.getById(id);
    assertUnchanged(current, updatedAt, this.locale);

    const label = patch.label?.trim();
    const restoring = patch.archived === false && current.archivedAt !== null;
    const remainsActive =
      patch.archived === false || (patch.archived === undefined && !current.archivedAt);

    if (label && (remainsActive || restoring)) {
      await this.assertLabelAvailable(label, id);
    }

    const teamIds = patch.teamIds !== undefined ? uniqueIds(patch.teamIds) : undefined;
    const memberIds = patch.memberIds !== undefined ? uniqueIds(patch.memberIds) : undefined;
    const strategy = patch.strategy ?? current.strategy;
    let strategyConfig: Record<string, unknown> | undefined;
    if (patch.strategy !== undefined || patch.strategyConfig !== undefined) {
      strategyConfig = normalizeStrategyConfig(
        strategy,
        patch.strategyConfig ?? current.strategyConfig,
      );
    }
    const assignmentRules =
      patch.assignmentRules !== undefined ? patch.assignmentRules : current.assignmentRules;
    const nextIncompatibleDefinitionIds =
      patch.incompatibleDefinitionIds !== undefined
        ? uniqueIds(patch.incompatibleDefinitionIds)
        : undefined;
    if (nextIncompatibleDefinitionIds?.includes(id)) {
      throw AppError.badRequest("A responsibility cannot exclude itself.", {
        field: "incompatibleDefinitionIds",
      });
    }
    const nextTeamIds = teamIds ?? current.teamIds;
    const nextMemberIds = memberIds ?? current.memberIds;
    if (
      teamIds !== undefined ||
      memberIds !== undefined ||
      patch.assignmentRules !== undefined ||
      patch.strategy !== undefined ||
      patch.strategyConfig !== undefined
    ) {
      await this.assertPoolBelongsToOrganization(
        [...nextTeamIds, ...this.ruleTeamIds(assignmentRules)],
        [
          ...nextMemberIds,
          ...this.ruleMemberIds(assignmentRules),
          ...this.strategyMemberIds(strategy, strategyConfig ?? current.strategyConfig),
        ],
      );
    }

    const data: Record<string, unknown> = {};
    if (label !== undefined) data.label = label;
    if (patch.icon !== undefined) data.icon = patch.icon;
    if (patch.color !== undefined) data.color = patch.color;
    if (patch.description !== undefined) data.description = patch.description;
    if (patch.instructions !== undefined) data.instructions = patch.instructions;
    if (teamIds !== undefined) data.teamIds = teamIds;
    if (memberIds !== undefined) data.memberIds = memberIds;
    if (patch.strategy !== undefined) data.strategy = strategy;
    if (strategyConfig !== undefined) data.strategyConfig = strategyConfig;
    if (patch.assignmentRules !== undefined) data.assignmentRules = assignmentRules;
    if (nextIncompatibleDefinitionIds !== undefined) {
      data.incompatibleDefinitionIds = nextIncompatibleDefinitionIds;
    }
    if (patch.archived === true && !current.archivedAt) data.archivedAt = new Date();
    if (patch.archived === false) data.archivedAt = null;

    const [updated] = await this.db.$transaction([
      this.db.responsibilityDefinition.update({
        where: { id },
        data,
      }),
      ...(nextIncompatibleDefinitionIds !== undefined
        ? await this.incompatibilityPartnerUpdates(
            id,
            current.incompatibleDefinitionIds ?? [],
            nextIncompatibleDefinitionIds,
          )
        : []),
    ]);

    await this.invalidateCache();
    return serializeResponsibilityDefinition(updated);
  }

  async reorder(ids: string[]) {
    const unique = uniqueIds(ids);
    if (unique.length !== ids.length) {
      throw AppError.badRequest("The order contains duplicate ids.");
    }

    const rows = await this.db.responsibilityDefinition.findMany({
      where: { id: { in: unique } },
      select: { id: true, archivedAt: true },
    });
    if (rows.length !== unique.length) {
      throw AppError.badRequest("The order contains unknown responsibilities.");
    }
    if (rows.some((row) => row.archivedAt !== null)) {
      throw AppError.badRequest("Archived responsibilities cannot be reordered.");
    }

    await this.db.$transaction(
      unique.map((id, index) =>
        this.db.responsibilityDefinition.updateMany({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    await this.invalidateCache();
    return this.list(false);
  }

  async archive(id: string) {
    const current = await this.getById(id);
    const partnerUpdates = await this.incompatibilityPartnerUpdates(
      id,
      current.incompatibleDefinitionIds,
      [],
    );
    const [updated] = await this.db.$transaction([
      this.db.responsibilityDefinition.update({
        where: { id },
        data: { archivedAt: new Date(), incompatibleDefinitionIds: [] },
      }),
      ...partnerUpdates,
    ]);
    await this.invalidateCache();
    return serializeResponsibilityDefinition(updated);
  }

  private async incompatibilityPartnerUpdates(
    selfId: string,
    currentPartnerIds: string[],
    nextPartnerIds: string[],
  ): Promise<Array<ReturnType<OrgScopedPrisma["responsibilityDefinition"]["update"]>>> {
    const candidateIds = uniqueIds([...currentPartnerIds, ...nextPartnerIds]).filter(
      (partnerId) => partnerId !== selfId,
    );
    if (candidateIds.length === 0) return [];

    const partners = await this.db.responsibilityDefinition.findMany({
      where: { id: { in: candidateIds } },
      select: { id: true, incompatibleDefinitionIds: true },
    });
    const found = new Set(partners.map((partner) => partner.id));
    const missing = candidateIds.filter((partnerId) => !found.has(partnerId));
    if (missing.length > 0) {
      throw AppError.badRequest(
        "One or more responsibilities do not belong to this organization.",
        { field: "incompatibleDefinitionIds", missing },
      );
    }

    const next = new Set(nextPartnerIds);
    const updates: Array<ReturnType<OrgScopedPrisma["responsibilityDefinition"]["update"]>> = [];
    for (const partner of partners) {
      const shouldLink = next.has(partner.id);
      if (shouldLink === partner.incompatibleDefinitionIds.includes(selfId)) continue;
      updates.push(
        this.db.responsibilityDefinition.update({
          where: { id: partner.id },
          data: {
            incompatibleDefinitionIds: shouldLink
              ? uniqueIds([...partner.incompatibleDefinitionIds, selfId])
              : partner.incompatibleDefinitionIds.filter((partnerId) => partnerId !== selfId),
          },
        }),
      );
    }
    return updates;
  }

  private async assertLabelAvailable(label: string, excludeId?: string) {
    const existing = await this.db.responsibilityDefinition.findFirst({
      where: {
        archivedAt: null,
        label: { equals: label, mode: "insensitive" },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (existing) {
      throw AppError.badRequest("A responsibility with this name already exists.", {
        field: "label",
      });
    }
  }

  private async assertPoolBelongsToOrganization(teamIds: string[], memberIds: string[]) {
    if (teamIds.length > 0) {
      const teams = await this.db.team.findMany({
        where: { id: { in: teamIds }, organizationId: this.tenantId },
        select: { id: true },
      });
      const found = new Set(teams.map((team) => team.id));
      const missing = teamIds.filter((id) => !found.has(id));
      if (missing.length > 0) {
        throw AppError.badRequest("One or more teams do not belong to this organization.", {
          field: "teamIds",
          missing,
        });
      }
    }

    if (memberIds.length > 0) {
      const members = await this.db.member.findMany({
        where: { id: { in: memberIds }, organizationId: this.tenantId },
        select: { id: true },
      });
      const found = new Set(members.map((member) => member.id));
      const missing = memberIds.filter((id) => !found.has(id));
      if (missing.length > 0) {
        throw AppError.badRequest("One or more members do not belong to this organization.", {
          field: "memberIds",
          missing,
        });
      }
    }
  }

  private ruleTeamIds(ruleSet: unknown): string[] {
    if (!ruleSet || typeof ruleSet !== "object" || !("rules" in ruleSet)) return [];
    const rules = (ruleSet as { rules?: Array<{ pool?: { teamIds?: string[] } }> }).rules ?? [];
    return rules.flatMap((rule) => rule.pool?.teamIds ?? []);
  }

  private ruleMemberIds(ruleSet: unknown): string[] {
    if (!ruleSet || typeof ruleSet !== "object" || !("rules" in ruleSet)) return [];
    const rules =
      (
        ruleSet as {
          rules?: Array<{
            pool?: { memberIds?: string[] };
            strategy?: string;
            strategyConfig?: {
              memberId?: string;
              sequence?: string[];
              avoidTogether?: string[][];
            };
          }>;
        }
      ).rules ?? [];
    return rules.flatMap((rule) => [
      ...(rule.pool?.memberIds ?? []),
      ...(rule.strategy === "fixed" && rule.strategyConfig?.memberId
        ? [rule.strategyConfig.memberId]
        : []),
      ...(rule.strategy === "periodRotate" ? (rule.strategyConfig?.sequence ?? []) : []),
      ...(rule.strategy === "rotate" || rule.strategy === "all"
        ? (rule.strategyConfig?.avoidTogether ?? []).flat()
        : []),
    ]);
  }

  private strategyMemberIds(strategy: string, config: unknown): string[] {
    if (!config || typeof config !== "object") return [];
    const raw = config as { memberId?: unknown; avoidTogether?: unknown };
    return [
      ...(strategy === "fixed" && typeof raw.memberId === "string" ? [raw.memberId] : []),
      ...(strategy === "all" || strategy === "rotate"
        ? Array.isArray(raw.avoidTogether)
          ? raw.avoidTogether.flatMap((pair) =>
              Array.isArray(pair) ? pair.filter((id): id is string => typeof id === "string") : [],
            )
          : []
        : []),
    ];
  }
}
