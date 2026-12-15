// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useMemo, useRef, useState } from "react";
import { formatLongDate } from "../../agendaDate";
import {
  bulletList,
  collectEventMembers,
  collectUnnotifiedAssignments,
  markMembersNotified,
  type AssignmentGroup,
} from "../../agendaNotify";
import {
  assignmentRequestsApi,
  availabilityApi,
  notificationsApi,
  type NotificationType,
  type SendNotificationsResult,
} from "../../api";
import type { AgendaEvent, ResponsibilityDefinition } from "../../types";
import { useWorkspaceDataBindings } from "../context";
import type { UseAgendaReturn } from "./useAgenda";
import { useAvailability } from "./useAvailability";

export type PendingUpdateChanges = {
  date?: boolean;
  location?: boolean;
};

type DeliverOptions = {
  type: NotificationType;
  targetEvent: AgendaEvent;
  groups: AssignmentGroup[];
  title: string;
  buildBody: (labels: string[]) => string;
  buildData?: (labels: string[]) => Record<string, string>;
};

type DeliverOutcome = {
  result: SendNotificationsResult;
  succeededMemberIds: string[];
};

export function useAgendaNotifications(options: {
  event: AgendaEvent | undefined;
  store: UseAgendaReturn;
  definitionsById: Record<string, ResponsibilityDefinition>;
  canNotify?: boolean;
}) {
  const { event, store, definitionsById } = options;
  const {
    organization,
    showToast,
    t,
    tc: boundTc,
    canNotify: boundCanNotify,
  } = useWorkspaceDataBindings();
  const canNotify = options.canNotify ?? boundCanNotify ?? false;
  const tc = useCallback(
    (key: string, count: number, vars?: Record<string, string | number>) =>
      boundTc
        ? boundTc(key, count, vars)
        : t(`${key}.${count === 1 ? "one" : "other"}`, { ...vars, count }),
    [boundTc, t],
  );

  const [changed, setChanged] = useState<Record<string, PendingUpdateChanges>>({});
  const [isNotifying, setIsNotifying] = useState(false);
  const notifyRequestInFlight = useRef(false);
  const { isUnavailable } = useAvailability();

  const userIdByMemberId = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of organization?.members ?? []) {
      map.set(member.id, member.userId);
    }
    return map;
  }, [organization]);

  const isReachable = useCallback(
    (memberId: string) => userIdByMemberId.has(memberId),
    [userIdByMemberId],
  );

  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const agendaHref = `${slugPrefix}/events`;

  const pendingAssignments = useMemo(
    () =>
      event
        ? collectUnnotifiedAssignments(
            event,
            definitionsById,
            t("agenda.responsibility"),
            isReachable,
          )
        : [],
    [event, definitionsById, t, isReachable],
  );

  const unnotifiedCount = pendingAssignments.length;
  const pendingDate = !!event && changed[event.id]?.date === true;
  const pendingLocation = !!event && changed[event.id]?.location === true;

  const markChanged = useCallback((eventId: string, fields: PendingUpdateChanges) => {
    setChanged((prev) => ({
      ...prev,
      [eventId]: { ...prev[eventId], ...fields },
    }));
  }, []);

  const clearChanged = useCallback((eventId: string) => {
    setChanged((prev) => {
      if (!prev[eventId]) return prev;
      const next = { ...prev };
      delete next[eventId];
      return next;
    });
  }, []);

  const formatEventDate = useCallback(
    (target: AgendaEvent) =>
      `${formatLongDate(target.date, t)} ${t("agenda.notify.atTime", {
        time: target.time,
      })}`,
    [t],
  );

  const deliver = useCallback(
    async (opts: DeliverOptions): Promise<DeliverOutcome | null> => {
      const memberByUserId = new Map<string, string>();
      const recipients = [];

      for (const group of opts.groups) {
        const userId = userIdByMemberId.get(group.memberId);
        if (!userId) continue;
        memberByUserId.set(userId, group.memberId);
        recipients.push({
          userId,
          description: opts.buildBody(group.labels),
          ...(opts.buildData ? { data: opts.buildData(group.labels) } : {}),
        });
      }

      if (recipients.length === 0) return null;

      const result = await notificationsApi.send({
        type: opts.type,
        recipients,
        title: opts.title,
        href: agendaHref,
        data: {
          eventId: opts.targetEvent.id,
          date: opts.targetEvent.date,
          title: opts.targetEvent.title,
        },
      });

      return {
        result,
        succeededMemberIds: result.succeededUserIds
          .map((userId) => memberByUserId.get(userId))
          .filter((memberId): memberId is string => !!memberId),
      };
    },
    [userIdByMemberId, agendaHref],
  );

  const report = useCallback(
    (result: SendNotificationsResult) => {
      if (result.sent === 0) {
        showToast(
          t("agenda.notify.sendError", {
            error: result.failed[0]?.error || "",
          }),
          "error",
        );
      } else if (result.failed.length === 0) {
        showToast(tc("agenda.notify.sentCount", result.sent), "success");
      } else {
        showToast(
          t("agenda.notify.sentPartial", {
            sent: result.sent,
            failed: result.failed.length,
          }),
          "warning",
        );
      }
    },
    [showToast, t, tc],
  );

  const notifyAssignments = useCallback(async () => {
    if (!event || isNotifying || notifyRequestInFlight.current) return;
    if (!canNotify) {
      showToast(t("agenda.notify.noPermission"), "error");
      return;
    }
    if (pendingAssignments.length === 0) {
      showToast(t("agenda.notify.noRecipients"), "info");
      return;
    }

    notifyRequestInFlight.current = true;
    setIsNotifying(true);
    try {
      const outcome = await assignmentRequestsApi.notify(event.id);

      if (outcome.requested > 0 && outcome.failed.length === 0) {
        showToast(tc("agenda.notify.sentCount", outcome.requested), "success");
      } else if (outcome.requested > 0) {
        showToast(
          t("agenda.notify.sentPartial", {
            sent: outcome.requested,
            failed: outcome.failed.length,
          }),
          "warning",
        );
      } else if (outcome.alreadyRequested > 0 && outcome.failed.length === 0) {
        showToast(t("agenda.notify.assignmentAlreadySent"), "info");
      } else if (outcome.failed.length > 0) {
        showToast(
          t("agenda.notify.sendError", {
            error: outcome.failed[0]?.error || "",
          }),
          "error",
        );
      } else {
        showToast(t("agenda.notify.noRecipients"), "info");
        return;
      }

      const deliveredMemberIds = [
        ...new Set(
          [...outcome.notifiedAssignments, ...outcome.alreadyRequestedAssignments].map(
            (entry) => entry.memberId,
          ),
        ),
      ];
      if (deliveredMemberIds.length > 0) {
        await store.setResponsibilities(
          event.id,
          markMembersNotified(event.responsibilities, deliveredMemberIds),
        );
      }

      const conflicted = [
        ...new Set(
          outcome.notifiedAssignments
            .map((entry) => entry.memberId)
            .filter((memberId) => isUnavailable(memberId, event.date)),
        ),
      ];
      if (conflicted.length > 0) {
        const enabled = await Promise.all(
          conflicted.map(async (memberId) => {
            try {
              const settings = await availabilityApi.getSettings(memberId);
              return settings.conflictNotifications ? memberId : null;
            } catch {
              return null;
            }
          }),
        );
        const recipientIds = enabled.filter((memberId): memberId is string => !!memberId);
        if (recipientIds.length > 0) {
          try {
            await deliver({
              type: "assignment_conflict",
              targetEvent: event,
              groups: recipientIds.map((memberId) => ({ memberId, labels: [] })),
              title: t("agenda.notify.conflictTitle", { event: event.title }),
              buildBody: () =>
                t("agenda.notify.conflictBody", {
                  event: event.title,
                  date: formatEventDate(event),
                }),
            });
          } catch {
            // Ignore conflict notice failures so the assignment result still lands.
          }
        }
      }
    } catch (err) {
      showToast(
        t("agenda.notify.sendError", {
          error: (err as Error).message || "",
        }),
        "error",
      );
    } finally {
      notifyRequestInFlight.current = false;
      setIsNotifying(false);
    }
  }, [
    event,
    isNotifying,
    canNotify,
    pendingAssignments,
    deliver,
    formatEventDate,
    store,
    showToast,
    t,
    tc,
    isUnavailable,
  ]);

  const notifyUpdate = useCallback(async () => {
    if (!event || isNotifying) return;
    if (!canNotify) {
      showToast(t("agenda.notify.noPermission"), "error");
      return;
    }

    const flags = changed[event.id] ?? {};
    if (!flags.date && !flags.location) return;

    const memberIds = collectEventMembers(event, isReachable);
    if (memberIds.length === 0) {
      showToast(t("agenda.notify.noRecipients"), "info");
      return;
    }

    const both = !!flags.date && !!flags.location;
    const type: NotificationType = both
      ? "service_updated"
      : flags.date
        ? "service_date_changed"
        : "service_location_changed";

    const dateText = formatEventDate(event);
    const locationText = event.location?.trim() || "—";
    const title = both
      ? t("agenda.notify.updateTitle", { event: event.title })
      : flags.date
        ? t("agenda.notify.dateTitle", { event: event.title })
        : t("agenda.notify.locationTitle", { event: event.title });
    const body = both
      ? t("agenda.notify.updateBody", {
          date: dateText,
          location: locationText,
        })
      : flags.date
        ? t("agenda.notify.dateBody", { date: dateText })
        : t("agenda.notify.locationBody", { location: locationText });

    setIsNotifying(true);
    try {
      const outcome = await deliver({
        type,
        targetEvent: event,
        groups: memberIds.map((memberId) => ({ memberId, labels: [] })),
        title,
        buildBody: () => body,
      });

      if (!outcome) {
        showToast(t("agenda.notify.noRecipients"), "info");
        return;
      }

      report(outcome.result);

      if (outcome.result.sent > 0 && outcome.result.failed.length === 0) {
        clearChanged(event.id);
      }
    } catch (err) {
      showToast(
        t("agenda.notify.sendError", {
          error: (err as Error).message || "",
        }),
        "error",
      );
    } finally {
      setIsNotifying(false);
    }
  }, [
    event,
    isNotifying,
    canNotify,
    changed,
    isReachable,
    deliver,
    formatEventDate,
    clearChanged,
    report,
    showToast,
    t,
  ]);

  const notifyRemoval = useCallback(
    async (groups: AssignmentGroup[]): Promise<boolean> => {
      if (!event || isNotifying) return false;
      if (!canNotify) {
        showToast(t("agenda.notify.noPermission"), "error");
        return false;
      }
      if (groups.length === 0) {
        showToast(t("agenda.notify.noRecipients"), "info");
        return false;
      }

      setIsNotifying(true);
      try {
        const outcome = await deliver({
          type: "assignment_removed",
          targetEvent: event,
          groups,
          title: t("agenda.notify.removalTitle", { event: event.title }),
          buildBody: (labels) =>
            t("agenda.notify.removalBody", {
              event: event.title,
              date: formatEventDate(event),
              list: bulletList(labels),
            }),
          buildData: (labels) => ({ removed: bulletList(labels) }),
        });

        if (!outcome) {
          showToast(t("agenda.notify.noRecipients"), "info");
          return false;
        }

        report(outcome.result);
        return outcome.result.sent > 0;
      } catch (err) {
        showToast(
          t("agenda.notify.sendError", {
            error: (err as Error).message || "",
          }),
          "error",
        );
        return false;
      } finally {
        setIsNotifying(false);
      }
    },
    [event, isNotifying, canNotify, deliver, formatEventDate, report, showToast, t],
  );

  const notifyEventCancelled = useCallback(
    async (targetEvent: AgendaEvent, groups: AssignmentGroup[]): Promise<boolean> => {
      if (isNotifying) return false;
      if (!canNotify) {
        showToast(t("agenda.notify.noPermission"), "error");
        return false;
      }
      if (groups.length === 0) {
        showToast(t("agenda.notify.noRecipients"), "info");
        return false;
      }

      setIsNotifying(true);
      try {
        const outcome = await deliver({
          type: "event_cancelled",
          targetEvent,
          groups,
          title: t("agenda.notify.eventCancelledTitle", {
            event: targetEvent.title,
          }),
          buildBody: () =>
            t("agenda.notify.eventCancelledBody", {
              event: targetEvent.title,
              date: formatEventDate(targetEvent),
            }),
        });

        if (!outcome) {
          showToast(t("agenda.notify.noRecipients"), "info");
          return false;
        }

        report(outcome.result);
        return outcome.result.sent > 0;
      } catch (err) {
        showToast(
          t("agenda.notify.sendError", {
            error: (err as Error).message || "",
          }),
          "error",
        );
        return false;
      } finally {
        setIsNotifying(false);
      }
    },
    [isNotifying, canNotify, deliver, formatEventDate, report, showToast, t],
  );

  return {
    canNotify,
    isNotifying,
    unnotifiedCount,
    pendingDate,
    pendingLocation,
    markChanged,
    notifyAssignments,
    notifyUpdate,
    notifyRemoval,
    notifyEventCancelled,
  };
}

export type UseAgendaNotificationsReturn = ReturnType<typeof useAgendaNotifications>;
