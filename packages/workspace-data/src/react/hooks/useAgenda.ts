// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useEffect, useMemo, useState } from "react";
import { mergeAssigneeNotificationState } from "../../agendaNotify";
import { unavailableMemberIdsForDate } from "../../availability";
import {
  aggregateResponsibilityStatus,
  buildResponsibilityHistory,
  exclusiveMemberIdsForEvent,
  findAssignmentConflicts,
  resolvePool,
  suggestAssignment,
  type ResolvedPool,
} from "../../responsibilities";
import {
  getDatabase,
  getPurgeAt,
  validateAgendaEventRules,
  type AgendaEventDocType,
} from "../../db";
import type {
  AgendaEvent,
  AvailabilityBlockout,
  DelegationStrategyId,
  ReminderSettings,
  ResponsibilityAssignee,
  ResponsibilityAssignment,
  ResponsibilityDefinition,
  ResponsibilitySource,
  ResponsibilityStatus,
} from "../../types";
import { availabilityApi } from "../../api";
import { useWorkspaceDataBindings } from "../context";

const DEFAULT_REMINDER: ReminderSettings = {
  enabled: false,
  label: "1 dia antes às 18:00",
};

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

const byDateThenTime = (a: AgendaEvent, b: AgendaEvent) =>
  a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date);

let cachedEvents: AgendaEvent[] | null = null;
let cachedDefinitions: ResponsibilityDefinition[] | null = null;
const conflictBehaviorCache = new Map<string, "warn" | "block">();

const assigneeKey = (assignee: ResponsibilityAssignee) =>
  assignee.type === "member" ? `member:${assignee.memberId}` : `external:${assignee.name}`;

const bySortOrder = (a: ResponsibilityDefinition, b: ResponsibilityDefinition) =>
  a.sortOrder === b.sortOrder ? a.label.localeCompare(b.label) : a.sortOrder - b.sortOrder;

function toDefinition(doc: Record<string, unknown>): ResponsibilityDefinition {
  return {
    id: String(doc.id),
    label: String(doc.label ?? ""),
    icon: (doc.icon ?? "mic") as ResponsibilityDefinition["icon"],
    color: (doc.color ?? "amber") as ResponsibilityDefinition["color"],
    description: (doc.description ?? null) as string | null,
    instructions: (doc.instructions ?? null) as string | null,
    sortOrder: Number(doc.sortOrder ?? 0),
    teamIds: Array.isArray(doc.teamIds) ? (doc.teamIds as string[]) : [],
    memberIds: Array.isArray(doc.memberIds) ? (doc.memberIds as string[]) : [],
    strategy: (doc.strategy ?? "manual") as DelegationStrategyId,
    strategyConfig:
      doc.strategyConfig && typeof doc.strategyConfig === "object"
        ? (doc.strategyConfig as ResponsibilityDefinition["strategyConfig"])
        : {},
    assignmentRules:
      doc.assignmentRules && typeof doc.assignmentRules === "object"
        ? (doc.assignmentRules as ResponsibilityDefinition["assignmentRules"])
        : undefined,
    incompatibleDefinitionIds: Array.isArray(doc.incompatibleDefinitionIds)
      ? (doc.incompatibleDefinitionIds as string[])
      : [],
    archivedAt: (doc.archivedAt ?? null) as string | null,
  };
}

export interface SuggestAssignmentsResult {
  definitionId: string;
  memberIds: string[];
  reason: string;
  pool: ResolvedPool;
  historySize: number;
  conflicts: ReturnType<typeof findAssignmentConflicts>;
  strategy: DelegationStrategyId;
  ruleId?: string;
}

