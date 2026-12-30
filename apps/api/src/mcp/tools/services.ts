// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  errorResult,
  jsonResult,
  requireMcpContext,
  requirePermission,
  requireWriteEntitlement,
  services as serviceService,
  songs as songService,
  timedToolResult,
} from "../context.js";
import { syncCache } from "../../services/syncCache.service.js";
import { durationSecondsFromChordPro, songVersionSummaries } from "../lib/chordproGate.js";
import { withClientRequestId } from "../lib/idempotency.js";
import { createAgendaEvent } from "../lib/libraryCrud.js";
import { resolveMembers } from "../lib/orgDirectory.js";
import {
  getCompletedPublish,
  getPublishProgress,
  setCompletedPublish,
  setPublishProgress,
  type PublishProgressInput,
} from "../lib/publishProgress.js";
import { validateServicePlan } from "../lib/serviceElements.js";
import { serviceElementSchema, serviceElementsSchema } from "../lib/serviceElements.js";
import { identifierSchema } from "../lib/identifiers.js";
import { McpToolError } from "../lib/toolErrors.js";
import {
  assertElementAssigneeMembers,
  assignServiceElement,
  reorderServiceElements,
  unassignServiceElement,
} from "../lib/serviceAssignments.js";

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
  .describe("Calendar date YYYY-MM-DD");

