/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAuth } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";
import { planningPagePath } from "@/src/routes/routePaths";
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Spinner,
  Surface,
  useCanAny,
} from "@hosanna/ui";
import type { AvailabilityBlockout } from "@hosanna/workspace-data/types";
import { blockoutOccursInRange, blockoutsByDate } from "@hosanna/workspace-data";
import { useAvailability } from "@hosanna/workspace-data/react";
import { CalendarDays, ChevronLeft, ChevronRight, ShieldAlert, UserRound, X } from "lucide-react";
import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function todayKey(): string {
  const now = new Date();
  return dateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function monthCells(year: number, month: number, weekStartsOn: number) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ date: string; day: number; currentMonth: boolean }> = [];
  for (let index = 0; index < 42; index += 1) {
    const dayOffset = index - offset;
    const date = new Date(year, month, 1 + dayOffset);
    cells.push({
      date: dateKey(date.getFullYear(), date.getMonth(), date.getDate()),
      day: date.getDate(),
      currentMonth: date.getMonth() === month,
    });
  }
  return cells;
}

type Translate = ReturnType<typeof useI18n>["t"];

function recurrenceLabel(blockout: AvailabilityBlockout, t: Translate): string {
  if (blockout.recurrence === "weekly") return t("availability.recurrenceWeekly");
  if (blockout.recurrence === "monthlyNthWeekday") return t("availability.recurrenceMonthly");
  return t("availability.recurrenceNone");
}

