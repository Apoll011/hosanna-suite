/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAuth } from "@/src/contexts/AuthContext";
import { useSync } from "@/src/contexts/SyncContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { usePlanningSettings } from "@/src/hooks/usePersonalSettings";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { planningPagePath } from "@/src/routes/routePaths";
import { BlockoutEditor } from "@/src/components/availability/BlockoutEditor";
import {
  AvailabilityMonthCalendar,
  getMonthGridDateRange,
  UserSelectDropdown,
  type IUser,
} from "@hosanna/calendar";
import { Badge, Button, EmptyState, Spinner, Surface, useCanAny } from "@hosanna/ui";
import type { AvailabilityBlockout } from "@hosanna/workspace-data/types";
import { blockoutOccursInRange, blockoutOccursOn } from "@hosanna/workspace-data";
import { availabilityApi } from "@hosanna/workspace-data/api";
import { useAgenda, useAvailability } from "@hosanna/workspace-data/react";
import {
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Pencil,
  Plus,
  Repeat,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayKey(): string {
  return dateKey(new Date());
}

function recurrenceLabel(
  blockout: AvailabilityBlockout,
  t: ReturnType<typeof useI18n>["t"],
): string {
  if (blockout.recurrence === "weekly") return t("availability.recurrenceWeekly");
  if (blockout.recurrence === "monthlyNthWeekday") return t("availability.recurrenceMonthly");
  return t("availability.recurrenceNone");
}

export const AvailabilityPage: React.FC = () => {
  const { t, locale, tc } = useI18n();
  const { showToast } = useSync();
  const { organization, user } = useAuth();
  const { navigate } = useAppNavigate();
  const { memberId } = useParams<{ memberId?: string }>();
  const { blockouts, isLoading } = useAvailability();
  const { events } = useAgenda();
  const { granted: canViewAll, loading: permissionsLoading } = useCanAny([
    "availability.view",
    "availability.manage",
  ]);
  const { granted: canManage } = useCanAny(["availability.manage"]);

  const now = new Date();
  const [viewMonth, setViewMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, AvailabilityBlockout>>({});
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBlockout, setEditingBlockout] = useState<AvailabilityBlockout | null>(null);

  const { settings: planningSettings } = usePlanningSettings();
  const weekStartsOn =
    planningSettings.weekStartsOn ??
    (organization?.metadata?.settings?.general?.weekStartsOn as number | undefined) ??
    1;
  const members = useMemo(() => organization?.members ?? [], [organization?.members]);
  const selfMember = members.find((member) => member.userId === user?.id);
  const selectedMember = canViewAll
    ? members.find((member) => member.id === memberId)
    : selfMember && memberId === selfMember.id
      ? selfMember
      : undefined;
  const activeMemberId = canViewAll ? selectedMember?.id : selfMember?.id;

  const memberName = (id: string) =>
    members.find((member) => member.id === id)?.user.name ?? t("availability.memberFallback");

  const range = useMemo(
    () => getMonthGridDateRange(viewMonth, weekStartsOn),
    [viewMonth, weekStartsOn],
  );

  const mergedBlockouts = useMemo(() => {
    const rows = blockouts
      .filter((blockout) => !deletedIds[blockout.id])
      .map((blockout) => overrides[blockout.id] ?? blockout);
    for (const [id, blockout] of Object.entries(overrides)) {
      if (!blockouts.some((row) => row.id === id) && !deletedIds[id]) rows.push(blockout);
    }
    return rows;
  }, [blockouts, deletedIds, overrides]);

  const relevantBlockouts = useMemo(
    () =>
      activeMemberId
        ? mergedBlockouts.filter((blockout) => blockout.memberId === activeMemberId)
        : mergedBlockouts,
    [activeMemberId, mergedBlockouts],
  );

  const unavailableDates = useMemo(() => {
    const dates = new Set<string>();
    const start = new Date(`${range.from}T00:00:00`);
    const end = new Date(`${range.to}T00:00:00`);
    for (let cursor = start; cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      const key = dateKey(cursor);
      if (relevantBlockouts.some((blockout) => blockoutOccursOn(blockout, key))) {
        dates.add(key);
      }
    }
    return dates;
  }, [range.from, range.to, relevantBlockouts]);

  const scheduledDates = useMemo(() => {
    const dates = new Set<string>();
    for (const event of events) {
      if (event.date < range.from || event.date > range.to) continue;
      if (!activeMemberId) {
        dates.add(event.date);
        continue;
      }
      const assigned = event.responsibilities?.some((responsibility) =>
        responsibility.assignees?.some(
          (assignee) => assignee.type === "member" && assignee.memberId === activeMemberId,
        ),
      );
      if (assigned) dates.add(event.date);
    }
    return dates;
  }, [activeMemberId, events, range.from, range.to]);

  const monthBlockouts = useMemo(
    () =>
      relevantBlockouts
        .filter((blockout) => blockoutOccursInRange(blockout, range.from, range.to))
        .sort((a, b) =>
          a.startDate === b.startDate
            ? (a.createdAt ?? "").localeCompare(b.createdAt ?? "")
            : a.startDate.localeCompare(b.startDate),
        ),
    [range.from, range.to, relevantBlockouts],
  );

  const dayBlockouts = useMemo(
    () =>
      selectedDate
        ? relevantBlockouts.filter((blockout) => blockoutOccursOn(blockout, selectedDate))
        : [],
    [relevantBlockouts, selectedDate],
  );

  const formatDay = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00.000Z`));

  const formatShort = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00.000Z`));

  const selectMember = (id: string) => {
    if (!organization?.slug) return;
    const base = planningPagePath(organization.slug, "availability");
    navigate(id === "all" ? base : `${base}/${id}`);
    setSelectedDate(null);
  };

  const memberUsers = useMemo<IUser[]>(
    () =>
      members.map((member) => ({
        id: member.id,
        name: member.user.name || member.id,
        picturePath: member.user.image ?? null,
        avatarUrl: member.user.image ?? null,
      })),
    [members],
  );

  const canEditMember = canManage && !!activeMemberId;

  const openEditor = (blockout: AvailabilityBlockout | null) => {
    setEditingBlockout(blockout);
    setEditorOpen(true);
  };

  const deleteBlockout = async (blockout: AvailabilityBlockout) => {
    try {
      await availabilityApi.remove(blockout.id);
      track("availability_blockout_deleted");
      setDeletedIds((prev) => ({ ...prev, [blockout.id]: true }));
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[blockout.id];
        return next;
      });
      showToast(t("availability.editor.deleted"), "success");
    } catch {
      showToast(t("availability.editor.deleteError"), "error");
    }
  };

  if (isLoading || permissionsLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner size="lg" label={t("common.loading")} />
      </div>
    );
  }

  if (!canViewAll && !selfMember) {
    return (
      <div className="flex w-full flex-1 flex-col p-4 sm:p-8">
        <EmptyState
          icon={<ShieldAlert className="h-12 w-12 text-m3-primary opacity-40" />}
          title={t("availability.noPermission")}
          description={t("availability.noPermissionDesc")}
        />
      </div>
    );
  }

  const today = todayKey();

  return (
    <div className="flex w-full flex-1 flex-col gap-3 overflow-y-auto p-2 sm:gap-6 sm:p-8">
      <div className="grid grid-cols-1 gap-3 sm:gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <AvailabilityMonthCalendar
            month={viewMonth}
            onMonthChange={(date) => {
              setViewMonth(date);
              setSelectedDate(null);
            }}
            locale={locale}
            weekStartsOn={weekStartsOn}
            unavailableDates={unavailableDates}
            scheduledDates={scheduledDates}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            headerActions={
              canViewAll ? (
                <UserSelectDropdown
                  users={memberUsers}
                  selectedUserId={activeMemberId ?? "all"}
                  onSelectUser={selectMember}
                  locale={locale}
                  allLabel={t("availability.allMembers")}
                  ariaLabel={t("availability.selectMember")}
                  className="h-9 min-w-0 flex-1 sm:flex-none sm:min-w-44 md:max-w-52"
                />
              ) : undefined
            }
            labels={{
              today: t("availability.today"),
              previousMonth: t("availability.previousMonth"),
              nextMonth: t("availability.nextMonth"),
              unavailable: t("availability.unavailable"),
              scheduled: t("availability.scheduled"),
              todayLegend: t("availability.todayLegend"),
            }}
          />
        </div>

        <div className="relative min-h-0">
          <div className="flex flex-col gap-6 xl:absolute xl:inset-0">
            {selectedDate ? (
              <Surface className="min-w-0 shrink-0" padding="sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-label flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {t("availability.dayDetails", { date: formatDay(selectedDate) })}
                    </p>
                    <p className="text-caption mt-1">
                      {selectedDate === today
                        ? t("availability.todayLegend")
                        : activeMemberId
                          ? memberName(activeMemberId)
                          : t("availability.allMembers")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    aria-label={t("availability.close")}
                    className="rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {dayBlockouts.length === 0 ? (
                  <p className="text-caption mt-3 rounded-lg border border-dashed border-m3-border px-3 py-4 text-center">
                    {t("availability.dayEmpty")}
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {dayBlockouts.map((blockout) => (
                      <li
                        key={blockout.id}
                        className="flex items-start gap-2.5 rounded-xl border border-m3-border/70 bg-m3-card px-3 py-2.5"
                      >
                        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-m3-danger/8 text-m3-danger">
                          {blockout.recurrence === "none" ? (
                            <CalendarDays className="h-3.5 w-3.5" />
                          ) : (
                            <Repeat className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {!activeMemberId ? (
                              <span className="text-sm font-semibold text-m3-text">
                                {memberName(blockout.memberId)}
                              </span>
                            ) : null}
                            <Badge variant="neutral">{recurrenceLabel(blockout, t)}</Badge>
                          </div>
                          {blockout.reason ? (
                            <p className="text-caption mt-0.5">{blockout.reason}</p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Surface>
            ) : null}

            <Surface className="flex min-h-0 flex-1 flex-col" padding="sm">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-m3-text">
                    {activeMemberId ? memberName(activeMemberId) : t("availability.allMembers")}
                  </h3>
                  <p className="text-caption mt-0.5">{t("availability.periodsHint")}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-(--radius-pill) bg-m3-danger/10 px-2 py-1 text-[10px] font-semibold text-m3-danger">
                    {tc("availability.blockedCount", monthBlockouts.length)}
                  </span>
                  {canEditMember ? (
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => openEditor(null)}
                      aria-label={t("availability.addBlockout")}
                      title={t("availability.addBlockout")}
                      className="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:px-0"
                    >
                      <span className="hidden sm:inline">{t("availability.addBlockout")}</span>
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="min-h-0 xl:flex-1 xl:overflow-y-auto">
                {monthBlockouts.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-m3-border px-4 py-8 text-center">
                    <CalendarDays className="mx-auto h-7 w-7 text-m3-secondary opacity-60" />
                    <p className="text-caption mt-2">{t("availability.noBlockouts")}</p>
                  </div>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {monthBlockouts.map((blockout) => (
                      <li
                        key={blockout.id}
                        className="flex items-start gap-2.5 rounded-xl border border-m3-border/70 bg-m3-card px-3 py-2.5"
                      >
                        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-m3-danger/8 text-m3-danger">
                          {blockout.recurrence === "none" ? (
                            <CalendarDays className="h-3.5 w-3.5" />
                          ) : (
                            <Repeat className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-m3-text">
                              {blockout.startDate === blockout.endDate
                                ? formatShort(blockout.startDate)
                                : `${formatShort(blockout.startDate)} ${t("availability.rangeSeparator")} ${formatShort(blockout.endDate)}`}
                            </span>
                            <Badge variant="neutral">{recurrenceLabel(blockout, t)}</Badge>
                          </div>
                          {!activeMemberId ? (
                            <p className="text-caption mt-0.5">{memberName(blockout.memberId)}</p>
                          ) : null}
                          {blockout.reason ? (
                            <p className="text-caption mt-0.5 truncate">{blockout.reason}</p>
                          ) : null}
                        </div>
                        {canEditMember ? (
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEditor(blockout)}
                              aria-label={t("availability.editor.edit")}
                              className="rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteBlockout(blockout)}
                              aria-label={t("availability.editor.delete")}
                              className="rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-danger/10 hover:text-m3-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-m3-secondary" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Surface>
          </div>
        </div>
      </div>

      {editorOpen && activeMemberId && canManage ? (
        <BlockoutEditor
          key={editingBlockout?.id ?? "new"}
          isOpen
          memberId={activeMemberId}
          blockout={editingBlockout}
          onClose={() => {
            setEditorOpen(false);
            setEditingBlockout(null);
          }}
          onSaved={(saved) => {
            setOverrides((prev) => ({ ...prev, [saved.id]: saved }));
            setDeletedIds((prev) => {
              const next = { ...prev };
              delete next[saved.id];
              return next;
            });
            showToast(t("availability.editor.saved"), "success");
          }}
          onDeleted={(id) => {
            setDeletedIds((prev) => ({ ...prev, [id]: true }));
            setOverrides((prev) => {
              const next = { ...prev };
              delete next[id];
              return next;
            });
            showToast(t("availability.editor.deleted"), "success");
          }}
        />
      ) : null}
    </div>
  );
};