export function registerServiceTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "services_search",
    {
      title: "Search services",
      description:
        "List/search services (metadata only: id, name, date YYYY-MM-DD, notes, elementCount, hasSongs, archived, draft, updatedAt). A draft stays unpublished until draft=false; published means neither draft nor archived. Use services_get for elements. archived=true → archived only; includeArchived=true → active+archived; default active only. draft filter: true → drafts only, false → published only.",
      inputSchema: z.object({
        archived: z.boolean().optional().default(false),
        includeArchived: z.boolean().optional().default(false),
        draft: z
          .boolean()
          .optional()
          .describe("true → drafts only; false → published only; omit for any"),
        search: z.string().optional(),
      }),
    },
    async ({ archived, includeArchived, draft, search }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.access");
        let list = await serviceService(ctx).list({
          archived,
          includeArchived,
          metadataOnly: true,
        });
        if (draft !== undefined) {
          list = list.filter((s) => Boolean(s.draft) === draft);
        }
        if (search?.trim()) {
          const q = search.toLowerCase();
          list = list.filter(
            (s) => s.name.toLowerCase().includes(q) || (s.notes ?? "").toLowerCase().includes(q),
          );
        }
        return jsonResult({
          services: list,
          total: list.length,
          tip: "Metadata only — call services_get for elements.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_get",
    {
      title: "Get service",
      description:
        "Retrieve a service plan including ordered elements and element-level assignees (without requiring responsibility definitions). Song elements may include variantId (a named version from the song). Soft-deleted services return code TRASHED (not NOT_FOUND); pass includeTrashed=true for a read-only trash view. Set expandSongs=true to attach song metadata including each song's available versions. Returns linked agenda events so planners can inspect the service/event link.",
      inputSchema: z.object({
        serviceId: identifierSchema.describe("Service id exactly as returned by services_search"),
        expandSongs: z.boolean().optional().default(false),
        includeSongContent: z.boolean().optional().default(false),
        includeTrashed: z
          .boolean()
          .optional()
          .default(false)
          .describe("When true, return soft-deleted services instead of TRASHED"),
        includeLinkedAgenda: z.boolean().optional().default(true),
      }),
    },
    async ({ serviceId, expandSongs, includeSongContent, includeTrashed, includeLinkedAgenda }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.access");
        const { loadService } = await import("../lib/resourceAccess.js");
        const raw = await loadService(ctx, serviceId, { includeTrashed });
        const dateOnly =
          raw.date instanceof Date
            ? raw.date.toISOString().slice(0, 10)
            : String(raw.date).slice(0, 10);
        const service = {
          id: raw.id,
          name: raw.name,
          date: dateOnly,
          notes: raw.notes ?? "",
          elements: raw.elements ?? [],
          archived: Boolean(raw.archived),
          draft: Boolean(raw.draft),
          deleted: Boolean(raw.deleted),
          purgeAt: raw.purgeAt?.toISOString() ?? null,
          elementCount: Array.isArray(raw.elements) ? raw.elements.length : 0,
          createdAt: raw.createdAt.toISOString(),
          updatedAt: raw.updatedAt.toISOString(),
        };
        const validation = await validateServicePlan(service.elements, songService(ctx));
        let expandedSongs: unknown[] | undefined;
        if (expandSongs) {
          const rawElements = Array.isArray(service.elements) ? service.elements : [];
          const ids = [
            ...new Set(
              rawElements
                .map((el) =>
                  el && typeof el === "object" && "songId" in el
                    ? String((el as { songId?: unknown }).songId ?? "")
                    : "",
                )
                .filter((id) => id.length > 0),
            ),
          ].slice(0, 40);
          expandedSongs = [];
          for (const id of ids) {
            try {
              const { loadSong } = await import("../lib/resourceAccess.js");
              const song = await loadSong(ctx, id, { includeTrashed: false });
              expandedSongs.push({
                id: song.id,
                title: song.title,
                artist: song.artist,
                updatedAt: song.updatedAt.toISOString(),
                tags: song.tags,
                variants: songVersionSummaries(song.content),
                ...(includeSongContent
                  ? {
                      content: song.content.slice(0, 8_000),
                      truncated: song.content.length > 8_000,
                      contentLength: song.content.length,
                    }
                  : { contentPreview: song.content.slice(0, 200) }),
              });
            } catch {
              expandedSongs.push({ id, missing: true });
            }
          }
        }
        const missingFromExpand = (expandedSongs ?? [])
          .filter(
            (s): s is { id: string; missing: true } =>
              Boolean(s) && typeof s === "object" && (s as { missing?: boolean }).missing === true,
          )
          .map((s) => s.id);
        const missingSongIds = [...new Set([...validation.missingSongIds, ...missingFromExpand])];
        let linkedAgendaEvents: unknown[] | undefined;
        if (includeLinkedAgenda) {
          const events = await ctx.db.agendaEvent.findMany({
            where: { linkedServiceId: raw.id, deleted: false },
            select: {
              id: true,
              title: true,
              date: true,
              time: true,
              type: true,
              durationMinutes: true,
              responsibilities: true,
              updatedAt: true,
            },
            orderBy: [{ date: "asc" }, { time: "asc" }],
            take: 20,
          });
          linkedAgendaEvents = events.map((event) => ({
            id: event.id,
            title: event.title,
            date: event.date,
            time: event.time,
            type: event.type,
            durationMinutes: event.durationMinutes,
            responsibilities: event.responsibilities ?? [],
            updatedAt:
              event.updatedAt instanceof Date
                ? event.updatedAt.toISOString()
                : new Date(event.updatedAt).toISOString(),
          }));
        }
        return jsonResult({
          service,
          validation: {
            ok: validation.ok,
            errors: validation.errors,
            warnings: validation.warnings,
            missingSongIds,
            durationUnit: validation.durationUnit,
          },
          expandedSongs,
          missingSongIds,
          ...(linkedAgendaEvents !== undefined ? { linkedAgendaEvents } : {}),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_get_many",
    {
      title: "Get many services",
      description:
        "Batch-fetch up to 10 service plans (elements included). Prefer services_search for lists.",
      inputSchema: z.object({
        serviceIds: z.array(identifierSchema).min(1).max(10),
        expandSongs: z.boolean().optional().default(false),
        includeTrashed: z.boolean().optional().default(false),
      }),
    },
    async ({ serviceIds, expandSongs, includeTrashed }) =>
      timedToolResult("services_get_many", async () => {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.access");
        const { loadService, ResourceAccessError } = await import("../lib/resourceAccess.js");
        const services: unknown[] = [];
        const missing: string[] = [];
        const trashed: string[] = [];
        const notFound: string[] = [];
        const forbidden: string[] = [];
        for (const id of serviceIds) {
          try {
            const raw = await loadService(ctx, id, { includeTrashed });
            const service = {
              id: raw.id,
              name: raw.name,
              date:
                raw.date instanceof Date
                  ? raw.date.toISOString().slice(0, 10)
                  : String(raw.date).slice(0, 10),
              notes: raw.notes ?? "",
              elements: raw.elements ?? [],
              archived: Boolean(raw.archived),
              draft: Boolean(raw.draft),
              deleted: Boolean(raw.deleted),
              purgeAt: raw.purgeAt?.toISOString() ?? null,
              elementCount: Array.isArray(raw.elements) ? raw.elements.length : 0,
              createdAt: raw.createdAt.toISOString(),
              updatedAt: raw.updatedAt.toISOString(),
            };
            const validation = await validateServicePlan(service.elements, songService(ctx));
            let expandedSongs: unknown[] | undefined;
            if (expandSongs) {
              const rawElements = Array.isArray(service.elements) ? service.elements : [];
              const ids = [
                ...new Set(
                  rawElements
                    .map((el) =>
                      el && typeof el === "object" && "songId" in el
                        ? String((el as { songId?: unknown }).songId ?? "")
                        : "",
                    )
                    .filter((sid) => sid.length > 0),
                ),
              ].slice(0, 40);
              expandedSongs = [];
              for (const songId of ids) {
                try {
                  const song = await songService(ctx).getById(songId);
                  expandedSongs.push({
                    id: song.id,
                    title: song.title,
                    artist: song.artist,
                    variants: songVersionSummaries(song.content),
                    contentPreview: song.content.slice(0, 200),
                  });
                } catch {
                  expandedSongs.push({ id: songId, missing: true });
                }
              }
            }
            services.push({
              service,
              validation: {
                ok: validation.ok,
                errors: validation.errors,
                warnings: validation.warnings,
                missingSongIds: validation.missingSongIds,
                durationUnit: validation.durationUnit,
              },
              expandedSongs,
            });
          } catch (err) {
            missing.push(id);
            if (err instanceof ResourceAccessError && err.canonicalCode === "TRASHED") {
              trashed.push(id);
            } else if (err instanceof ResourceAccessError && err.canonicalCode === "NOT_FOUND") {
              notFound.push(id);
            } else {
              const msg = err instanceof Error ? err.message.toLowerCase() : "";
              if (msg.includes("permission") || msg.includes("forbidden")) forbidden.push(id);
              else notFound.push(id);
            }
          }
        }
        return {
          services,
          missing,
          trashed,
          notFound,
          forbidden,
          count: services.length,
        };
      }),
  );

  server.registerTool(
    "services_create_draft",
    {
      title: "Create service draft",
      description:
        "Build and validate a service plan proposal without saving. Song elements may set variantId (id from songs_get variants) to plan a named version; omit for default.",
      inputSchema: z.object({
        name: z.string().min(1),
        date: dateOnlySchema,
        notes: z.string().optional(),
        elements: serviceElementsSchema.optional().default([]),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.create");
        const elements = (args.elements ?? []).map((el, i) => ({
          ...el,
          id: el.id || randomUUID(),
          position: el.position ?? i,
        }));
        const validation = await validateServicePlan(elements, songService(ctx));
        return jsonResult({
          status: "draft",
          proposal: {
            name: args.name,
            date: args.date,
            notes: args.notes ?? "",
            elements,
          },
          validation,
          next: "Not persisted. After user approval call services_save (or services_publish). Never describe a draft as a saved service.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_propose_edit",
    {
      title: "Propose service edit",
      description:
        "Load a service, apply changes, validate references, return proposal (not saved). Pass draft to preview publishing (draft=false) or reverting to a draft.",
      inputSchema: z.object({
        serviceId: identifierSchema,
        name: z.string().optional(),
        date: z.string().optional(),
        notes: z.string().optional(),
        elements: serviceElementsSchema.optional(),
        archived: z.boolean().optional(),
        draft: z.boolean().optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.update");
        const current = await serviceService(ctx).getByIdSerialized(args.serviceId);
        const elements = args.elements ?? (Array.isArray(current.elements) ? current.elements : []);
        const validation = await validateServicePlan(elements, songService(ctx));
        const dateOnly = args.date ?? current.date;
        return jsonResult({
          status: "draft",
          proposal: {
            id: current.id,
            name: args.name ?? current.name,
            date: dateOnly,
            notes: args.notes ?? current.notes ?? "",
            elements,
            archived: args.archived,
            draft: args.draft,
            updatedAt:
              current.updatedAt instanceof Date
                ? current.updatedAt.toISOString()
                : new Date(current.updatedAt).toISOString(),
          },
          validation,
          next: "Not persisted. Call services_save mode=update after user approval.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_validate",
    {
      title: "Validate service",
      description: "Validate service element structure and song references without saving.",
      inputSchema: z.object({
        elements: serviceElementsSchema,
        serviceId: identifierSchema
          .optional()
          .describe("Optional: also load and compare against existing service"),
      }),
    },
    async ({ elements, serviceId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.access");
        const validation = await validateServicePlan(elements, songService(ctx));
        let existing = null;
        if (serviceId) {
          existing = await serviceService(ctx).getByIdSerialized(serviceId);
        }
        return jsonResult({ validation, existing });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_save",
    {
      title: "Save service",
      description:
        "Persist a validated service create or update after user approval. New services save as drafts unless draft=false; pass draft=false to publish an existing draft.",
      inputSchema: z.object({
        mode: z.enum(["create", "update"]),
        serviceId: identifierSchema
          .optional()
          .describe("Required for mode=update: service id from services_search/services_get"),
        updatedAt: z
          .string()
          .optional()
          .describe(
            "Required for mode=update: current updatedAt from services_get for optimistic locking",
          ),
        name: z.string().min(1),
        date: dateOnlySchema,
        notes: z.string().optional(),
        elements: serviceElementsSchema
          .optional()
          .describe("Omit on update to preserve existing elements and element assignees"),
        archived: z.boolean().optional(),
        draft: z.boolean().optional(),
        allowInvalid: z.boolean().optional().default(false),
        clientRequestId: z
          .string()
          .min(1)
          .optional()
          .describe("Idempotency key — retries return the same result"),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requireWriteEntitlement(ctx);
        const { clientRequestId, ...payload } = args;
        return await withClientRequestId(
          ctx.orgId,
          clientRequestId,
          async () => {
            let existing: Awaited<
              ReturnType<ReturnType<typeof serviceService>["getByIdForMcp"]>
            > | null = null;
            if (args.mode === "update") {
              requirePermission(ctx, "service.update");
              if (!args.serviceId || !args.updatedAt) {
                throw new McpToolError(
                  "INVALID_INPUT",
                  "serviceId and updatedAt are required for mode=update.",
                  {
                    entity: "service",
                    field: !args.serviceId ? "serviceId" : "updatedAt",
                    suggestedAction: "Call services_get and pass service.id and service.updatedAt.",
                  },
                );
              }
              existing = await serviceService(ctx).getByIdForMcp(args.serviceId);
              const parsedUpdatedAt = new Date(args.updatedAt);
              if (
                Number.isNaN(parsedUpdatedAt.getTime()) ||
                new Date(existing.updatedAt).getTime() !== parsedUpdatedAt.getTime()
              ) {
                throw new McpToolError(
                  "CONCURRENT_MODIFICATION",
                  "Service was modified elsewhere; refresh and retry with current updatedAt.",
                  {
                    entity: "service",
                    identifier: args.serviceId,
                    field: "updatedAt",
                    retryable: true,
                    current: existing,
                    suggestedAction:
                      "Call services_get, re-apply the intended changes, and retry with the new updatedAt.",
                  },
                );
              }
            }
            const elements =
              args.elements ??
              (existing && Array.isArray(existing.elements) ? existing.elements : []);
            const validation = await validateServicePlan(elements, songService(ctx));
            if (!validation.ok && !args.allowInvalid) {
              throw new McpToolError(
                "INVALID_INPUT",
                "Service validation failed. Fix song references or element structure, or set allowInvalid=true.",
                {
                  entity: "service",
                  field: "elements",
                  details: { validation },
                  suggestedAction:
                    "Resolve the listed validation errors before saving, or explicitly pass allowInvalid=true.",
                },
              );
            }
            await assertElementAssigneeMembers(ctx, elements);

            if (args.mode === "create") {
              requirePermission(ctx, "service.create");
              const created = await serviceService(ctx).create({
                name: args.name,
                date: args.date,
                notes: args.notes,
                elements,
                draft: args.draft,
              });
              const service = await serviceService(ctx).getByIdForMcp(created.id);
              return jsonResult({
                status: "saved",
                saved: true,
                service,
                validation,
                dateFormat: "YYYY-MM-DD",
                dateStorageNote: "Calendar date YYYY-MM-DD; stored as a timezone-independent date.",
              });
            }

            if (!args.serviceId || !args.updatedAt) {
              throw new McpToolError(
                "INVALID_INPUT",
                "serviceId and updatedAt are required for mode=update.",
                { entity: "service", field: "serviceId" },
              );
            }
            const updated = await serviceService(ctx).update(
              args.serviceId,
              new Date(args.updatedAt),
              {
                name: args.name,
                date: args.date,
                notes: args.notes,
                elements,
                archived: args.archived,
                draft: args.draft,
              },
            );
            const service = await serviceService(ctx).getByIdForMcp(updated.id);
            return jsonResult({
              status: "saved",
              saved: true,
              service,
              validation,
              dateFormat: "YYYY-MM-DD",
              dateStorageNote: "Calendar date YYYY-MM-DD; stored as a timezone-independent date.",
            });
          },
          payload,
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_element_assign",
    {
      title: "Assign people to a service element",
      description:
        "Add one or more linked org members (memberIds from members_list/me) and/or name-only externalNames to a single service element (welcome/prayer, Bible reading, children's presentation, video, song, message, etc.). Does not require a responsibility definition. Validates org membership, rejects duplicates with DUPLICATE_ASSIGNMENT, and uses optimistic locking via updatedAt (stale writes return CONCURRENT_MODIFICATION). Saves only the assignees list of the target element and returns the reloaded service/element confirmed from storage. notify defaults to false; when true, notifications are sent through the platform pipeline after saving and reported separately as sent/partial/failed with dispatchId. Use services_element_unassign for granular removal or services_reorder_elements for ordering.",
      inputSchema: z.object({
        serviceId: identifierSchema.describe("Service id from services_search/services_get"),
        elementId: identifierSchema.describe("Element id from services_get service.elements[].id"),
        updatedAt: z.string().describe("Current service updatedAt from services_get"),
        memberIds: z
          .array(identifierSchema)
          .max(50)
          .optional()
          .describe("Org member ids from members_list/me to assign"),
        externalNames: z
          .array(z.string().trim().min(1).max(120))
          .max(50)
          .optional()
          .describe("Name-only assignees without org accounts"),
        role: z
          .string()
          .trim()
          .min(1)
          .max(120)
          .optional()
          .describe("Optional role label on the assignee"),
        status: z.enum(["pending", "accepted", "declined"]).optional(),
        notify: z.boolean().optional().default(false),
        notificationIdempotencyKey: z.string().min(1).max(200).optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.update");
        requireWriteEntitlement(ctx);
        return jsonResult(await assignServiceElement(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_element_unassign",
    {
      title: "Remove one assignee from a service element",
      description:
        "Remove a single assignee (by memberId or externalName) from one service element without affecting other assignees or elements. Requires service updatedAt for optimistic locking; returns saved:true only after the reloaded service confirms the removal. notify=true sends a removal notification only to a linked removed member after saving and reports delivery separately.",
      inputSchema: z.object({
        serviceId: identifierSchema.describe("Service id from services_search/services_get"),
        elementId: identifierSchema.describe("Element id from services_get"),
        updatedAt: z.string().describe("Current service updatedAt from services_get"),
        memberId: identifierSchema.optional(),
        externalName: z.string().trim().min(1).max(120).optional(),
        notify: z.boolean().optional().default(false),
        notificationIdempotencyKey: z.string().min(1).max(200).optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.update");
        requireWriteEntitlement(ctx);
        return jsonResult(await unassignServiceElement(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_reorder_elements",
    {
      title: "Reorder service elements",
      description:
        "Reorder all elements of a service using elementIds from services_get. elementIds must contain every current element id exactly once in the desired order; omitted elements are rejected to avoid accidental drops. Requires updatedAt and returns the saved order verified from storage.",
      inputSchema: z.object({
        serviceId: identifierSchema.describe("Service id from services_search/services_get"),
        updatedAt: z.string().describe("Current service updatedAt from services_get"),
        elementIds: z.array(identifierSchema).min(1).max(200),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.update");
        requireWriteEntitlement(ctx);
        return jsonResult(await reorderServiceElements(ctx, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_publish",
    {
      title: "Publish service + agenda",
      description:
        "Orchestrate validate → save service → optional linked agenda → verify. Requires clientRequestId for idempotent retries (resumes after partial failure instead of duplicating the service). Granular tools remain available.",
      inputSchema: z.object({
        clientRequestId: z.string().min(1).describe("Required idempotency / resume key"),
        name: z.string().min(1),
        date: dateOnlySchema,
        notes: z.string().optional(),
        elements: serviceElementsSchema.optional().default([]),
        allowInvalid: z.boolean().optional().default(false),
        allowUnlinkedAssignees: z
          .boolean()
          .optional()
          .default(true)
          .describe(
            "Deprecated no-op (always true): name-only assignees never block publish. Kept for compatibility.",
          ),
        agenda: z
          .object({
            title: z.string().min(1).optional(),
            time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:mm"),
            type: z.string().min(1).optional(),
            durationMinutes: z.number().int().positive().max(900).optional(),
            location: z.string().optional(),
            notes: z.string().optional(),
            responsibilities: z
              .array(
                z.union([
                  z.object({
                    definitionId: z
                      .string()
                      .min(1)
                      .describe("Responsibility id from responsibilities_list"),
                    assignees: z
                      .array(
                        z.object({
                          name: z.string().optional(),
                          memberId: z.string().optional(),
                          notified: z.boolean().optional(),
                        }),
                      )
                      .default([]),
                  }),
                  z.object({
                    categoryId: z.string().min(1),
                    assignees: z
                      .array(
                        z.object({
                          name: z.string().min(1),
                          memberId: z.string().optional(),
                          unlinked: z
                            .boolean()
                            .optional()
                            .describe("Name-only assignee; never blocks publish"),
                        }),
                      )
                      .default([]),
                  }),
                ]),
              )
              .optional(),
          })
          .optional()
          .describe("When set, create/link an agenda event after the service saves"),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requireWriteEntitlement(ctx);
        requirePermission(ctx, "service.create");
        const { clientRequestId } = args;
        const cached = await getCompletedPublish(ctx.orgId, clientRequestId);
        if (cached) {
          return jsonResult(cached);
        }

        {
          const report: Record<string, unknown> = {
            clientRequestId,
            steps: [] as string[],
          };
          const steps = report.steps as string[];
          let progress: PublishProgressInput | undefined = await getPublishProgress(
            ctx.orgId,
            clientRequestId,
          );

          const elements = (args.elements ?? []).map((el, i) => ({
            ...el,
            id: el.id || randomUUID(),
            position: el.position ?? i,
          }));
          const validation = await validateServicePlan(elements, songService(ctx));
          if (!validation.ok && !args.allowInvalid) {
            return jsonResult(
              {
                status: "draft",
                error: true,
                code: "validation_error",
                message: "Service validation failed — nothing persisted",
                validation,
              },
              true,
            );
          }
          await assertElementAssigneeMembers(ctx, elements);
          steps.push("validated");

          // Phase 1: service
          if (!progress?.serviceId) {
            const created = await serviceService(ctx).create({
              name: args.name,
              date: args.date,
              notes: args.notes,
              elements,
              draft: false,
            });
            const service = await serviceService(ctx).getByIdForMcp(created.id);
            progress = {
              phase: "service_saved",
              serviceId: service.id,
              serviceUpdatedAt: new Date(service.updatedAt).toISOString(),
            };
            await setPublishProgress(ctx.orgId, clientRequestId, progress);
            steps.push("service_saved");
            report.service = service;
          } else {
            const service = await serviceService(ctx).getByIdForMcp(progress.serviceId);
            report.service = service;
            steps.push("service_resumed");
          }

          // Phase 2: agenda (optional)
          if (args.agenda) {
            if (!progress!.eventId) {
              const assignees = (args.agenda.responsibilities ?? []).flatMap((r) =>
                r.assignees.map((a) => ({
                  name: a.name,
                  category:
                    "categoryId" in r
                      ? r.categoryId
                      : "definitionId" in r
                        ? r.definitionId
                        : undefined,
                  memberId: a.memberId,
                  unlinked: "unlinked" in a && a.unlinked === true,
                })),
              );
              const toResolve = assignees.filter((a) => !a.memberId && !a.unlinked && a.name);
              const resolution =
                toResolve.length > 0
                  ? await resolveMembers(
                      ctx,
                      toResolve.map((a) => ({
                        name: a.name!,
                        category: a.category,
                      })),
                    )
                  : {
                      resolved: [],
                      unresolved: [],
                      allResolved: true,
                      nameOnlyOk: true as const,
                    };
              report.memberResolution = resolution;
              // Never block agenda on missing members — assign by name and note afterward.
              void args.allowUnlinkedAssignees;

              const resolvedByName = new Map(
                resolution.resolved.map((r) => [r.name.trim().toLowerCase(), r.memberId]),
              );
              const responsibilities = (args.agenda.responsibilities ?? []).flatMap((r) => {
                const definitionId = "definitionId" in r ? r.definitionId : undefined;
                const categoryId = "categoryId" in r ? r.categoryId : undefined;
                const mappedAssignees = r.assignees.flatMap((a) => {
                  const memberId =
                    a.memberId ??
                    (a.name ? resolvedByName.get(a.name.trim().toLowerCase()) : undefined);
                  if (!memberId && !a.name) return [];
                  return [
                    {
                      ...(a.name ? { name: a.name } : {}),
                      memberId,
                      ...(memberId ? {} : { unlinked: true as const }),
                    },
                  ];
                });
                return [
                  {
                    ...(definitionId ? { definitionId } : { categoryId }),
                    assignees: mappedAssignees,
                  },
                ];
              });
              const unlinkedNames = responsibilities
                .flatMap((r) => r.assignees)
                .filter((a) => !a.memberId)
                .map((a) => a.name ?? "Unnamed assignee");

              try {
                const agendaResult = await createAgendaEvent(ctx, {
                  title: args.agenda.title ?? args.name,
                  date: args.date,
                  time: args.agenda.time,
                  type: args.agenda.type ?? args.name,
                  durationMinutes: args.agenda.durationMinutes,
                  location: args.agenda.location,
                  notes: args.agenda.notes,
                  linkedServiceId: progress!.serviceId,
                  responsibilities,
                });
                progress = {
                  ...progress!,
                  phase: "agenda_saved",
                  eventId: agendaResult.event.id,
                  eventUpdatedAt: agendaResult.event.updatedAt,
                };
                await setPublishProgress(ctx.orgId, clientRequestId, progress);
                steps.push("agenda_saved");
                report.agenda = {
                  ...agendaResult,
                  /** Informational only — mention after success; do not invite unless asked. */
                  afterSaveNote:
                    unlinkedNames.length > 0
                      ? `Assigned by name (no org account): ${unlinkedNames.join(", ")}. members_invite is separate and only if the user asks.`
                      : undefined,
                  unlinkedAssigneeNames: unlinkedNames,
                };
              } catch (agendaErr) {
                const message = agendaErr instanceof Error ? agendaErr.message : String(agendaErr);
                return jsonResult({
                  status: "partial",
                  phase: "agenda_failed",
                  message: `Service saved; agenda create failed: ${message}`,
                  steps,
                  service: report.service,
                  memberResolution: resolution,
                  resume: true,
                  hint: "Retry services_publish with the same clientRequestId — will resume agenda only.",
                });
              }
            } else {
              steps.push("agenda_resumed");
            }
          }

          // Phase 3: verify
          const verifiedService = await serviceService(ctx).getByIdForMcp(progress!.serviceId);
          const verifiedValidation = await validateServicePlan(
            verifiedService.elements,
            songService(ctx),
          );
          await syncCache.invalidate(ctx.orgId, "services");
          steps.push("verified");

          const finalResult = {
            status: "verified" as const,
            steps,
            service: verifiedService,
            agenda: report.agenda ?? null,
            memberResolution: report.memberResolution ?? null,
            validation: verifiedValidation,
            dateFormat: "YYYY-MM-DD",
            dateStorageNote: "Calendar date YYYY-MM-DD; stored as a timezone-independent date.",
            studioNote:
              "studio_sync is Studio-only — open Studio to refresh UI, or wait for replication poll.",
          };
          await setCompletedPublish(ctx.orgId, clientRequestId, finalResult);
          return jsonResult(finalResult);
        }
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_delete",
    {
      title: "Delete service",
      description:
        "Soft-delete a service plan. Requires explicit user confirmation before calling.",
      inputSchema: z.object({
        serviceId: identifierSchema,
      }),
    },
    async ({ serviceId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.delete");
        requireWriteEntitlement(ctx);
        await serviceService(ctx).delete(serviceId);
        return jsonResult({ deleted: true, serviceId });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_restore",
    {
      title: "Restore service",
      description: "Restore a soft-deleted service from trash.",
      inputSchema: z.object({ serviceId: identifierSchema }),
    },
    async ({ serviceId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.update");
        requireWriteEntitlement(ctx);
        const service = await serviceService(ctx).restore(serviceId);
        return jsonResult({ restored: true, service });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "services_plan_suggest",
    {
      title: "Suggest a service plan",
      description:
        "Search the church library and propose a draft service plan from constraints. Does not save.",
      inputSchema: z.object({
        name: z.string().optional().default("Service draft"),
        date: z.string().min(1),
        theme: z.string().optional(),
        tags: z.array(z.string()).optional(),
        key: z.string().optional(),
        maxSongs: z.number().int().positive().max(20).optional().default(5),
        includeWelcome: z.boolean().optional().default(true),
        includeMessage: z.boolean().optional().default(true),
        notes: z.string().optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "service.create");
        requirePermission(ctx, "song.access");

        const search = args.theme?.trim() || (args.tags?.length ? args.tags.join(" ") : undefined);
        const library = await songService(ctx).list({
          search,
          key: args.key,
          tag: args.tags?.[0],
          page: 1,
          limit: Math.max(args.maxSongs * 3, 15),
          sortBy: "title",
          sortOrder: "asc",
          searchFields: JSON.stringify({
            title: true,
            artist: true,
            content: true,
            tags: true,
          }),
        });

        const picked = library.songs.slice(0, args.maxSongs);
        const elements: z.infer<typeof serviceElementSchema>[] = [];
        let position = 0;

        if (args.includeWelcome) {
          elements.push({
            id: randomUUID(),
            type: "welcome",
            title: "Welcome",
            content: args.theme ? `Welcome — theme: ${args.theme}` : "Welcome",
            position: position++,
            duration: 60,
          });
        }

        for (const song of picked) {
          const fromDirective = durationSecondsFromChordPro(song.content);
          elements.push({
            id: randomUUID(),
            type: "song",
            title: song.title,
            songId: song.id,
            // Prefer notes for artist — content is user-authored text.
            notes: song.artist || undefined,
            position: position++,
            duration: fromDirective ?? 210,
          });
        }

        if (args.includeMessage) {
          elements.push({
            id: randomUUID(),
            type: "message",
            title: "Message",
            content: args.theme ? `Message on: ${args.theme}` : "Message",
            position: position++,
            duration: 1500,
          });
        }

        const validation = await validateServicePlan(elements, songService(ctx));

        return jsonResult({
          proposal: {
            name: args.name,
            date: args.date,
            notes: args.notes ?? (args.theme ? `Theme: ${args.theme}` : ""),
            elements,
          },
          reasoning: {
            searchUsed: search ?? null,
            keyFilter: args.key ?? null,
            candidatesFound: library.total,
            songsSelected: picked.map((s) => ({
              id: s.id,
              title: s.title,
              artist: s.artist,
              tags: s.tags,
            })),
            note:
              picked.length === 0
                ? "No matching songs found in the library. Ask the user for songs or broaden constraints."
                : "Songs selected from the organization's library by search/key/tag filters.",
          },
          validation,
          next: "Present the draft; save only with services_save after approval.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
