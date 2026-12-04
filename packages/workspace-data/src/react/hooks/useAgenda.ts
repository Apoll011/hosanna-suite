// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useEffect, useMemo, useState } from "react";
import { mergeAssigneeNotificationState } from "../../agendaNotify";
import {
  getDatabase,
  getPurgeAt,
  validateAgendaEventRules,
  type AgendaEventDocType,
} from "../../db";
import type {
  AgendaEvent,
  ReminderSettings,
  ResponsibilityAssignee,
  ResponsibilityAssignment,
  ResponsibilityDefinition,
  ResponsibilitySource,
  ResponsibilityStatus,
} from "../../types";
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

const bySortOrder = (a: ResponsibilityDefinition, b: ResponsibilityDefinition) =>
  a.sortOrder === b.sortOrder ? a.label.localeCompare(b.label) : a.sortOrder - b.sortOrder;

export function useAgenda() {
  const { organization, showToast, t, track } = useWorkspaceDataBindings();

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
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let isSubscribed = true;
    let rxSub: { unsubscribe: () => void } | null = null;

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
      } catch (err) {
        console.error("Failed to query agenda events from RxDB", err);
        if (!isSubscribed) return;
        setIsError(true);
        setIsLoading(false);
      }
    }

    void subscribeEvents();

    return () => {
      isSubscribed = false;
      if (rxSub) rxSub.unsubscribe();
    };
  }, [reloadKey]);

  const reload = useCallback(() => {
    setIsError(false);
    setIsLoading(true);
    setReloadKey((value) => value + 1);
  }, []);

  const categories = settings.agenda.responsibilityCategories;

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
    const out: Assignee[] = [];
    for (const ev of events) {
      for (const r of ev.responsibilities) {
        for (const a of r.assignees) {
          if (a.memberId) continue;
          const key = a.name.trim().toLowerCase();
          if (!key || seen.has(key)) continue;
          seen.add(key);
          out.push(a);
        }
      }
    }
    return out;
  }, [events]);

  const persistedCategoryIds = useMemo(
    () => new Set(savedSettings.agenda.responsibilityCategories.map((c) => c.id)),
    [savedSettings.agenda.responsibilityCategories],
  );

  useEffect(() => {
    if (!organization) return;
    let cancelled = false;

    void (async () => {
      try {
        const db = await getDatabase();
        if (cancelled) return;

        const live = await db.agendaEvents
          .find({
            selector: { isDeleted: { $ne: true } },
          })
          .exec();

        const timestamp = new Date().toISOString();
        for (const doc of live) {
          const kept = doc.responsibilities.filter((r) => persistedCategoryIds.has(r.categoryId));
          if (kept.length !== doc.responsibilities.length) {
            await doc.patch({
              responsibilities: kept,
              updatedAt: timestamp,
            });
          }
        }
      } catch (err) {
        console.error("Failed to scrub agenda responsibilities", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [organization, persistedCategoryIds]);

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
    async (eventId: string, responsibilities: Responsibility[]): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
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
    [showToast, t],
  );

  const addResponsibility = useCallback(
    async (eventId: string, categoryId: string, assignees: Assignee[] = []): Promise<string> => {
      const id = newId("resp");
      const responsibility: Responsibility = {
        id,
        categoryId,
        assignees: assignees.map((a) => (a.notified === undefined ? { ...a, notified: false } : a)),
      };
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) throw new Error("Event not found");
        await doc.patch({
          responsibilities: [...doc.responsibilities, responsibility],
          updatedAt: new Date().toISOString(),
        });
        track("agenda_responsibility_added", { assignee_count: assignees.length });
        return id;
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

  const updateResponsibilityAssignees = useCallback(
    async (eventId: string, respId: string, assignees: Assignee[]): Promise<void> => {
      try {
        const db = await getDatabase();
        const doc = await db.agendaEvents.findOne(eventId).exec();
        if (!doc) return;
        const previous = doc.responsibilities.find((r) => r.id === respId)?.assignees ?? [];
        await doc.patch({
          responsibilities: doc.responsibilities.map((r) =>
            r.id === respId
              ? {
                  ...r,
                  assignees: mergeAssigneeNotificationState(previous, assignees),
                }
              : r,
          ),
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

  return {
    events,
    upcomingEventCount,
    isLoading,
    isError,
    reload,
    categories,
    manualAssignees,
    getEventsForDate,
    getResponsibilitiesForEvent,
    addEvent,
    updateEvent,
    deleteEvent,
    restoreEvent,
    setResponsibilities,
    addResponsibility,
    updateResponsibilityAssignees,
    removeResponsibility,
    isCreating,
    isUpdating,
    isDeleting,
    isRestoring,
  };
}

export type UseAgendaReturn = ReturnType<typeof useAgenda>;