export const AvailabilityPage: React.FC = () => {
  const { t, locale, tc } = useI18n();
  const { organization, user } = useAuth();
  const { navigate } = useAppNavigate();
  const { memberId } = useParams<{ memberId?: string }>();
  const { blockouts, isLoading, forRange } = useAvailability();
  const { granted: canViewAll, loading: permissionsLoading } = useCanAny([
    "availability.view",
    "availability.manage",
  ]);

  const now = new Date();
  const [viewDate, setViewDate] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const weekStartsOn = organization?.metadata?.settings?.general?.weekStartsOn ?? 1;
  const members = organization?.members ?? [];
  const selfMember = members.find((member) => member.userId === user?.id);
  const selectedMember = canViewAll
    ? members.find((member) => member.id === memberId)
    : selfMember && memberId === selfMember.id
      ? selfMember
      : undefined;
  const activeMemberId = canViewAll ? selectedMember?.id : selfMember?.id;
  const isAllMembers = canViewAll && !activeMemberId;

  const memberName = (id: string) =>
    members.find((member) => member.id === id)?.user.name ?? t("availability.memberFallback");

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const cells = useMemo(
    () => monthCells(year, month, weekStartsOn),
    [month, weekStartsOn, year],
  );
  const from = cells[0]?.date ?? dateKey(year, month, 1);
  const to = cells[cells.length - 1]?.date ?? dateKey(year, month + 1, 0);

  const relevantBlockouts = useMemo(
    () => (activeMemberId ? blockouts.filter((b) => b.memberId === activeMemberId) : blockouts),
    [activeMemberId, blockouts],
  );
  const byDate = useMemo(
    () => blockoutsByDate(relevantBlockouts, from, to),
    [from, relevantBlockouts, to],
  );
  const monthStart = dateKey(year, month, 1);
  const monthEnd = dateKey(year, month + 1, 0);
  const visibleBlockouts = useMemo(
    () => relevantBlockouts.filter((blockout) => blockoutOccursInRange(blockout, monthStart, monthEnd)),
    [monthEnd, monthStart, relevantBlockouts],
  );

  const monthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
      viewDate,
    );
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [locale, viewDate]);

  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: "short" });
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(2024, 0, 7 + ((weekStartsOn + index) % 7));
      const label = formatter.format(date);
      return label.charAt(0).toUpperCase() + label.slice(1);
    });
  }, [locale, weekStartsOn]);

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
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00.000Z`));

  const shiftMonth = (delta: number) => {
    setViewDate(new Date(year, month + delta, 1));
    setSelectedDate(null);
  };

  const selectMember = (id?: string) => {
    if (!organization?.slug) return;
    const base = planningPagePath(organization.slug, "availability");
    navigate(id ? `${base}/${id}` : base);
    setSelectedDate(null);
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
        <PageHeader title={t("availability.title")} description={t("availability.subtitle")} />
        <EmptyState
          icon={<ShieldAlert className="h-12 w-12 text-m3-primary opacity-40" />}
          title={t("availability.noPermission")}
        />
      </div>
    );
  }

  const today = todayKey();
  const dayEntries = selectedDate ? (byDate.get(selectedDate) ?? []) : [];

  return (
    <div className="flex w-full flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-8">
      <PageHeader title={t("availability.title")} description={t("availability.subtitle")} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Surface className="min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                aria-label={t("availability.previousMonth")}
                onClick={() => shiftMonth(-1)}
                icon={<ChevronLeft className="h-4 w-4" />}
              />
              <h2 className="min-w-40 text-title text-m3-text">{monthLabel}</h2>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t("availability.nextMonth")}
                onClick={() => shiftMonth(1)}
                icon={<ChevronRight className="h-4 w-4" />}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setViewDate(new Date(now.getFullYear(), now.getMonth(), 1))}>
                {t("availability.today")}
              </Button>
              {canViewAll ? (
                <select
                  value={activeMemberId ?? ""}
                  onChange={(event) => selectMember(event.target.value || undefined)}
                  aria-label={t("availability.selectMember")}
                  className="min-h-9 rounded-md border border-m3-border bg-m3-card px-2.5 text-xs font-semibold text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
                >
                  <option value="">{t("availability.allMembers")}</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.user.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1" role="grid" aria-label={monthLabel}>
            {weekdayLabels.map((label) => (
              <div key={label} className="pb-1 text-center text-label text-m3-secondary">
                {label}
              </div>
            ))}
            {cells.map((cell) => {
              const entries = byDate.get(cell.date) ?? [];
              const isToday = cell.date === today;
              const isSelected = cell.date === selectedDate;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDate(cell.date === selectedDate ? null : cell.date)}
                  aria-label={`${formatDay(cell.date)}${
                    entries.length > 0 ? `, ${tc("availability.blockedCount", entries.length)}` : ""
                  }`}
                  aria-pressed={isSelected}
                  className={`relative flex min-h-16 flex-col items-start gap-1 rounded-lg border p-1.5 text-left transition-colors sm:min-h-20 ${
                    isSelected
                      ? "border-m3-primary/70 bg-m3-primary/[0.07]"
                      : "border-m3-border/60 hover:border-m3-primary/35 hover:bg-m3-hover/50"
                  } ${cell.currentMonth ? "" : "opacity-45"}`}
                >
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums ${
                      isToday
                        ? "bg-m3-primary text-white"
                        : "text-m3-text"
                    }`}
                  >
                    {cell.day}
                  </span>
                  {entries.length > 0 ? (
                    <span className="flex w-full flex-col gap-0.5">
                      <span className="inline-flex w-fit items-center rounded-(--radius-pill) bg-m3-danger/10 px-1.5 py-0.5 text-[10px] font-semibold text-m3-danger">
                        {tc("availability.blockedCount", entries.length)}
                      </span>
                      {activeMemberId ? (
                        <span className="truncate text-[10px] font-medium text-m3-secondary">
                          {entries[0]?.reason || t("availability.unavailable")}
                        </span>
                      ) : (
                        <span className="truncate text-[10px] font-medium text-m3-secondary">
                          {entries
                            .slice(0, 2)
                            .map((entry) => memberName(entry.memberId))
                            .join(", ")}
                          {entries.length > 2 ? ` +${entries.length - 2}` : ""}
                        </span>
                      )}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-caption">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-m3-danger/70" aria-hidden="true" />
              {t("availability.unavailable")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-m3-primary" aria-hidden="true" />
              {t("availability.todayLegend")}
            </span>
          </div>
        </Surface>

        <div className="flex min-h-0 flex-col gap-4">
          {selectedDate ? (
            <Surface className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-label">{t("availability.unavailable")}</p>
                  <h3 className="mt-0.5 text-sm font-semibold text-m3-text">
                    {formatDay(selectedDate)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label={t("availability.close")}
                  className="-m-1 rounded-md p-1.5 text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {dayEntries.length === 0 ? (
                <p className="mt-3 text-caption">{t("availability.noBlockouts")}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {dayEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-lg border border-m3-border/60 bg-m3-sidebar/40 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-m3-text">
                          {memberName(entry.memberId)}
                        </span>
                        <Badge variant="neutral">{recurrenceLabel(entry, t)}</Badge>
                      </div>
                      {entry.reason ? (
                        <p className="mt-1 text-caption text-m3-secondary">{entry.reason}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Surface>
          ) : null}

          <Surface className="min-h-0 flex-1 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-m3-text">
                {activeMemberId ? memberName(activeMemberId) : t("availability.allMembers")}
              </h3>
              <CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            </div>
            {visibleBlockouts.length === 0 ? (
              <p className="mt-3 text-caption">{t("availability.noBlockouts")}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {visibleBlockouts.map((blockout) => (
                  <li
                    key={blockout.id}
                    className="rounded-lg border border-m3-border/60 bg-m3-sidebar/40 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-m3-text">
                        {blockout.startDate === blockout.endDate
                          ? formatShort(blockout.startDate)
                          : `${formatShort(blockout.startDate)} ${t("availability.rangeSeparator")} ${formatShort(blockout.endDate)}`}
                      </span>
                      <Badge variant="neutral">{recurrenceLabel(blockout, t)}</Badge>
                    </div>
                    {!activeMemberId ? (
                      <p className="mt-0.5 text-caption text-m3-secondary">
                        {memberName(blockout.memberId)}
                      </p>
                    ) : null}
                    {blockout.reason ? (
                      <p className="mt-1 text-caption text-m3-secondary">{blockout.reason}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Surface>
        </div>
      </div>
    </div>
  );
};
