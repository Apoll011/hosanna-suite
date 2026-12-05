// SPDX-License-Identifier: AGPL-3.0-only
import type { OrgScopedPrisma } from "../database/prisma.js";
import { prisma } from "../database/prisma.js";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { AppError } from "../utils/errors.js";
import { syncCache } from "./syncCache.service.js";
import { blockoutOccursInRange } from "../lib/availability.js";
import type {
  AvailabilitySettingsInput,
  CreateAvailabilityBlockoutInput,
  UpdateAvailabilityBlockoutInput,
} from "../validators/availability.validators.js";

const COLLECTION = "availabilityBlockouts" as const;

type BlockoutRow = {
  id: string;
  orgId: string;
  memberId: string;
  recurrence: string;
  recurrenceConfig: unknown;
  startDate: string;
  endDate: string;
  reason: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type SettingsRow = {
  orgId: string;
  memberId: string;
  conflictBehavior: string;
  conflictNotifications: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export function serializeAvailabilityBlockout(row: BlockoutRow) {
  return {
    id: row.id,
    memberId: row.memberId,
    recurrence: row.recurrence,
    recurrenceConfig:
      row.recurrenceConfig && typeof row.recurrenceConfig === "object" ? row.recurrenceConfig : {},
    startDate: row.startDate,
    endDate: row.endDate,
    reason: row.reason,
    createdById: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function serializeAvailabilitySettings(row: SettingsRow) {
  return {
    memberId: row.memberId,
    conflictBehavior: row.conflictBehavior,
    conflictNotifications: row.conflictNotifications,
    updatedAt: row.updatedAt,
  };
}

export class AvailabilityService {
  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly tenantId: string,
    private readonly userId: string,
    private readonly locale: string = DEFAULT_LOCALE,
  ) {}

  async invalidateCache() {
    await syncCache.invalidate(this.tenantId, COLLECTION);
  }

  async selfMemberId(): Promise<string> {
    const member = await prisma.member.findUnique({
      where: {
        organizationId_userId: { organizationId: this.tenantId, userId: this.userId },
      },
      select: { id: true },
    });
    if (!member) {
      throw AppError.forbidden(t(this.locale, "availability.not_a_member"));
    }
    return member.id;
  }

  async resolveMemberId(memberId?: string): Promise<string> {
    const self = await this.selfMemberId();
    if (!memberId || memberId === self) return self;

    const member = await this.db.member.findFirst({
      where: { id: memberId, organizationId: this.tenantId },
      select: { id: true },
    });
    if (!member) {
      throw AppError.notFound(
        "AVAILABILITY_MEMBER_NOT_FOUND",
        t(this.locale, "availability.member_not_found"),
      );
    }
    return member.id;
  }

  async assertMemberInOrganization(memberId: string) {
    const member = await this.db.member.findFirst({
      where: { id: memberId, organizationId: this.tenantId },
      select: { id: true },
    });
    if (!member) {
      throw AppError.notFound(
        "AVAILABILITY_MEMBER_NOT_FOUND",
        t(this.locale, "availability.member_not_found"),
      );
    }
  }

  async list(input: { memberId?: string; from?: string; to?: string }) {
    const where = { deleted: false, ...(input.memberId ? { memberId: input.memberId } : {}) };
    const rows = await this.db.availabilityBlockout.findMany({
      where,
      orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
    });

    const filtered =
      input.from && input.to
        ? rows.filter((row) => blockoutOccursInRange(row, input.from!, input.to!))
        : rows;

    return { blockouts: filtered.map(serializeAvailabilityBlockout) };
  }

  async getById(id: string) {
    const row = await this.db.availabilityBlockout.findFirst({ where: { id, deleted: false } });
    if (!row) {
      throw AppError.notFound(
        "AVAILABILITY_BLOCKOUT_NOT_FOUND",
        t(this.locale, "availability.not_found"),
      );
    }
    return row;
  }

  async create(input: CreateAvailabilityBlockoutInput) {
    const memberId = await this.resolveMemberId(input.memberId);
    await this.assertMemberInOrganization(memberId);

    const created = await this.db.availabilityBlockout.create({
      data: {
        orgId: this.tenantId,
        memberId,
        startDate: input.startDate,
        endDate: input.endDate,
        recurrence: input.recurrence,
        recurrenceConfig: input.recurrenceConfig,
        reason: input.reason?.trim() || null,
        createdById: this.userId,
      },
    });

    await this.invalidateCache();
    return serializeAvailabilityBlockout(created);
  }

  async update(
    id: string,
    updatedAt: Date,
    patch: UpdateAvailabilityBlockoutInput,
    access: { memberId: string; canManage: boolean },
  ) {
    const current = await this.getById(id);
    this.assertRowAccess(current.memberId, access);
    if (current.updatedAt.getTime() !== updatedAt.getTime()) {
      throw AppError.conflict(t(this.locale, "conflict.availability"));
    }

    const startDate = patch.startDate ?? current.startDate;
    const endDate = patch.endDate ?? current.endDate;
    const recurrence = patch.recurrence ?? current.recurrence;
    const recurrenceConfig =
      patch.recurrenceConfig ??
      (current.recurrenceConfig && typeof current.recurrenceConfig === "object"
        ? (current.recurrenceConfig as Record<string, unknown>)
        : {});

    if (endDate < startDate) {
      throw AppError.badRequest(t(this.locale, "availability.invalid_range"), {
        field: "endDate",
      });
    }

    const updated = await this.db.availabilityBlockout.update({
      where: { id },
      data: {
        ...(patch.startDate !== undefined ? { startDate } : {}),
        ...(patch.endDate !== undefined ? { endDate } : {}),
        ...(patch.recurrence !== undefined ? { recurrence } : {}),
        ...(patch.recurrenceConfig !== undefined ? { recurrenceConfig } : {}),
        ...(patch.reason !== undefined ? { reason: patch.reason?.trim() || null } : {}),
      },
    });

    await this.invalidateCache();
    return serializeAvailabilityBlockout(updated);
  }

  async delete(id: string, access: { memberId: string; canManage: boolean }) {
    const current = await this.getById(id);
    this.assertRowAccess(current.memberId, access);
    const purgeAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await this.db.availabilityBlockout.update({
      where: { id },
      data: { deleted: true, purgeAt },
    });
    await this.invalidateCache();
    return { id: current.id, deleted: true, purgeAt: purgeAt.toISOString() };
  }

  private assertRowAccess(memberId: string, access: { memberId: string; canManage: boolean }) {
    if (memberId === access.memberId || access.canManage) return;
    throw AppError.forbidden(t(this.locale, "availability.forbidden"));
  }

  async getSettings(memberId?: string) {
    const resolved = await this.resolveMemberId(memberId);
    const row = await this.db.availabilitySettings.findUnique({
      where: { orgId_memberId: { orgId: this.tenantId, memberId: resolved } },
    });
    if (!row) {
      return {
        memberId: resolved,
        conflictBehavior: "warn" as const,
        conflictNotifications: true,
        updatedAt: null,
      };
    }
    return serializeAvailabilitySettings(row);
  }

  async updateSettings(input: AvailabilitySettingsInput) {
    const memberId = await this.resolveMemberId(input.memberId);
    await this.assertMemberInOrganization(memberId);

    const row = await this.db.availabilitySettings.upsert({
      where: { orgId_memberId: { orgId: this.tenantId, memberId } },
      create: {
        orgId: this.tenantId,
        memberId,
        conflictBehavior: input.conflictBehavior ?? "warn",
        conflictNotifications: input.conflictNotifications ?? true,
      },
      update: {
        ...(input.conflictBehavior !== undefined
          ? { conflictBehavior: input.conflictBehavior }
          : {}),
        ...(input.conflictNotifications !== undefined
          ? { conflictNotifications: input.conflictNotifications }
          : {}),
      },
    });

    return serializeAvailabilitySettings(row);
  }
}
