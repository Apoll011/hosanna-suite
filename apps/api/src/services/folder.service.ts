// SPDX-License-Identifier: AGPL-3.0-only
import { v4 as uuid } from "uuid";
import type { OrgScopedPrisma, OrgScopedTx } from "../database/prisma.js";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { FolderRepository } from "../repositories/folder.repository.js";
import { SongRepository } from "../repositories/song.repository.js";
import { AppError } from "../utils/errors.js";
import { notifyOrg } from "../utils/notify.js";
import { validateFolderParentAssignment } from "./folderHierarchy.js";
import { syncCache } from "./syncCache.service.js";

function assertUnchanged(current: { updatedAt: Date }, clientUpdatedAt: Date, locale: string) {
  if (current.updatedAt.getTime() !== clientUpdatedAt.getTime()) {
    throw AppError.conflict(t(locale, "conflict.folder"));
  }
}

export class FolderService {
  private folderRepo: FolderRepository;
  private songRepo: SongRepository;

  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly tenantId: string,
    private readonly locale: string = DEFAULT_LOCALE,
  ) {
    this.folderRepo = new FolderRepository(db);
    this.songRepo = new SongRepository(db);
  }

  async invalidateCache() {
    await syncCache.invalidate(this.tenantId, "folders");
  }

  async listWithCounts() {
    const [folders, rootSongsCount] = await Promise.all([
      this.folderRepo.findAll(),
      this.songRepo.countByFolder(null),
    ]);
    const withCounts = await Promise.all(
      folders.map(async (f) => ({
        ...f,
        songCount: await this.songRepo.countByFolder(f.id),
        folderCount: await this.folderRepo.countByFolder(f.id),
      })),
    );
    return { folders: withCounts, rootSongsCount };
  }

  async listFlat() {
    return this.folderRepo.findAll();
  }

  async getById(id: string) {
    const folder = await this.folderRepo.findById(id);
    if (!folder || folder.deleted)
      throw AppError.notFound("FOLDER_NOT_FOUND", t(this.locale, "folder.not_found"));
    return folder;
  }

  async create(name: string, parentId?: string | null, color?: string, icon?: string) {
    await this.invalidateCache();
    if (parentId) {
      await validateFolderParentAssignment(this.db, null, parentId, this.locale);
      await this.folderRepo.touch(parentId);
    }
    // Org-scoped create injects orgId → Prisma UncheckedCreateInput requires
    // scalar parentId (not parent: { connect }).
    return this.folderRepo.create({
      id: uuid(),
      name: name.trim(),
      color: color ?? "default",
      icon: icon ?? "default",
      parentId: parentId ?? null,
    });
  }

  async update(
    id: string,
    updatedAt: Date,
    name?: string,
    parentId?: string | null,
    color?: string,
    icon?: string,
  ) {
    const updated = await this.db.$transaction(async (tx) => {
      const rawTx = tx as { $executeRaw?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown> };
      if (typeof rawTx.$executeRaw === "function") {
        await rawTx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`folder_hierarchy:${this.tenantId}`}))`;
      }

      const current = await tx.folder.findUnique({ where: { id } });
      if (!current || current.deleted) {
        throw AppError.notFound("FOLDER_NOT_FOUND", t(this.locale, "folder.not_found"));
      }
      assertUnchanged(current, updatedAt, this.locale);

      if (parentId !== undefined && parentId !== null) {
        await validateFolderParentAssignment(tx, id, parentId, this.locale);
      }

      const nextFolder = await tx.folder.update({
        where: { id },
        data: {
          name: name ?? undefined,
          color: color ?? undefined,
          icon: icon ?? undefined,
          ...(parentId !== undefined ? { parentId } : {}),
        },
      });

      if (parentId) {
        await this.folderRepo.touch(parentId, tx);
      }

      if (name && name !== current.name) {
        const songs = await tx.song.findMany({ where: { folderId: id } });
        await Promise.all(
          songs.map((s) =>
            tx.song.update({
              where: { id: s.id },
              data: { path: `${nextFolder.name}/${s.title}.pro` },
            }),
          ),
        );
      }

      return nextFolder;
    });

    await this.invalidateCache();
    return updated;
  }

  async deleteMovingContentToRoot(id: string) {
    const folder = await this.getById(id);
    const songs = await this.songRepo.findManyByFolder(id);
    const childFolders = await this.folderRepo.findManyByFolder(id);
    const purgeAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await Promise.all(
      songs.map((s) =>
        this.songRepo.update(s.id, {
          folder: { disconnect: true },
          path: `${s.title}.pro`,
        }),
      ),
    );
    // Lift nested folders up one level (to this folder's parent, or root).
    await this.folderRepo.reparentChildren(id, folder.parentId ?? null);
    await this.folderRepo.update(id, { deleted: true, purgeAt });
    if (folder.parentId) {
      this.folderRepo.touch(folder.parentId);
    }
    await this.invalidateCache();
    return {
      movedSongs: songs.length,
      movedFolders: childFolders.length,
    };
  }

  async deleteWithContent(id: string) {
    await this.invalidateCache();
    const result = await this.db.$transaction(async (tx) => {
      return this.deleteRecursive(id, tx);
    });

    if (result.parentId) {
      this.folderRepo.touch(result.parentId);
    }

    void notifyOrg({
      organizationId: this.tenantId,
      roles: ["owner", "admin", "org.admin"],
      type: "library.folder_deleted_with_content",
      title: t(this.locale, "notification.folder_deleted_title"),
      description: t(this.locale, "notification.folder_deleted_description", {
        songs: result.deletedSongs,
        folders: result.deletedFolders,
      }),
    });

    return result;
  }

  private async deleteRecursive(
    id: string,
    tx: OrgScopedTx,
    visited: Set<string> = new Set(),
  ) {
    if (visited.has(id)) {
      return {
        parentId: null,
        deletedSongs: 0,
        deletedFolders: 0,
      };
    }
    visited.add(id);

    const folder = await tx.folder.findUnique({ where: { id } });
    if (!folder) throw AppError.notFound("FOLDER_NOT_FOUND", t(this.locale, "folder.not_found"));

    const songs = await tx.song.findMany({ where: { folderId: id } });
    const folders = await tx.folder.findMany({ where: { parentId: id } });

    let deletedSongs = songs.length;
    let deletedFolders = folders.length;

    const purgeAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await tx.song.updateMany({
      where: { folderId: id },
      data: { deleted: true, purgeAt },
    });

    for (const child of folders) {
      const result = await this.deleteRecursive(child.id, tx, visited);
      deletedSongs += result.deletedSongs;
      deletedFolders += result.deletedFolders;
    }

    await tx.folder.update({ where: { id }, data: { deleted: true, purgeAt } });

    return {
      parentId: folder.parentId,
      deletedSongs,
      deletedFolders,
    };
  }

  async restore(id: string) {
    const folder = await this.folderRepo.findById(id);
    if (!folder || !folder.deleted)
      throw AppError.notFound("FOLDER_NOT_FOUND", t(this.locale, "folder.not_found"));
    await this.folderRepo.update(id, { deleted: false, purgeAt: null });
    await this.invalidateCache();
    return this.folderRepo.findById(id);
  }

  async listTrashed() {
    return this.db.folder.findMany({ where: { deleted: true } });
  }
}
