// SPDX-License-Identifier: AGPL-3.0-only
/**
 * RxDB Replication Routes
 *
 * Provides pull and push endpoints for RxDB HTTP replication for four
 * collections: songs, folders, services, agendaEvents.
 *
 * Pull:  POST /api/replication/:collection/pull
 * Push:  POST /api/replication/:collection/push
 *
 * Both endpoints require authentication. The organisation (tenant) is
 * always derived from the authenticated session, never from the client.
 */

import { Router } from "express";
import { can } from "../middleware/auth.js";
import { requireSubscription } from "../middleware/subscription.js";
import { validate } from "../middleware/validate.js";
import {
  ALL_COLLECTIONS,
  ReplicatedCollection,
  ReplicationService,
} from "../services/replication.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";
import {
  initializeAssignmentResponses,
  notifyPendingAssignees,
} from "../services/assignmentRequest.service.js";
import {
  collectionParamSchema,
  PullAllBody,
  pullAllBodySchema,
  pullBodySchema,
  pushBodySchema,
} from "../validators/replication.validators.js";

export const replicationRouter = Router();

const PULL_PERMISSIONS: Record<ReplicatedCollection, string> = {
  songs: "song.access",
  folders: "folder.access",
  collections: "collection.access",
  services: "service.access",
  agendaEvents: "agenda.access",
  responsibilityDefinitions: "responsibility.access",
  availabilityBlockouts: "availability.self",
};

const PUSH_PERMISSIONS: Record<ReplicatedCollection, string> = {
  songs: "song.create",
  folders: "folder.create",
  collections: "collection.create",
  services: "service.create",
  agendaEvents: "agenda.create",
  responsibilityDefinitions: "responsibility.create",
  availabilityBlockouts: "availability.manage",
};

replicationRouter.post(
  "/:collection/pull",
  validate({ params: collectionParamSchema, body: pullBodySchema }),
  asyncHandler(async (req, res) => {
    const collection = req.params.collection as ReplicatedCollection;

    const permKey = PULL_PERMISSIONS[collection];
    if (!permKey) throw AppError.badRequest("Invalid collection.");

    if (!req.user || !can(req.user, permKey as any)) {
      throw AppError.forbidden();
    }

    const service = new ReplicationService(req.db!, req.orgId!);
    const result = await service.pull(collection, {
      checkpoint: req.body.checkpoint,
      limit: req.body.limit,
    });

    res.json(result);
  }),
);

replicationRouter.post(
  "/pull",
  validate({ body: pullAllBodySchema }),
  asyncHandler(async (req, res) => {
    const { checkpoints, limit } = req.body as PullAllBody;

    const requestedCollections = Object.keys(checkpoints).length
      ? (Object.keys(checkpoints) as ReplicatedCollection[])
      : ALL_COLLECTIONS;

    for (const collection of requestedCollections) {
      const permKey = PULL_PERMISSIONS[collection];
      if (!permKey) throw AppError.badRequest(`Invalid collection: ${collection}`);
      if (!req.user || !can(req.user, permKey as any)) {
        throw AppError.forbidden();
      }
    }

    const service = new ReplicationService(req.db!, req.orgId!);
    const result = await service.pullAll({ checkpoints, limit });

    res.json(result);
  }),
);

replicationRouter.post(
  "/:collection/push",
  requireSubscription,
  validate({ params: collectionParamSchema, body: pushBodySchema }),
  asyncHandler(async (req, res) => {
    const collection = req.params.collection as ReplicatedCollection;

    const permKey = PUSH_PERMISSIONS[collection];
    if (!permKey) throw AppError.badRequest("Invalid collection.");

    if (!req.user || !can(req.user, permKey as any)) {
      throw AppError.forbidden();
    }

    const changeRows = await Promise.all(
      req.body.changeRows.map(async (row: unknown) => {
        const rowRecord = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
        const state = rowRecord.newDocumentState;
        const stateRecord =
          state && typeof state === "object" ? (state as Record<string, unknown>) : null;
        if (!stateRecord || !Array.isArray(stateRecord.responsibilities)) return row;
        const responsibilities = await initializeAssignmentResponses(
          stateRecord.responsibilities as Array<Record<string, unknown> & { assignees: unknown[] }>,
          req.orgId!,
          req.user!.id,
        );
        const assumed = rowRecord.assumedMasterState;
        const previousMemberIds = new Map<string, Set<string>>();
        if (assumed && typeof assumed === "object") {
          const previousResponsibilities = (assumed as Record<string, unknown>).responsibilities;
          if (Array.isArray(previousResponsibilities)) {
            for (const value of previousResponsibilities) {
              const responsibility =
                value && typeof value === "object" ? (value as Record<string, unknown>) : {};
              const assignees = Array.isArray(responsibility.assignees)
                ? responsibility.assignees
                : [];
              previousMemberIds.set(
                String(responsibility.id ?? ""),
                new Set(
                  assignees.flatMap((assignee) => {
                    const item =
                      assignee && typeof assignee === "object"
                        ? (assignee as Record<string, unknown>)
                        : {};
                    return item.type === "member" && typeof item.memberId === "string"
                      ? [item.memberId]
                      : [];
                  }),
                ),
              );
            }
          }
        }
        const definitionLabels = new Map(
          (
            await req.db!.responsibilityDefinition.findMany({
              where: {
                id: {
                  in: responsibilities.flatMap((responsibility) =>
                    typeof responsibility.definitionId === "string"
                      ? [responsibility.definitionId]
                      : [],
                  ),
                },
              },
              select: { id: true, label: true },
            })
          ).map((definition) => [definition.id, definition.label]),
        );
        await Promise.all(
          responsibilities.map((responsibility) => {
            const previous = previousMemberIds.get(String(responsibility.id ?? ""));
            const onlyMemberIds = responsibility.assignees.flatMap((assignee) => {
              const item =
                assignee && typeof assignee === "object"
                  ? (assignee as Record<string, unknown>)
                  : {};
              return item.type === "member" &&
                typeof item.memberId === "string" &&
                !previous?.has(item.memberId)
                ? [item.memberId]
                : [];
            });
            return notifyPendingAssignees({
              organizationId: req.orgId!,
              eventId: String(stateRecord.id ?? ""),
              responsibilityId: String(responsibility.id ?? ""),
              assignees: responsibility.assignees,
              responsibility:
                definitionLabels.get(String(responsibility.definitionId ?? "")) ??
                String(responsibility.definitionId ?? "Responsibility"),
              eventTitle: String(stateRecord.title ?? "an event"),
              href: "/account/assignment-requests",
              locale: req.locale,
              onlyMemberIds,
            });
          }),
        );
        return { ...rowRecord, newDocumentState: { ...stateRecord, responsibilities } };
      }),
    );
    const service = new ReplicationService(req.db!, req.orgId!);
    const conflicts = await service.push(collection, {
      changeRows,
    });

    // RxDB expects an array of conflicting documents.
    // Empty array = all changes accepted.
    res.json(conflicts);
  }),
);
