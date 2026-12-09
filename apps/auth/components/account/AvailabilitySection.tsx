// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import {
  blockoutOccursBetween,
  parseDateKey,
  todayKey,
  unavailableDatesForRange,
  weekdayLabel,
} from "@/lib/availability";
import { readOrgGeneral } from "@/lib/organization/ui";
import {
  availabilityAgendaApi,
  availabilityApi,
  type AvailabilityBlockout,
  type AvailabilityBlockoutInput,
  type AvailabilityRecurrence,
  type AvailabilitySettings,
} from "@/lib/services/availability-api";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { readCachedAvailability, writeCachedAvailability } from "@/lib/account/availability-cache";
import { useI18n, type TranslateFn } from "@/lib/ui/i18n";
import { AvailabilityMonthCalendar, getMonthGridDateRange } from "@hosanna/calendar";
import {
  Button,
  Modal,
  SpringDropdown,
  Spinner,
  Surface,
  type SpringDropdownOption,
} from "@hosanna/ui";
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Pencil,
  Plus,
  Repeat,
  Settings2,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

type ToastType = "success" | "error";

type EditorState = { mode: "create" } | { mode: "edit"; blockout: AvailabilityBlockout };

type FormState = {
  startDate: string;
  endDate: string;
  until: string;
  recurrence: AvailabilityRecurrence;
  weekdays: number[];
  nth: number;
  weekday: number;
  reason: string;
};

const NTH_OPTIONS = [1, 2, 3, 4, 5, -1];

function emptyForm(date = todayKey()): FormState {
  return {
    startDate: date,
    endDate: date,
    until: "",
    recurrence: "none",
    weekdays: [],
    nth: 1,
    weekday: 0,
    reason: "",
  };
}

function formFromBlockout(blockout: AvailabilityBlockout): FormState {
  const config = blockout.recurrenceConfig ?? {};
  return {
    startDate: blockout.startDate,
    endDate: blockout.endDate,
    until: config.until ?? "",
    recurrence: blockout.recurrence,
    weekdays: config.weekdays ?? [],
    nth: config.nth ?? 1,
    weekday: config.weekday ?? 0,
    reason: blockout.reason ?? "",
  };
}

function formatDateRange(start: string, end: string, locale: string): string {
  const startDate = parseDateKey(start);
  const endDate = parseDateKey(end);
  const full = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (start === end) return full.format(startDate);
  const sameMonth =
    startDate.getFullYear() === endDate.getFullYear() &&
    startDate.getMonth() === endDate.getMonth();
  if (sameMonth) {
    const day = new Intl.DateTimeFormat(locale, { day: "numeric" });
    return `${day.format(startDate)} – ${full.format(endDate)}`;
  }
  return `${full.format(startDate)} – ${full.format(endDate)}`;
}

function nthLabel(nth: number, t: TranslateFn) {
  switch (nth) {
    case -1:
      return t("account.availability.editor.nthLast");
    case 1:
      return t("account.availability.editor.nthFirst");
    case 2:
      return t("account.availability.editor.nthSecond");
    case 3:
      return t("account.availability.editor.nthThird");
    case 4:
      return t("account.availability.editor.nthFourth");
    default:
      return t("account.availability.editor.nthFifth");
  }
}

function SettingsToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full ring-1 ring-inset ring-black/10 transition-colors ${
        checked ? "bg-m3-primary" : "bg-m3-secondary/60"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? "translate-x-[18px]" : "translate-x-1"
        }`}
      />
    </button>
  );
}

export function AvailabilitySection({
  onToast,
}: {
  onToast?: (message: string, type: ToastType) => void;
}) {
  const { t, locale } = useI18n();
  const { organization, user } = useActiveOrganization();
  const organizationId = organization?.id ?? null;
  const userId = user?.id ?? null;
  const cacheScope = userId && organizationId ? `${userId}:${organizationId}` : null;

  const general = useMemo(
    () => readOrgGeneral((organization?.metadata as Record<string, unknown> | undefined) ?? {}),
    [organization?.metadata],
  );
  const weekStartsOn = general.weekStartsOn;

  const [blockouts, setBlockouts] = useState<AvailabilityBlockout[]>([]);
  const [settings, setSettings] = useState<AvailabilitySettings | null>(null);
  const [scheduledDates, setScheduledDates] = useState<Set<string>>(new Set());
  const [selfMemberId, setSelfMemberId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const hydratedScopeRef = useRef<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [formError, setFormError] = useState<string | null>(null);

  const notify = useCallback(
    (message: string, type: ToastType = "success") => onToast?.(message, type),
    [onToast],
  );

  useLayoutEffect(() => {
    if (!cacheScope || !userId || !organizationId) return;
    if (hydratedScopeRef.current === cacheScope) return;
    hydratedScopeRef.current = cacheScope;
    const cached = readCachedAvailability(userId, organizationId);
    setBlockouts(cached?.blockouts ?? []);
    setSettings(cached?.settings ?? null);
    setSelfMemberId(cached?.settings?.memberId ?? null);
    setIsLoading(!cached);
    setLoadError(false);
  }, [cacheScope, organizationId, userId]);

  const load = useCallback(async () => {
    if (!organizationId) {
      setIsLoading(false);
      return;
    }
    const cached = userId ? readCachedAvailability(userId, organizationId) : null;
    if (!cached) {
      setIsLoading(true);
      setLoadError(false);
    }
    try {
      const [list, prefs] = await Promise.all([
        availabilityApi.list({}, organizationId),
        availabilityApi.getSettings(organizationId),
      ]);
      setBlockouts(list);
      setSettings(prefs);
      setSelfMemberId(prefs.memberId);
      if (userId)
        writeCachedAvailability(userId, organizationId, { blockouts: list, settings: prefs });
    } catch {
      if (!cached) setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!userId || !organizationId || isLoading) return;
    writeCachedAvailability(userId, organizationId, { blockouts, settings });
  }, [blockouts, isLoading, organizationId, settings, userId]);

  const range = useMemo(
    () => getMonthGridDateRange(viewMonth, weekStartsOn),
    [viewMonth, weekStartsOn],
  );

  useEffect(() => {
    if (!organizationId || !selfMemberId) {
      setScheduledDates(new Set());
      return;
    }
    let cancelled = false;
    availabilityAgendaApi
      .listEvents({ from: range.from, to: range.to }, organizationId)
      .then((events) => {
        if (cancelled) return;
        const dates = new Set<string>();
        for (const event of events) {
          const assigned = event.responsibilities?.some((responsibility) =>
            responsibility.assignees?.some(
              (assignee) => assignee.type === "member" && assignee.memberId === selfMemberId,
            ),
          );
          if (assigned) dates.add(event.date);
        }
        setScheduledDates(dates);
      })
      .catch(() => {
        if (!cancelled) setScheduledDates(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId, range.from, range.to, selfMemberId]);

  const unavailableDates = useMemo(
    () => unavailableDatesForRange(blockouts, range.from, range.to),
    [blockouts, range.from, range.to],
  );

  const visibleBlockouts = useMemo(() => {
    const list = blockouts.filter((blockout) =>
      blockoutOccursBetween(blockout, range.from, range.to),
    );
    return list.length > 0 ? list : blockouts;
  }, [blockouts, range.from, range.to]);

  const sortedBlockouts = useMemo(
    () =>
      [...visibleBlockouts].sort((a, b) =>
        a.startDate === b.startDate
          ? (a.createdAt ?? "").localeCompare(b.createdAt ?? "")
          : a.startDate.localeCompare(b.startDate),
      ),
    [visibleBlockouts],
  );

  const recurrenceOptions = useMemo<SpringDropdownOption<AvailabilityRecurrence>[]>(
    () => [
      {
        id: "none",
        label: t("account.availability.editor.recurrenceNone"),
        icon: <CalendarDays className="h-3.5 w-3.5" />,
      },
      {
        id: "weekly",
        label: t("account.availability.editor.recurrenceWeekly"),
        icon: <Repeat className="h-3.5 w-3.5" />,
      },
      {
        id: "monthlyNthWeekday",
        label: t("account.availability.editor.recurrenceMonthly"),
        icon: <Repeat className="h-3.5 w-3.5" />,
      },
    ],
    [t],
  );

  const weekdayOptions = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => ({
        id: String(index),
        label: weekdayLabel(index, locale, "long"),
      })),
    [locale],
  );

  const nthOptions = useMemo(
    () =>
      NTH_OPTIONS.map((nth) => ({
        id: String(nth),
        label: nthLabel(nth, t),
      })),
    [t],
  );

  const conflictOptions = useMemo<SpringDropdownOption<AvailabilitySettings["conflictBehavior"]>[]>(
    () => [
      {
        id: "warn",
        label: t("account.availability.conflictWarn"),
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
      },
      {
        id: "block",
        label: t("account.availability.conflictBlock"),
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
      },
    ],
    [t],
  );

  const blockoutSummary = useCallback(
    (blockout: AvailabilityBlockout) => {
      const config = blockout.recurrenceConfig ?? {};
      const until = config.until
        ? ` ${t("account.availability.recurrenceUntil", {
            date: formatDateRange(config.until, config.until, locale),
          })}`
        : "";
      if (blockout.recurrence === "weekly") {
        const days = (config.weekdays ?? [])
          .map((weekday) => weekdayLabel(weekday, locale, "long"))
          .join(", ");
        return `${t("account.availability.recurrenceWeeklySummary", { days }) || days}${until}`;
      }
      if (blockout.recurrence === "monthlyNthWeekday") {
        return `${t("account.availability.recurrenceMonthlySummary", {
          nth: nthLabel(config.nth ?? 1, t),
          weekday: weekdayLabel(config.weekday ?? 0, locale, "long"),
        })}${until}`;
      }
      return formatDateRange(blockout.startDate, blockout.endDate, locale);
    },
    [locale, t],
  );

  const openCreate = () => {
    const date = selectedDate ?? todayKey();
    setForm(emptyForm(date));
    setFormError(null);
    setEditor({ mode: "create" });
  };

  const openEdit = (blockout: AvailabilityBlockout) => {
    setForm(formFromBlockout(blockout));
    setFormError(null);
    setEditor({ mode: "edit", blockout });
  };

  const closeEditor = () => {
    if (isSaving) return;
    setEditor(null);
    setFormError(null);
  };

  const buildInput = (): AvailabilityBlockoutInput | null => {
    if (!form.startDate) return null;
    if (form.recurrence === "none") {
      if (!form.endDate || form.endDate < form.startDate) {
        setFormError(t("account.availability.invalidRange"));
        return null;
      }
    }
    if (form.recurrence === "weekly" && form.weekdays.length === 0) {
      setFormError(t("account.availability.weekdaysRequired"));
      return null;
    }
    return {
      startDate: form.startDate,
      endDate: form.recurrence === "none" ? form.endDate : form.startDate,
      recurrence: form.recurrence,
      recurrenceConfig: {
        ...(form.recurrence === "weekly" ? { weekdays: form.weekdays } : {}),
        ...(form.recurrence === "monthlyNthWeekday"
          ? { nth: form.nth, weekday: form.weekday }
          : {}),
        ...(form.recurrence !== "none" && form.until ? { until: form.until } : {}),
      },
      reason: form.reason.trim() || null,
    };
  };

  const save = async () => {
    const input = buildInput();
    if (!input || !organizationId) return;
    setFormError(null);
    setIsSaving(true);

    if (editor?.mode === "edit") {
      const previous = editor.blockout;
      const optimistic: AvailabilityBlockout = {
        ...previous,
        ...input,
        recurrence: input.recurrence ?? previous.recurrence,
        recurrenceConfig: input.recurrenceConfig ?? previous.recurrenceConfig,
        reason: input.reason ?? previous.reason,
      };
      setBlockouts((prev) => prev.map((item) => (item.id === previous.id ? optimistic : item)));
      setEditor(null);
      try {
        const saved = await availabilityApi.update(
          previous.id,
          { ...input, updatedAt: previous.updatedAt ?? new Date().toISOString() },
          organizationId,
        );
        setBlockouts((prev) => prev.map((item) => (item.id === previous.id ? saved : item)));
        notify(t("account.availability.saved"));
      } catch {
        setBlockouts((prev) => prev.map((item) => (item.id === previous.id ? previous : item)));
        setEditor({ mode: "edit", blockout: previous });
        notify(t("account.availability.saveError"), "error");
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic: AvailabilityBlockout = {
      id: tempId,
      memberId: selfMemberId ?? "",
      startDate: input.startDate,
      endDate: input.endDate,
      recurrence: input.recurrence ?? "none",
      recurrenceConfig: input.recurrenceConfig ?? {},
      reason: input.reason ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setBlockouts((prev) => [...prev, optimistic]);
    setEditor(null);
    try {
      const saved = await availabilityApi.create(input, organizationId);
      setBlockouts((prev) => prev.map((item) => (item.id === tempId ? saved : item)));
      setSelfMemberId((current) => current ?? saved.memberId);
      notify(t("account.availability.saved"));
    } catch {
      setBlockouts((prev) => prev.filter((item) => item.id !== tempId));
      setEditor({ mode: "create" });
      notify(t("account.availability.saveError"), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (blockout: AvailabilityBlockout) => {
    if (!organizationId) return;
    const previous = blockouts;
    setBlockouts((prev) => prev.filter((item) => item.id !== blockout.id));
    try {
      await availabilityApi.remove(blockout.id, organizationId);
      notify(t("account.availability.deleted"));
    } catch {
      setBlockouts(previous);
      notify(t("account.availability.saveError"), "error");
    }
  };

  const updateSettings = async (patch: Partial<AvailabilitySettings>) => {
    if (!organizationId || !settings) return;
    const previous = settings;
    setSettings({ ...settings, ...patch });
    try {
      const saved = await availabilityApi.updateSettings(patch, organizationId);
      setSettings(saved);
    } catch {
      setSettings(previous);
      notify(t("account.availability.saveError"), "error");
    }
  };

  if (!organizationId) {
    return (
      <Surface className="flex flex-col items-center gap-2 py-12 text-center">
        <ShieldAlert className="h-8 w-8 text-m3-secondary" />
        <p className="text-sm font-semibold text-m3-text">
          {t("account.availability.noWorkspace")}
        </p>
      </Surface>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="md" label={t("account.availability.loading")} />
      </div>
    );
  }

  if (loadError) {
    return (
      <Surface className="flex flex-col items-center gap-3 py-12 text-center">
        <ShieldAlert className="h-8 w-8 text-m3-secondary" />
        <p className="text-sm font-semibold text-m3-text">{t("account.availability.loadError")}</p>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          {t("account.availability.retry")}
        </Button>
      </Surface>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-title text-m3-text">{t("account.availability.title")}</h2>
        <p className="text-muted mt-1 max-w-2xl text-pretty">
          {t("account.availability.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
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
            labels={{
              today: t("account.availability.calendar.today"),
              previousMonth: t("account.availability.calendar.previousMonth"),
              nextMonth: t("account.availability.calendar.nextMonth"),
              unavailable: t("account.availability.calendar.unavailable"),
              scheduled: t("account.availability.calendar.scheduled"),
              todayLegend: t("account.availability.calendar.todayLegend"),
            }}
          />
          {selectedDate ? (
            <p className="mt-2 px-1 text-caption text-m3-secondary">
              {formatDateRange(selectedDate, selectedDate, locale)}
            </p>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Surface className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-m3-text">
                  {t("account.availability.periodsTitle")}
                </h3>
                <p className="text-caption mt-0.5">{t("account.availability.periodsHint")}</p>
              </div>
              <Button
                size="sm"
                onClick={openCreate}
                icon={<Plus className="h-4 w-4" />}
                disabled={!selfMemberId}
              >
                {t("account.availability.add")}
              </Button>
            </div>

            {sortedBlockouts.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-m3-border px-4 py-8 text-center">
                <CalendarDays className="mx-auto h-8 w-8 text-m3-secondary opacity-60" />
                <p className="mt-2 text-sm font-semibold text-m3-text">
                  {t("account.availability.empty")}
                </p>
                <p className="text-caption mx-auto mt-1 max-w-sm">
                  {t("account.availability.emptyHint")}
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {sortedBlockouts.map((blockout) => {
                  const recurring = blockout.recurrence !== "none";
                  return (
                    <li
                      key={blockout.id}
                      className="group flex items-start gap-3 rounded-xl border border-m3-border/70 bg-m3-card px-3 py-3 transition-colors hover:border-m3-primary/30 hover:bg-m3-hover/30"
                    >
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-m3-primary/8 text-m3-primary">
                        {recurring ? (
                          <Repeat className="h-4 w-4" />
                        ) : (
                          <CalendarDays className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-m3-text">
                            {blockoutSummary(blockout)}
                          </p>
                          <span className="rounded-(--radius-pill) border border-m3-border bg-m3-sidebar/70 px-2 py-0.5 text-[10px] font-semibold text-m3-secondary">
                            {recurring
                              ? t("account.availability.recurring")
                              : t("account.availability.oneOff")}
                          </span>
                        </div>
                        {blockout.reason ? (
                          <p className="text-caption mt-0.5 truncate">{blockout.reason}</p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => openEdit(blockout)}
                          aria-label={t("account.availability.edit")}
                          className="rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(blockout)}
                          aria-label={t("account.availability.delete")}
                          className="rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-danger/10 hover:text-m3-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Surface>

          <Surface className="min-w-0">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-m3-secondary" />
              <h3 className="text-sm font-semibold text-m3-text">
                {t("account.availability.preferencesTitle")}
              </h3>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-m3-text">
                    <ShieldAlert className="h-3.5 w-3.5 text-m3-secondary" />
                    {t("account.availability.conflictBehavior")}
                  </p>
                  <p className="text-caption mt-0.5 max-w-md">
                    {t("account.availability.conflictBehaviorDesc")}
                  </p>
                </div>
                <SpringDropdown<AvailabilitySettings["conflictBehavior"]>
                  mode="single"
                  ariaLabel={t("account.availability.conflictBehavior")}
                  options={conflictOptions}
                  selected={settings?.conflictBehavior ?? "warn"}
                  onChange={(conflictBehavior) => void updateSettings({ conflictBehavior })}
                  className="sm:min-w-44"
                />
              </div>

              <div className="border-t border-m3-border/70 pt-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-m3-text">
                      <Bell className="h-3.5 w-3.5 text-m3-secondary" />
                      {t("account.availability.conflictNotifications")}
                    </p>
                    <p className="text-caption mt-0.5 max-w-md">
                      {t("account.availability.conflictNotificationsDesc")}
                    </p>
                  </div>
                  <SettingsToggle
                    checked={settings?.conflictNotifications ?? true}
                    onChange={(next) => void updateSettings({ conflictNotifications: next })}
                    label={t("account.availability.conflictNotifications")}
                  />
                </div>
              </div>
            </div>
          </Surface>
        </div>
      </div>

      <Modal
        isOpen={editor !== null}
        onClose={closeEditor}
        title={
          editor?.mode === "edit"
            ? t("account.availability.editor.editTitle")
            : t("account.availability.editor.createTitle")
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeEditor} disabled={isSaving}>
              {t("account.availability.editor.cancel")}
            </Button>
            <Button onClick={() => void save()} isLoading={isSaving}>
              {isSaving
                ? t("account.availability.editor.saving")
                : t("account.availability.editor.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError ? (
            <p className="rounded-lg border border-m3-danger/30 bg-m3-danger/10 px-3 py-2 text-xs font-medium text-m3-danger">
              {formError}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-label mb-1 block">
                {t("account.availability.editor.startDate")}
              </span>
              <input
                type="date"
                value={form.startDate}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    startDate: event.target.value,
                    endDate:
                      prev.recurrence === "none" && prev.endDate < event.target.value
                        ? event.target.value
                        : prev.endDate,
                  }))
                }
                className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
              />
            </label>
            {form.recurrence === "none" ? (
              <label className="block">
                <span className="text-label mb-1 block">
                  {t("account.availability.editor.endDate")}
                </span>
                <input
                  type="date"
                  min={form.startDate}
                  value={form.endDate}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, endDate: event.target.value }))
                  }
                  className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
                />
              </label>
            ) : (
              <label className="block">
                <span className="text-label mb-1 block">
                  {t("account.availability.editor.until")}
                </span>
                <input
                  type="date"
                  min={form.startDate}
                  value={form.until}
                  onChange={(event) => setForm((prev) => ({ ...prev, until: event.target.value }))}
                  className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-m3-border bg-m3-sidebar/30 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-m3-text">
                {t("account.availability.editor.recurrence")}
              </p>
              <p className="text-caption mt-0.5">
                {t("account.availability.editor.recurrenceHint")}
              </p>
            </div>
            <SpringDropdown<AvailabilityRecurrence>
              mode="single"
              ariaLabel={t("account.availability.editor.recurrence")}
              options={recurrenceOptions}
              selected={form.recurrence}
              onChange={(recurrence) =>
                setForm((prev) => ({
                  ...prev,
                  recurrence,
                  weekdays:
                    recurrence === "weekly" && prev.weekdays.length === 0
                      ? [parseDateKey(prev.startDate).getDay()]
                      : prev.weekdays,
                }))
              }
              className="min-w-40"
            />
          </div>

          {form.recurrence === "weekly" ? (
            <div>
              <span className="text-label mb-1 block">
                {t("account.availability.editor.weekdays")}
              </span>
              <SpringDropdown
                mode="multiple"
                ariaLabel={t("account.availability.editor.weekdays")}
                options={weekdayOptions}
                selected={form.weekdays.map(String)}
                onChange={(selected) =>
                  setForm((prev) => ({
                    ...prev,
                    weekdays: selected.map(Number).sort((a, b) => a - b),
                  }))
                }
                allLabel={t("account.availability.editor.allWeekdays")}
                className="w-full"
              />
            </div>
          ) : null}

          {form.recurrence === "monthlyNthWeekday" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="text-label mb-1 block">
                  {t("account.availability.editor.nth")}
                </span>
                <SpringDropdown
                  mode="single"
                  ariaLabel={t("account.availability.editor.nth")}
                  options={nthOptions}
                  selected={String(form.nth)}
                  onChange={(value) => setForm((prev) => ({ ...prev, nth: Number(value) }))}
                  className="w-full"
                />
              </div>
              <div>
                <span className="text-label mb-1 block">
                  {t("account.availability.editor.weekday")}
                </span>
                <SpringDropdown
                  mode="single"
                  ariaLabel={t("account.availability.editor.weekday")}
                  options={weekdayOptions}
                  selected={String(form.weekday)}
                  onChange={(value) => setForm((prev) => ({ ...prev, weekday: Number(value) }))}
                  className="w-full"
                />
              </div>
            </div>
          ) : null}

          <label className="block">
            <span className="text-label mb-1 block">{t("account.availability.editor.reason")}</span>
            <input
              type="text"
              value={form.reason}
              maxLength={280}
              placeholder={t("account.availability.editor.reasonPlaceholder")}
              onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
              className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
            />
          </label>

          {editor?.mode === "edit" && editor.blockout.recurrence !== "none" ? (
            <div className="flex items-center gap-2 rounded-lg bg-m3-sidebar/40 px-3 py-2 text-caption">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-m3-secondary" />
              <span>
                {blockoutSummary({
                  ...editor.blockout,
                  recurrence: form.recurrence,
                  recurrenceConfig: {
                    weekdays: form.weekdays,
                    nth: form.nth,
                    weekday: form.weekday,
                    until: form.until || undefined,
                  },
                })}
              </span>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
