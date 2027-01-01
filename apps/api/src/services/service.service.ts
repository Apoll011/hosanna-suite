// SPDX-License-Identifier: AGPL-3.0-only
import { v4 as uuid } from "uuid";
import type { OrgScopedPrisma } from "../database/prisma.js";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { ServiceRepository, ServiceWithSongs } from "../repositories/service.repository.js";
import { SongRepository } from "../repositories/song.repository.js";
import { AppError } from "../utils/errors.js";
import { parseServiceDate, toServiceDateKey } from "../utils/serviceDate.js";
import { syncCache } from "./syncCache.service.js";

function assertUnchanged(current: { updatedAt: Date }, clientUpdatedAt: Date, locale: string) {
  if (current.updatedAt.getTime() !== clientUpdatedAt.getTime()) {
    throw AppError.conflict(t(locale, "conflict.service"));
  }
}

function serialize(service: NonNullable<ServiceWithSongs>) {
  return {
    id: service.id,
    name: service.name,
    date: toServiceDateKey(service.date),
    notes: service.notes ?? "",
    elements: service.elements ?? [],
    archived: Boolean(service.archived),
    draft: Boolean(service.draft),
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

/** MCP/get: same as serialize plus element count. */
function serializeForMcp(service: NonNullable<ServiceWithSongs>) {
  return {
    ...serialize(service),
    elementCount: Array.isArray(service.elements) ? service.elements.length : 0,
  };
}

/** List/search rows — metadata only (no element bodies). */
function serializeListRow(service: NonNullable<ServiceWithSongs>) {
  const elements = Array.isArray(service.elements) ? service.elements : [];
  const hasSongs = elements.some(
    (el) =>
      el &&
      typeof el === "object" &&
      (el as { type?: string }).type === "song" &&
      Boolean((el as { songId?: string }).songId),
  );
  return {
    id: service.id,
    name: service.name,
    date: toServiceDateKey(service.date),
    notes: service.notes ?? "",
    archived: Boolean(service.archived),
    draft: Boolean(service.draft),
    elementCount: elements.length,
    hasSongs,
    updatedAt: service.updatedAt,
    createdAt: service.createdAt,
  };
}

export class ServiceService {
  private serviceRepo: ServiceRepository;
  private songRepo: SongRepository;

  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly tenantId: string,
    private readonly locale: string = DEFAULT_LOCALE,
  ) {
    this.serviceRepo = new ServiceRepository(db);
    this.songRepo = new SongRepository(db);
  }

  async invalidateCache() {
    await syncCache.invalidate(this.tenantId, "services");
  }

  async list(body: {
    archived?: boolean;
    includeArchived?: boolean;
    metadataOnly: true;
  }): Promise<ReturnType<typeof serializeListRow>[]>;
  async list(body?: {
    archived?: boolean;
    includeArchived?: boolean;
    metadataOnly?: false;
  }): Promise<ReturnType<typeof serialize>[]>;
  async list(body: {
    archived?: boolean;
    includeArchived?: boolean;
    metadataOnly?: boolean;
  }): Promise<ReturnType<typeof serialize>[] | ReturnType<typeof serializeListRow>[]>;
  async list(
    body: {
      archived?: boolean;
      includeArchived?: boolean;
      /** When true, omit element bodies (MCP search). Studio API keeps full rows. */
      metadataOnly?: boolean;
    } = {},
  ): Promise<ReturnType<typeof serialize>[] | ReturnType<typeof serializeListRow>[]> {
    const mode: boolean | "all" = body.includeArchived ? "all" : (body.archived ?? false);
    const services = await this.serviceRepo.findAll(mode);
    if (body.metadataOnly) {
      return services.map(serializeListRow);
    }
    return services.map(serialize);
  }

  async getById(id: string) {
    const service = await this.serviceRepo.findById(id);
    if (!service || service.deleted)
      throw AppError.notFound("SERVICE_NOT_FOUND", t(this.locale, "service.not_found"));
    return service;
  }

  async getByIdSerialized(id: string) {
    return serialize(await this.getById(id));
  }

  /** MCP-facing get — date normalized to YYYY-MM-DD. */
  async getByIdForMcp(id: string) {
    return serializeForMcp(await this.getById(id));
  }

  async create(input: {
    name: string;
    date: Date | string;
    notes?: string;
    elements?: any;
    draft?: boolean;
  }) {
    let date: Date;
    try {
      date = parseServiceDate(input.date);
    } catch {
      throw AppError.badRequest("Invalid service date. Expected YYYY-MM-DD.");
    }

    const created = await this.serviceRepo.create({
      id: uuid(),
      name: input.name,
      date,
      notes: input.notes ?? "",
      elements: input.elements ?? [],
      draft: input.draft ?? true,
    });
    await this.invalidateCache();
    return serialize(created!);
  }

  async update(
    id: string,
    updatedAt: Date,
    patch: {
      name?: string;
      date?: Date | string;
      notes?: string;
      elements?: any;
      archived?: boolean;
      draft?: boolean;
    },
  ) {
    const current = await this.getById(id);
    assertUnchanged(current, updatedAt, this.locale);

    let date: Date | undefined;
    if (patch.date !== undefined) {
      try {
        date = parseServiceDate(patch.date);
      } catch {
        throw AppError.badRequest("Invalid service date. Expected YYYY-MM-DD.");
      }
    }

    await this.serviceRepo.update(id, {
      name: patch.name ?? undefined,
      date,
      notes: patch.notes ?? undefined,
      archived: patch.archived ?? undefined,
      draft: patch.draft ?? undefined,
      elements: patch.elements !== undefined ? patch.elements : undefined,
    });

    await this.invalidateCache();

    return serialize((await this.getById(id))!);
  }

  async delete(id: string) {
    await this.getById(id);
    const purgeAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await this.db.$transaction(async (tx) => {
      await tx.service.update({ where: { id }, data: { deleted: true, purgeAt } });
      await tx.agendaEvent.updateMany({
        where: { linkedServiceId: id, deleted: false },
        data: { deleted: true, purgeAt },
      });
    });
    await Promise.all([
      syncCache.invalidate(this.tenantId, "services"),
      syncCache.invalidate(this.tenantId, "agendaEvents"),
    ]);
  }

  async restore(id: string) {
    const service = await this.serviceRepo.findById(id);
    if (!service || !service.deleted)
      throw AppError.notFound("SERVICE_NOT_FOUND", t(this.locale, "service.not_found"));
    await this.serviceRepo.update(id, { deleted: false, purgeAt: null });
    await this.invalidateCache();
    return serialize((await this.serviceRepo.findById(id))!);
  }

  async listTrashed() {
    const services = await this.serviceRepo.findTrashed();
    return services.map(serialize);
  }

  async updateElements(id: string, updatedAt: Date, elements: any) {
    const current = await this.getById(id);
    assertUnchanged(current, updatedAt, this.locale);
    const updated = await this.serviceRepo.update(id, { elements });
    await this.invalidateCache();

    return serialize(updated!);
  }
}
