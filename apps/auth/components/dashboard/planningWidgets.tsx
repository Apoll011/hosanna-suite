"use client";

import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { availabilityAgendaApi, type AgendaEventSummary } from "@/lib/services/availability-api";
import { useI18n } from "@/lib/ui/i18n";
import {
  DashboardBarChart,
  DashboardChartLegend,
  TodoWidget,
  type WidgetRendererProps,
} from "@hosanna/dashboard/react";
import { Badge } from "@hosanna/ui";
import { CalendarDays, CalendarRange, ChartColumnIncreasing, CircleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SkeletonLine, WidgetEmptyBox, WidgetHeader } from "./shared";

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(value: string, locale: string, withWeekday = false): string {
  const parsed = new Date(`${value}T00:00:00`);
  return parsed.toLocaleDateString(locale, {
    ...(withWeekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "short",
  });
}

function useOrganizationAgenda() {
  const { organization } = useActiveOrganization();
  const organizationId = organization?.id ?? null;
  const [events, setEvents] = useState<AgendaEventSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const range = useMemo(() => {
    const from = new Date();
    from.setDate(from.getDate() - 7);
    const to = new Date();
    to.setDate(to.getDate() + 120);
    return { from: dateKey(from), to: dateKey(to) };
  }, []);

  useEffect(() => {
    if (!organizationId) {
      setEvents([]);
      return;
    }
    let cancelled = false;
    setError(false);
    availabilityAgendaApi
      .listEvents(range, organizationId)
      .then((rows) => {
        if (!cancelled) setEvents(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setEvents((current) => current ?? []);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId, range, reloadToken]);

  return {
    events,
    error,
    reload: () => setReloadToken((value) => value + 1),
  };
}

function useUpcomingEvents(events: AgendaEventSummary[] | null) {
  return useMemo(() => {
    const today = dateKey(new Date());
    return [...(events ?? [])]
      .filter((event) => event.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [events]);
}

function LoadingRows({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-2">
          <SkeletonLine className="h-4 w-2/3" />
          <SkeletonLine className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function NextEventWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, error, reload } = useOrganizationAgenda();
  const upcoming = useUpcomingEvents(events);
  const next = upcoming[0] ?? null;

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("home.widgets.nextEvent.title")}
        action={<CalendarRange className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {events === null ? (
        <LoadingRows />
      ) : error ? (
        <WidgetEmptyBox
          icon={<CalendarRange className="h-5 w-5" />}
          title={t("home.widgets.error")}
          action={
            <button
              type="button"
              className="rounded-md border border-m3-border px-3 py-1.5 text-xs font-medium"
              onClick={reload}
            >
              {t("home.dashboard.retry")}
            </button>
          }
        />
      ) : next ? (
        <div className="flex flex-1 flex-col items-start">
          <p className="text-xl font-semibold text-m3-text">{next.title}</p>
          <p className="mt-1 text-sm text-m3-secondary">
            {formatDate(next.date, locale, true)}
            {next.time ? ` · ${next.time}` : ""}
          </p>
          {instance.h >= 4 && next.responsibilities?.length ? (
            <p className="mt-3">
              <Badge variant="neutral">
                {t("home.widgets.nextEvent.assignments", {
                  count: next.responsibilities.length,
                })}
              </Badge>
            </p>
          ) : null}
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<CalendarRange className="h-5 w-5" />}
          title={t("home.widgets.nextEvent.empty")}
        />
      )}
    </div>
  );
}

export function MonthOverviewWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const { events, error, reload } = useOrganizationAgenda();
  const upcoming = useUpcomingEvents(events);
  const today = dateKey(new Date());
  const monthEnd = useMemo(() => {
    const end = new Date();
    end.setDate(end.getDate() + 30);
    return dateKey(end);
  }, []);
  const monthEvents = upcoming.filter((event) => event.date <= monthEnd);
  const openRoles = monthEvents.reduce(
    (count, event) =>
      count +
      (event.responsibilities ?? []).filter(
        (responsibility) => (responsibility.assignees ?? []).length === 0,
      ).length,
    0,
  );
  const metrics = [
    { label: t("home.widgets.monthOverview.events"), value: monthEvents.length },
    {
      label: t("home.widgets.monthOverview.openRoles"),
      value: openRoles,
    },
    {
      label: t("home.widgets.monthOverview.today"),
      value: upcoming.filter((event) => event.date === today).length,
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("home.widgets.monthOverview.title")}
        action={<CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {events === null ? (
        <LoadingRows count={1} />
      ) : error ? (
        <WidgetEmptyBox
          icon={<CalendarDays className="h-5 w-5" />}
          title={t("home.widgets.error")}
          action={
            <button
              type="button"
              className="rounded-md border border-m3-border px-3 py-1.5 text-xs font-medium"
              onClick={reload}
            >
              {t("home.dashboard.retry")}
            </button>
          }
        />
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <p className="text-sm text-m3-secondary">{t("home.widgets.monthOverview.range")}</p>
          <dl className="grid grid-cols-3 gap-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="min-w-0">
                <dd className="tabular-nums text-2xl font-semibold text-m3-text">{metric.value}</dd>
                <dt className="mt-1 text-xs leading-snug text-m3-secondary">{metric.label}</dt>
              </div>
            ))}
          </dl>
          {instance.h >= 4 ? (
            <p className="text-xs text-m3-secondary">{t("home.widgets.monthOverview.hint")}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function UpcomingActivityWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, error, reload } = useOrganizationAgenda();
  const upcoming = useUpcomingEvents(events);
  const limit = instance.h >= 4 ? 8 : 4;

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("home.widgets.upcomingActivity.title")}
        action={<CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {events === null ? (
        <LoadingRows count={3} />
      ) : error ? (
        <WidgetEmptyBox
          icon={<CalendarDays className="h-5 w-5" />}
          title={t("home.widgets.error")}
          action={
            <button
              type="button"
              className="rounded-md border border-m3-border px-3 py-1.5 text-xs font-medium"
              onClick={reload}
            >
              {t("home.dashboard.retry")}
            </button>
          }
        />
      ) : upcoming.length ? (
        <ul className="divide-y divide-m3-border/60">
          {upcoming.slice(0, limit).map((event) => (
            <li key={event.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-m3-text">
                  {event.title}
                </span>
                <span className="text-caption text-m3-secondary">
                  {formatDate(event.date, locale, true)}
                  {event.time ? ` · ${event.time}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <WidgetEmptyBox
          icon={<CalendarDays className="h-5 w-5" />}
          title={t("home.widgets.upcomingActivity.empty")}
        />
      )}
    </div>
  );
}

export function ScheduleChartWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, error } = useOrganizationAgenda();
  const upcoming = useUpcomingEvents(events);
  const weeks = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index * 7);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      const from = dateKey(start);
      const to = dateKey(end);
      return {
        start: from,
        count: upcoming.filter((event) => event.date >= from && event.date <= to).length,
      };
    });
  }, [upcoming]);
  const series = [
    {
      key: "events",
      label: t("home.widgets.scheduleChart.series"),
      color: "var(--m3-primary)",
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("home.widgets.scheduleChart.title")}
        action={<ChartColumnIncreasing className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {events === null ? (
        <LoadingRows count={3} />
      ) : error ? (
        <WidgetEmptyBox
          icon={<ChartColumnIncreasing className="h-5 w-5" />}
          title={t("home.widgets.error")}
        />
      ) : upcoming.length ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <DashboardChartLegend series={series} />
          <DashboardBarChart
            data={weeks.map((week) => ({
              label: formatDate(week.start, locale),
              events: week.count,
            }))}
            series={series}
            height={instance.h >= 4 ? 220 : 160}
          />
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<ChartColumnIncreasing className="h-5 w-5" />}
          title={t("home.widgets.scheduleChart.empty")}
        />
      )}
    </div>
  );
}

export function OpenRolesWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, error } = useOrganizationAgenda();
  const upcoming = useUpcomingEvents(events);
  const open = upcoming.flatMap((event) =>
    (event.responsibilities ?? [])
      .filter((responsibility) => (responsibility.assignees ?? []).length === 0)
      .map((responsibility, index) => ({
        key: `${event.id}:${index}`,
        event,
      })),
  );
  const limit = instance.h >= 4 ? 8 : 4;

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("home.widgets.openRoles.title")}
        action={<CircleAlert className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {events === null ? (
        <LoadingRows count={2} />
      ) : error ? (
        <WidgetEmptyBox
          icon={<CircleAlert className="h-5 w-5" />}
          title={t("home.widgets.error")}
        />
      ) : open.length ? (
        <>
          <p className="mb-2 text-xs text-m3-secondary">
            {t("home.widgets.openRoles.count", { count: open.length })}
          </p>
          <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto">
            {open.slice(0, limit).map(({ key, event }) => (
              <li key={key} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-m3-text">
                    {event.title}
                  </span>
                  <span className="text-caption text-m3-secondary">
                    {formatDate(event.date, locale)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <WidgetEmptyBox
          icon={<CircleAlert className="h-5 w-5" />}
          title={t("home.widgets.openRoles.empty")}
        />
      )}
    </div>
  );
}

export function AuthTodoWidget(props: WidgetRendererProps) {
  const { t } = useI18n();
  return (
    <TodoWidget
      {...props}
      labels={{
        defaultTitle: t("home.widgets.todo.defaultTitle"),
        rename: t("home.widgets.todo.rename"),
        taskProgress: (completed, total) =>
          t("home.widgets.todo.taskProgress", { completed, total }),
        titleLabel: t("home.widgets.todo.titleLabel"),
        saveTitle: t("home.widgets.todo.saveTitle"),
        taskPlaceholder: t("home.widgets.todo.taskPlaceholder"),
        addTask: t("home.widgets.todo.addTask"),
        markDone: t("home.widgets.todo.markDone"),
        markUndone: t("home.widgets.todo.markUndone"),
        deleteTask: t("home.widgets.todo.deleteTask"),
        noTasks: t("home.widgets.todo.noTasks"),
        emptyHint: t("home.widgets.todo.emptyHint"),
      }}
    />
  );
}
