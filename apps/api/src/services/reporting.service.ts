// SPDX-License-Identifier: AGPL-3.0-only
import { v4 as uuid } from "uuid";
import { prisma, type OrgScopedPrisma } from "../database/prisma.js";
import {
  buildCcliReport,
  CATEGORY_ORDER,
  currentMonthKey,
  isUsageCategory,
  monthPeriod,
  reportContentHash,
  reportToCsv,
  resolvePeriod,
  resolveSongCcli,
  SERVICE_CONFIRMABLE_CATEGORIES,
  usageKeyForService,
  type ReportPeriod,
  type ServiceInput,
  type SongInput,
  type UsageCategory,
  type UsageRecordInput,
} from "../lib/ccliReporting.js";
import { parseServiceDate, toServiceDateKey } from "../utils/serviceDate.js";
import { AppError } from "../utils/errors.js";
import type { z } from "zod";
import type {
  createManualUsageSchema,
  reportingSettingsSchema,
  updateManualUsageSchema,
} from "../validators/reporting.validators.js";

type SettingsInput = z.infer<typeof reportingSettingsSchema>;
type ManualUsageInput = z.infer<typeof createManualUsageSchema>;
type ManualUsagePatch = z.infer<typeof updateManualUsageSchema>;

interface ReportingSettings {
  territory: string;
  timezone: string;
  enabledCategories: UsageCategory[];
  ccliAccountReference: string | null;
  persisted: boolean;
}

const DEFAULT_TERRITORY = "PT";
const DEFAULT_TIMEZONE = "Europe/Lisbon";

function readOrgDefaults(metadata: string | null): {
  territory: string;
  timezone: string;
} {
  try {
    const parsed = metadata ? (JSON.parse(metadata) as Record<string, unknown>) : undefined;
    const settings = parsed?.settings as Record<string, unknown> | undefined;
    const general = settings?.general as Record<string, unknown> | undefined;
    const locale = typeof general?.locale === "string" ? general.locale : "";
    const timezone =
      typeof general?.timezone === "string" && general.timezone
        ? general.timezone
        : DEFAULT_TIMEZONE;
    const region = locale.split("-").pop();
    return {
      territory: region && /^[A-Za-z]{2}$/.test(region) ? region.toUpperCase() : DEFAULT_TERRITORY,
      timezone,
    };
  } catch {
    return { territory: DEFAULT_TERRITORY, timezone: DEFAULT_TIMEZONE };
  }
}

function serializeSettings(settings: ReportingSettings) {
  return {
    territory: settings.territory,
    timezone: settings.timezone,
    enabledCategories: settings.enabledCategories,
    ccliAccountReference: settings.ccliAccountReference,
    persisted: settings.persisted,
    serviceConfirmableCategories: [...SERVICE_CONFIRMABLE_CATEGORIES],
  };
}