export function useAgenda() {
  const { organization, teams = [], showToast, t, track } = useWorkspaceDataBindings();

  const [events, setEvents] = useState<AgendaEvent[]>(() => {
    if (cachedEvents) return [...cachedEvents].sort(byDateThenTime);
    return [];
  });
  const [definitions, setDefinitions] = useState<ResponsibilityDefinition[]>(() =>
    cachedDefinitions ? [...cachedDefinitions].sort(bySortOrder) : [],
  );
  const [isLoading, setIsLoading] = useState(() => cachedEvents === null);
  const [isError, setIsError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [blockouts, setBlockouts] = useState<AvailabilityBlockout[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let isSubscribed = true;
    let rxSub: { unsubscribe: () => void } | null = null;
    let defSub: { unsubscribe: () => void } | null = null;
    let availabilitySub: { unsubscribe: () => void } | null = null;

    async function subscribeEvents() {
      try {
        const db = await getDatabase();
        if (!isSubscribed) return;

        rxSub = db.agendaEvents
          .find({
            selector: {
              isDeleted: {
                $ne: true,
              },
            },
          })
          .$.subscribe((docs) => {
            if (!isSubscribed) return;
            const data = docs.map((d) => d.toJSON() as AgendaEvent).sort(byDateThenTime);
            cachedEvents = data;
            setEvents(data);
            setIsError(false);
            setIsLoading(false);
          });

        defSub = db.responsibilityDefinitions.find({ selector: {} }).$.subscribe((docs) => {
          if (!isSubscribed) return;
          const data = docs
            .map((doc) => toDefinition(doc.toJSON() as Record<string, unknown>))
            .sort(bySortOrder);
          cachedDefinitions = data;
          setDefinitions(data);
        });

        availabilitySub = db.availabilityBlockouts.find({ selector: {} }).$.subscribe((docs) => {
          if (!isSubscribed) return;
          setBlockouts(
            docs
              .filter((doc) => !doc.isDeleted)
              .map((doc) => doc.toJSON() as unknown as AvailabilityBlockout),
          );
        });
      } catch (err) {
        console.error("Failed to query agenda data from RxDB", err);
        if (!isSubscribed) return;
        setIsError(true);
        setIsLoading(false);
      }
    }

    void subscribeEvents();

    return () => {
      isSubscribed = false;
      if (rxSub) rxSub.unsubscribe();
      if (defSub) defSub.unsubscribe();
      if (availabilitySub) availabilitySub.unsubscribe();
    };
  }, [reloadKey]);

  const reload = useCallback(() => {
    setIsError(false);
    setIsLoading(true);
    setReloadKey((value) => value + 1);
  }, []);

  const definitionsById = useMemo(() => {
    const map: Record<string, ResponsibilityDefinition> = {};
    for (const definition of definitions) map[definition.id] = definition;
    return map;
  }, [definitions]);

  const getEventsForDate = useCallback(
    (date: string) => events.filter((ev) => ev.date === date),
    [events],
  );

  const getResponsibilitiesForEvent = useCallback(
    (eventId: string) => events.find((ev) => ev.id === eventId)?.responsibilities ?? [],
    [events],
  );

  const upcomingEventCount = useMemo(
    () =>
      events.filter((event) => {
        const eventDate = new Date(`${event.date}T${event.time}`);
        return eventDate >= now;
      }).length,
    [events, now],
  );

  const manualAssignees = useMemo(() => {
    const seen = new Set<string>();
    const out: ResponsibilityAssignee[] = [];
    for (const ev of events) {
      for (const r of ev.responsibilities) {
        for (const assignee of r.assignees) {
          if (assignee.type !== "external") continue;
          const key = assignee.name.trim().toLowerCase();
          if (!key || seen.has(key)) continue;
          seen.add(key);
          out.push(assignee);
        }
      }
    }
    return out;
  }, [events]);

  const resolveDefinitionPool = useCallback(
    (definition: ResponsibilityDefinition): ResolvedPool => {
      const members = (organization?.members ?? []).map((member) => ({
        memberId: member.id,
      }));
      const teamDirectory = teams.map((team) => ({
        id: team.id,
        memberIds: team.memberIds,
      }));
      return resolvePool({
        teamIds: definition.teamIds,
        memberIds: definition.memberIds,
        members,
        teams: teamDirectory,
        knownMemberIds: members.map((member) => member.memberId),
      });
    },
    [organization?.members, teams],
  );

  const suggestAssignments = useCallback(
    (eventId: string, definitionId: string): SuggestAssignmentsResult | null => {
      const event = events.find((candidate) => candidate.id === eventId);
      const definition = definitionsById[definitionId];
      if (!event || !definition || definition.archivedAt) return null;

      const pool = resolveDefinitionPool(definition);
      const history = buildResponsibilityHistory(events, definitionId, {
        beforeDate: event.date,
        excludeEventId: eventId,
      });
      const result = suggestAssignment({
        definition,
        pool,
        event: {
          id: event.id,
          date: event.date,
          type: event.type,
          time: event.time,
          durationMinutes: event.durationMinutes,
          title: event.title,
        },
        history,
        unavailableMemberIds: unavailableMemberIdsForDate(blockouts, event.date),
        excludedMemberIds: exclusiveMemberIdsForEvent(event, definition),
        resolveRulePool: (rule) =>
          rule.pool
            ? resolvePool({
                teamIds: rule.pool.teamIds,
                memberIds: rule.pool.memberIds,
                members: (organization?.members ?? []).map((member) => ({
                  memberId: member.id,
                })),
                teams: teams.map((team) => ({ id: team.id, memberIds: team.memberIds })),
                knownMemberIds: (organization?.members ?? []).map((member) => member.id),
              })
            : pool,
      });

      return {
        definitionId,
        memberIds: result.memberIds,
        reason: result.reason,
        pool,
        historySize: history.length,
        conflicts: findAssignmentConflicts(events, eventId, result.memberIds, definitionId, {
          exclusiveDefinitionIds: definition.incompatibleDefinitionIds,
        }),
        strategy: result.strategy,
        ...(result.ruleId ? { ruleId: result.ruleId } : {}),
      };
    },
    [blockouts, definitionsById, events, organization?.members, resolveDefinitionPool, teams],
  );

  const getUnavailableMemberIds = useCallback(
    (date: string) => unavailableMemberIdsForDate(blockouts, date),
    [blockouts],
  );

  const assertAssignmentsAllowed = useCallback(
    async (date: string, assignees: ResponsibilityAssignee[] | undefined) => {
      const unavailable = new Set(unavailableMemberIdsForDate(blockouts, date));
      const memberIds = [
        ...new Set(
          (assignees ?? []).flatMap((assignee) =>
            assignee.type === "member" && unavailable.has(assignee.memberId)
              ? [assignee.memberId]
              : [],
          ),
        ),
      ];
      for (const memberId of memberIds) {
        let behavior = conflictBehaviorCache.get(memberId);
        if (!behavior) {
          try {
            behavior = (await availabilityApi.getSettings(memberId)).conflictBehavior;
            conflictBehaviorCache.set(memberId, behavior);
          } catch {
            behavior = "warn";
          }
        }
        if (behavior === "block") {
          throw new Error(t("hooks.agenda.assignmentBlocked"));
        }
      }
    },
    [blockouts, t],
  );

  const getAssignmentConflicts = useCallback(
    (eventId: string, definitionId: string, memberIds: string[]) =>
      findAssignmentConflicts(events, eventId, memberIds, definitionId, {
        exclusiveDefinitionIds: definitionsById[definitionId]?.incompatibleDefinitionIds,
      }),
    [definitionsById, events],
  );

  const addEvent = useCallback(
    async (
      input: Omit<AgendaEvent, "id" | "reminder" | "responsibilities"> & {
        reminder?: ReminderSettings;
      },
    ): Promise<string> => {
      setIsCreating(true);
      try {
        validateAgendaEventRules(input);
        const db = await getDatabase();
        const timestamp = new Date().toISOString();
        const event = {
          id: newId("evt"),
          date: input.date,
          title: input.title.trim(),
          type: input.type,
          time: input.time,
          durationMinutes: input.durationMinutes,
          location: input.location ?? null,
          notes: input.notes ?? null,
          color: input.color ?? "blue",
          reminder: input.reminder ?? DEFAULT_REMINDER,
          linkedServiceId: input.linkedServiceId ?? null,
          responsibilities: [],
          createdAt: timestamp,
          updatedAt: timestamp,
          isDeleted: false,
          purgeAt: null,
          _deleted: false,
        };

        await db.agendaEvents.insert(event);
        showToast(t("hooks.agenda.created"), "success");
        track("agenda_event_created");
        return event.id;
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err) {
          const msg = (err as Error).message;
          showToast(msg || t("hooks.agenda.saveError", { error: "" }), "error");
        }
        throw err;
      } finally {
        setIsCreating(false);
      }
    },
    [showToast, t, track],
  );

  const updateEvent = useCallback(
    async (
      id: string,
      patch: Partial<AgendaEvent>,
      options: { silent?: boolean } = {},
    ): Promise<void> => {
      setIsUpdating(true);
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(id).exec();
        if (!doc) {
          showToast(t("hooks.agenda.saveError", { error: "Event not found" }), "error");
          throw new Error("Event not found");
        }

        validateAgendaEventRules({
          title: patch.title ?? doc.title,
          date: patch.date ?? doc.date,
          type: patch.type ?? doc.type,
          time: patch.time ?? doc.time,
          durationMinutes: patch.durationMinutes ?? doc.durationMinutes,
        });

        const timestamp = new Date().toISOString();
        const next: Partial<AgendaEventDocType> = {
          updatedAt: timestamp,
          _deleted: false,
        };
        if (patch.title !== undefined) next.title = patch.title;
        if (patch.date !== undefined) next.date = patch.date;
        if (patch.type !== undefined) next.type = patch.type;
        if (patch.time !== undefined) next.time = patch.time;
        if (patch.durationMinutes !== undefined) next.durationMinutes = patch.durationMinutes;
        if (patch.location !== undefined) next.location = patch.location ?? null;
        if (patch.notes !== undefined) next.notes = patch.notes ?? null;
        if (patch.color !== undefined) next.color = patch.color ?? null;
        if (patch.linkedServiceId !== undefined)
          next.linkedServiceId = patch.linkedServiceId ?? null;
        if (patch.reminder !== undefined) next.reminder = patch.reminder;
        if (patch.responsibilities !== undefined) next.responsibilities = patch.responsibilities;

        await doc.patch(next);
        if (!options.silent) showToast(t("hooks.agenda.updated"), "success");
        track("agenda_event_updated");
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err) {
          const msg = (err as Error).message;
          showToast(msg || t("hooks.agenda.saveError", { error: "" }), "error");
        }
        throw err;
      } finally {
        setIsUpdating(false);
      }
    },
    [showToast, t, track],
  );

  const deleteEvent = useCallback(
    async (id: string): Promise<void> => {
      setIsDeleting(true);
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(id).exec();
        if (doc) {
          await doc.patch({
            isDeleted: true,
            purgeAt: getPurgeAt(),
            updatedAt: new Date().toISOString(),
          });
        }
        showToast(t("hooks.agenda.deleted"), "info");
        track("agenda_event_deleted");
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.deleteError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      } finally {
        setIsDeleting(false);
      }
    },
    [showToast, t, track],
  );

  const restoreEvent = useCallback(
    async (id: string): Promise<void> => {
      setIsRestoring(true);
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(id).exec();
        if (doc) {
          await doc.patch({
            isDeleted: false,
            purgeAt: null,
            updatedAt: new Date().toISOString(),
          });
        }
        showToast(t("hooks.agenda.restored"), "success");
        track("agenda_event_restored");
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.saveError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      } finally {
        setIsRestoring(false);
      }
    },
    [showToast, t, track],
  );

  const setResponsibilities = useCallback(
    async (eventId: string, responsibilities: ResponsibilityAssignment[]): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
        const previous = new Map(
          doc.responsibilities.map((entry) => [
            entry.id,
            new Set(entry.assignees.map(assigneeKey)),
          ]),
        );
        const newlyAssigned = responsibilities.flatMap((entry) => {
          const known = previous.get(entry.id) ?? new Set<string>();
          return entry.assignees.filter((assignee) => !known.has(assigneeKey(assignee)));
        });
        if (newlyAssigned.length > 0) await assertAssignmentsAllowed(doc.date, newlyAssigned);
        await doc.patch({
          responsibilities,
          updatedAt: new Date().toISOString(),
        });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err) {
          const msg = (err as Error).message;
          showToast(msg || t("hooks.agenda.saveError", { error: "" }), "error");
        }
        throw err;
      }
    },
    [assertAssignmentsAllowed, showToast, t],
  );

  const addResponsibility = useCallback(
    async (
      eventId: string,
      definitionId: string,
      assignees: ResponsibilityAssignee[] = [],
      options: {
        source?: ResponsibilitySource;
        status?: ResponsibilityStatus;
        ruleId?: string;
      } = {},
    ): Promise<string> => {
      const id = newId("resp");
      const nextAssignees = assignees.map((assignee) =>
        assignee.notified === undefined ? { ...assignee, notified: false } : assignee,
      );
      const responsibility: ResponsibilityAssignment = {
        id,
        definitionId,
        assignees: nextAssignees,
        source: options.source ?? "manual",
        status: aggregateResponsibilityStatus(nextAssignees, options.status ?? "pending"),
        ...(options.ruleId ? { ruleId: options.ruleId } : {}),
      };
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) throw new Error("Event not found");
        if (nextAssignees.length > 0) await assertAssignmentsAllowed(doc.date, nextAssignees);
        const existing = doc.responsibilities.find((entry) => entry.definitionId === definitionId);
        const existingDeclined =
          existing?.status === "declined" ||
          existing?.assignees.some(
            (assignee) => assignee.type === "member" && assignee.responseStatus === "declined",
          );
        if (
          existing &&
          existing.source === "manual" &&
          existing.assignees.length > 0 &&
          options.source?.startsWith("auto:") &&
          !existingDeclined
        ) {
          throw new Error("Auto suggestions cannot replace manual assignments");
        }
        const nextResponsibilities = existing
          ? doc.responsibilities.map((entry) =>
              entry.definitionId === definitionId
                ? { ...entry, ...responsibility, id: entry.id }
                : entry,
            )
          : [...doc.responsibilities, responsibility];
        await doc.patch({
          responsibilities: nextResponsibilities,
          updatedAt: new Date().toISOString(),
        });
        track("agenda_responsibility_added", { assignee_count: assignees.length });
        return existing ? existing.id : id;
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.saveError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      }
    },
    [assertAssignmentsAllowed, showToast, t, track],
  );

  const updateResponsibilityAssignees = useCallback(
    async (eventId: string, respId: string, assignees: ResponsibilityAssignee[]): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
        const previous = doc.responsibilities.find((r) => r.id === respId)?.assignees ?? [];
        const known = new Set(previous.map(assigneeKey));
        const newlyAssigned = assignees.filter((assignee) => !known.has(assigneeKey(assignee)));
        if (newlyAssigned.length > 0) await assertAssignmentsAllowed(doc.date, newlyAssigned);
        const currentAssignees = assignees.map((assignee) =>
          known.has(assigneeKey(assignee)) ? assignee : { ...assignee, notified: false },
        );
        await doc.patch({
          responsibilities: doc.responsibilities.map((r) => {
            if (r.id !== respId) return r;
            const merged = mergeAssigneeNotificationState(previous, currentAssignees);
            return {
              ...r,
              assignees: merged,
              status: aggregateResponsibilityStatus(merged, r.status),
              source: "manual",
              ruleId: undefined,
            };
          }),
          updatedAt: new Date().toISOString(),
        });
        track("agenda_responsibility_assignees_changed", { assignee_count: assignees.length });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.saveError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      }
    },
    [assertAssignmentsAllowed, showToast, t, track],
  );

  const setResponsibilityStatus = useCallback(
    async (eventId: string, respId: string, status: ResponsibilityStatus): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
        await doc.patch({
          responsibilities: doc.responsibilities.map((r) =>
            r.id === respId ? { ...r, status } : r,
          ),
          updatedAt: new Date().toISOString(),
        });
        track("agenda_responsibility_status_changed", { status });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.saveError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      }
    },
    [showToast, t, track],
  );

  const removeResponsibility = useCallback(
    async (eventId: string, respId: string): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
        await doc.patch({
          responsibilities: doc.responsibilities.filter((r) => r.id !== respId),
          updatedAt: new Date().toISOString(),
        });
        track("agenda_responsibility_removed");
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.saveError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      }
    },
    [showToast, t, track],
  );

  const markResponsibilityNotified = useCallback(
    async (eventId: string, respId: string): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
        await doc.patch({
          responsibilities: doc.responsibilities.map((r) =>
            r.id === respId
              ? {
                  ...r,
                  assignees: r.assignees.map((assignee) => ({ ...assignee, notified: true })),
                }
              : r,
          ),
          updatedAt: new Date().toISOString(),
        });
      } catch (err: unknown) {
        if (err && typeof err === "object" && "message" in err)
          showToast(
            t("hooks.agenda.saveError", {
              error: (err as Error).message || "",
            }),
            "error",
          );
        throw err;
      }
    },
    [showToast, t],
  );

  return {
    events,
    responsibilities: definitions,
    categories: definitions,
    definitions,
    definitionsById,
    upcomingEventCount,
    isLoading,
    isError,
    reload,
    definitionsLoading: cachedDefinitions === null,
    manualAssignees,
    getEventsForDate,
    getResponsibilitiesForEvent,
    resolveDefinitionPool,
    suggestAssignments,
    getUnavailableMemberIds,
    getAssignmentConflicts,
    addEvent,
    updateEvent,
    deleteEvent,
    restoreEvent,
    setResponsibilities,
    addResponsibility,
    updateResponsibilityAssignees,
    setResponsibilityStatus,
    removeResponsibility,
    markResponsibilityNotified,
    isCreating,
    isUpdating,
    isDeleting,
    isRestoring,
  };
}

export type UseAgendaReturn = ReturnType<typeof useAgenda>;