export class ReportingService {
  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly tenantId: string,
    private readonly actorId: string,
  ) {}

  async getSettings(): Promise<ReportingSettings> {
    const row = await this.db.organizationReportingSettings.findUnique({
      where: { orgId: this.tenantId },
    });
    if (row) {
      return {
        territory: row.territory,
        timezone: row.timezone,
        enabledCategories: row.enabledCategories.filter(isUsageCategory),
        ccliAccountReference: row.ccliAccountReference,
        persisted: true,
      };
    }

    const org = await prisma.organization.findUnique({
      where: { id: this.tenantId },
      select: { metadata: true },
    });
    const defaults = readOrgDefaults(org?.metadata ?? null);
    return {
      ...defaults,
      enabledCategories: ["church_copyright"],
      ccliAccountReference: null,
      persisted: false,
    };
  }

  async settingsResponse() {
    return serializeSettings(await this.getSettings());
  }

  async updateSettings(input: SettingsInput) {
    const enabled = [...new Set(input.enabledCategories)];
    const row = await this.db.organizationReportingSettings.upsert({
      where: { orgId: this.tenantId },
      create: {
        orgId: this.tenantId,
        territory: input.territory,
        timezone: input.timezone,
        enabledCategories: enabled,
        ccliAccountReference: input.ccliAccountReference ?? null,
      },
      update: {
        territory: input.territory,
        timezone: input.timezone,
        enabledCategories: enabled,
        ccliAccountReference: input.ccliAccountReference ?? null,
      },
    });
    return serializeSettings({
      territory: row.territory,
      timezone: row.timezone,
      enabledCategories: row.enabledCategories.filter(isUsageCategory),
      ccliAccountReference: row.ccliAccountReference,
      persisted: true,
    });
  }

  resolveCategories(
    raw: string | undefined,
    enabled: UsageCategory[],
    explicit?: UsageCategory[],
  ): UsageCategory[] {
    const requested = explicit
      ? [...new Set(explicit)]
      : raw
        ? [
            ...new Set(
              raw
                .split(",")
                .map((value) => value.trim())
                .filter(Boolean),
            ),
          ]
        : [...enabled];

    if (requested.length === 0) return [...enabled];
    const invalid = requested.filter((value) => !isUsageCategory(value));
    if (invalid.length > 0) {
      throw AppError.badRequest(`Unknown usage category: ${invalid.join(", ")}`);
    }
    const disallowed = requested.filter(
      (value) => isUsageCategory(value) && !enabled.includes(value),
    );
    if (disallowed.length > 0) {
      throw AppError.badRequest(
        `Usage categories are not enabled for this organization: ${disallowed.join(", ")}`,
      );
    }
    return (requested as UsageCategory[]).sort(
      (a, b) => CATEGORY_ORDER.indexOf(a) - CATEGORY_ORDER.indexOf(b),
    );
  }

  async buildReport(period: ReportPeriod, categories: UsageCategory[]) {
    const settings = await this.getSettings();
    let resolved;
    try {
      resolved = resolvePeriod(period, settings.timezone);
    } catch (error) {
      throw AppError.badRequest((error as Error).message);
    }

    const [records, services] = await Promise.all([
      this.db.songUsageRecord.findMany({
        where: {
          occurredOn: { gte: resolved.fromDate, lt: resolved.toExclusive },
          usageCategory: { in: categories },
        },
        orderBy: [{ occurredOn: "asc" }, { createdAt: "asc" }],
      }),
      this.db.service.findMany({
        where: {
          date: { gte: resolved.fromDate, lt: resolved.toExclusive },
        },
        orderBy: [{ date: "asc" }, { name: "asc" }],
      }),
    ]);

    const songIds = new Set<string>();
    for (const record of records) {
      if (record.songId) songIds.add(record.songId);
    }
    for (const service of services) {
      const elements = Array.isArray(service.elements) ? service.elements : [];
      for (const element of elements) {
        if (
          element &&
          typeof element === "object" &&
          (element as { type?: string }).type === "song" &&
          typeof (element as { songId?: string }).songId === "string"
        ) {
          songIds.add((element as { songId: string }).songId);
        }
      }
    }

    const songs = songIds.size
      ? await this.db.song.findMany({ where: { id: { in: [...songIds] } } })
      : [];

    const songInputs: SongInput[] = songs.map((song) => ({
      id: song.id,
      title: song.title,
      artist: song.artist,
      ccliSongNumber: song.ccliSongNumber,
      content: song.content,
      deleted: song.deleted,
    }));

    const recordInputs: UsageRecordInput[] = records.map((record) => ({
      id: record.id,
      serviceId: record.serviceId,
      serviceElementId: record.serviceElementId,
      songId: record.songId,
      usageCategory: record.usageCategory,
      occurredOn: record.occurredOn,
      quantity: record.quantity,
      songTitle: record.songTitle,
      songAuthors: record.songAuthors,
      ccliSongNumber: record.ccliSongNumber,
      source: record.source,
      reference: record.reference,
      notes: record.notes,
    }));

    const serviceInputs: ServiceInput[] = services.map((service) => ({
      id: service.id,
      name: service.name,
      date: service.date,
      draft: service.draft,
      archived: service.archived,
      deleted: service.deleted,
      elements: Array.isArray(service.elements)
        ? (service.elements as ServiceInput["elements"])
        : [],
    }));

    return buildCcliReport({
      period: resolved,
      timezone: settings.timezone,
      territory: settings.territory,
      categories,
      records: recordInputs,
      services: serviceInputs,
      songs: songInputs,
    });
  }

  async getReport(input: {
    from?: string;
    to?: string;
    month?: string;
    categories?: string;
    explicitCategories?: UsageCategory[];
  }) {
    const settings = await this.getSettings();
    const period = input.month ? monthPeriod(input.month) : { from: input.from!, to: input.to! };
    const categories = this.resolveCategories(
      input.categories,
      settings.enabledCategories,
      input.explicitCategories,
    );
    const report = await this.buildReport(period, categories);
    return {
      report,
      generatedAt: new Date().toISOString(),
      currentMonth: currentMonthKey(settings.timezone),
    };
  }

  async listUsage(status: "all" | "manual" | "confirmed", period?: ReportPeriod) {
    const settings = await this.getSettings();
    let dateFilter = {};
    if (period) {
      const resolved = resolvePeriod(period, settings.timezone);
      dateFilter = { occurredOn: { gte: resolved.fromDate, lt: resolved.toExclusive } };
    }
    return this.db.songUsageRecord.findMany({
      where: {
        ...dateFilter,
        ...(status === "all"
          ? {}
          : { source: status === "manual" ? "manual" : "confirmed_service" }),
      },
      orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
    });
  }

  private async loadSong(songId: string) {
    const song = await this.db.song.findUnique({ where: { id: songId } });
    if (!song || song.deleted) throw AppError.notFound("SONG_NOT_FOUND", "Song not found.");
    return song;
  }

  async createManualUsage(input: ManualUsageInput) {
    const song = input.songId ? await this.loadSong(input.songId) : null;
    const songTitle = song?.title ?? input.songTitle;
    if (!songTitle) throw AppError.badRequest("Provide songId or songTitle.");

    const occurredOn = parseServiceDate(input.occurredOn);
    return this.db.songUsageRecord.create({
      data: {
        id: uuid(),
        orgId: this.tenantId,
        serviceId: null,
        serviceElementId: null,
        songId: song?.id ?? null,
        usageCategory: input.usageCategory,
        occurredOn,
        quantity: input.quantity,
        songTitle,
        songAuthors: input.songAuthors ?? song?.artist ?? null,
        ccliSongNumber: input.ccliSongNumber ?? (song ? resolveSongCcli(song) : null),
        source: "manual",
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        idempotencyKey: `manual:${uuid()}`,
        createdById: this.actorId,
      },
    });
  }

  async updateManualUsage(id: string, patch: ManualUsagePatch) {
    const current = await this.db.songUsageRecord.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("USAGE_NOT_FOUND", "Usage record not found.");
    if (current.source !== "manual") {
      throw AppError.badRequest(
        "Confirmed service usage is derived from the service plan. Edit the plan and confirm it again.",
      );
    }

    return this.db.songUsageRecord.update({
      where: { id },
      data: {
        usageCategory: patch.usageCategory ?? undefined,
        occurredOn: patch.occurredOn ? parseServiceDate(patch.occurredOn) : undefined,
        quantity: patch.quantity ?? undefined,
        songTitle: patch.songTitle ?? undefined,
        songAuthors: patch.songAuthors === undefined ? undefined : patch.songAuthors,
        ccliSongNumber: patch.ccliSongNumber === undefined ? undefined : patch.ccliSongNumber,
        reference: patch.reference === undefined ? undefined : patch.reference,
        notes: patch.notes === undefined ? undefined : patch.notes,
      },
    });
  }

  async deleteManualUsage(id: string) {
    const current = await this.db.songUsageRecord.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("USAGE_NOT_FOUND", "Usage record not found.");
    if (current.source !== "manual") {
      throw AppError.badRequest(
        "Remove confirmed usage through the service confirmation endpoint.",
      );
    }
    await this.db.songUsageRecord.delete({ where: { id } });
    return { id, deleted: true };
  }

  async confirmService(serviceId: string, categories: UsageCategory[]) {
    const service = await this.db.service.findUnique({ where: { id: serviceId } });
    if (!service || service.deleted) {
      throw AppError.notFound("SERVICE_NOT_FOUND", "Service not found.");
    }
    if (service.draft) {
      throw AppError.badRequest("Publish the service before confirming its song usage.");
    }

    const selected = [...new Set(categories)];
    const invalid = selected.filter(
      (category) => !SERVICE_CONFIRMABLE_CATEGORIES.includes(category),
    );
    if (invalid.length > 0) {
      throw AppError.badRequest(
        `These categories need manual usage details and cannot be confirmed from a setlist: ${invalid.join(", ")}`,
      );
    }

    const date = toServiceDateKey(service.date);
    const occurredOn = parseServiceDate(date);
    const elements = (Array.isArray(service.elements) ? service.elements : []).filter(
      (element): element is { id?: string; type?: string; songId?: string; title?: string } =>
        Boolean(element) && typeof element === "object",
    );
    const songIds = [
      ...new Set(
        elements
          .filter((element) => element.type === "song" && element.songId)
          .map((element) => element.songId!),
      ),
    ];
    const songs = songIds.length
      ? await this.db.song.findMany({ where: { id: { in: songIds } } })
      : [];
    const songById = new Map(songs.map((song) => [song.id, song]));

    const expectedKeys = new Set<string>();
    let createdOrUpdated = 0;

    for (const element of elements) {
      if (element.type !== "song" || !element.songId) continue;
      const song = songById.get(element.songId);
      const elementId = element.id ?? `song:${element.songId}`;
      const snapshot = {
        serviceId: service.id,
        serviceElementId: element.id ?? null,
        songId: song?.id ?? element.songId,
        occurredOn,
        quantity: 1,
        songTitle: song?.title ?? element.title ?? "Unknown song",
        songAuthors: song?.artist ?? null,
        ccliSongNumber: song ? resolveSongCcli(song) : null,
        source: "confirmed_service",
        reference: `${service.name} (${date})`,
      };

      for (const category of selected) {
        const key = usageKeyForService(service.id, elementId, category);
        expectedKeys.add(key);
        await this.db.songUsageRecord.upsert({
          where: { idempotencyKey: key },
          create: {
            id: uuid(),
            orgId: this.tenantId,
            usageCategory: category,
            idempotencyKey: key,
            createdById: this.actorId,
            ...snapshot,
          },
          update: {
            ...snapshot,
            usageCategory: category,
          },
        });
        createdOrUpdated += 1;
      }
    }

    const existing = await this.db.songUsageRecord.findMany({
      where: { serviceId: service.id, source: "confirmed_service" },
    });
    const stale = existing.filter(
      (record) =>
        selected.includes(record.usageCategory as UsageCategory) &&
        !expectedKeys.has(record.idempotencyKey),
    );
    if (stale.length > 0) {
      await this.db.songUsageRecord.deleteMany({
        where: { id: { in: stale.map((record) => record.id) } },
      });
    }

    return {
      serviceId: service.id,
      categories: selected,
      confirmedRecords: createdOrUpdated,
      removedRecords: stale.length,
    };
  }

  async unconfirmService(serviceId: string) {
    const service = await this.db.service.findUnique({ where: { id: serviceId } });
    if (!service || service.deleted) {
      throw AppError.notFound("SERVICE_NOT_FOUND", "Service not found.");
    }
    const result = await this.db.songUsageRecord.deleteMany({
      where: { serviceId, source: "confirmed_service" },
    });
    return { serviceId, deleted: result.count };
  }

  async exportReport(input: { period: ReportPeriod; categories: UsageCategory[] }) {
    const report = await this.buildReport(input.period, input.categories);
    if (report.rows.length === 0) {
      throw AppError.badRequest(
        "No confirmed usage records were found for this period. Confirm service usage or add manual usage first.",
      );
    }

    const organization = await prisma.organization.findUnique({
      where: { id: this.tenantId },
      select: { id: true, name: true },
    });
    if (!organization) throw AppError.notFound("ORG_NOT_FOUND", "Organization not found.");

    const contentHash = reportContentHash(report);
    const csv = reportToCsv(report, {
      organizationId: organization.id,
      organizationName: organization.name,
    });

    const batch = await this.db.ccliReportBatch.create({
      data: {
        id: uuid(),
        orgId: this.tenantId,
        periodStart: parseServiceDate(report.period.from),
        periodEnd: parseServiceDate(report.period.to),
        timezone: report.timezone,
        territory: report.territory,
        categories: report.categories,
        format: "csv",
        rowCount: report.totals.rowCount,
        totalQuantity: report.totals.totalQuantity,
        contentHash,
        snapshot: {
          period: report.period,
          timezone: report.timezone,
          territory: report.territory,
          categories: report.categories,
          rows: report.rows,
          totals: report.totals,
          issues: report.issues,
        },
        status: "exported",
        generatedById: this.actorId,
      },
    });

    return { csv, batch, report };
  }

  async listExports() {
    return this.db.ccliReportBatch.findMany({
      orderBy: { generatedAt: "desc" },
      select: {
        id: true,
        periodStart: true,
        periodEnd: true,
        timezone: true,
        territory: true,
        categories: true,
        format: true,
        rowCount: true,
        totalQuantity: true,
        contentHash: true,
        status: true,
        generatedAt: true,
      },
    });
  }
}
