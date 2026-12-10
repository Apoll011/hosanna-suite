"use client";
import { Badge } from "@hosanna/ui/primitives";
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  ChartColumnIncreasing,
  ChevronRight,
  Church,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  ListMusic,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import type {
  EventDetailsWidgetData,
  MonthOverviewWidgetData,
  NextEventWidgetData,
  NextServiceWidgetData,
  OpenRoleItem,
  PreparationWidgetData,
  ScheduleChartWidgetData,
  ServiceQueueItem,
  UpcomingActivityItem,
} from "../core/planningWidgets.js";
import type { WidgetInstance } from "../core/types.js";
import { DashboardBarChart, DashboardChartLegend } from "./Charts.js";
import {
  SkeletonLine,
  WidgetActionControl,
  WidgetDataError,
  WidgetDateTile,
  WidgetEmptyState,
  WidgetHeader,
  WidgetLoadingRows,
  WidgetServiceStatusBadge,
  WidgetStat,
  type WidgetAction,
} from "./WidgetPrimitives.js";

function formatClock(time: string, locale: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatLongDate(dateKey: string, locale: string): string {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function formatShortDate(dateKey: string, locale: string): string {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function InteractiveRow({
  action,
  className,
  children,
}: {
  action?: WidgetAction;
  className: string;
  children: ReactNode;
}) {
  if (action?.href) {
    return (
      <a
        href={action.href}
        className={className}
        onClick={
          action.onClick
            ? (event) => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  event.preventDefault();
                  action.onClick?.();
                }
              }
            : undefined
        }
      >
        {children}
      </a>
    );
  }
  if (action?.onClick) {
    return (
      <button type="button" className={className} onClick={action.onClick}>
        {children}
      </button>
    );
  }
  return <div className={className}>{children}</div>;
}

export type NextServiceWidgetLabels = {
  title: string;
  today: string;
  tomorrow: string;
  inDays?: (count: number) => string;
  draft: string;
  published: string;
  assignmentCount: (assigned: number, total: number) => string;
  upcomingCount?: (count: number) => string;
  serviceItems: string;
  itemCount: (count: number) => string;
  songs: string;
  duration: string;
  durationMinutes: (minutes: number) => string;
  location: string;
  setlistPreview: string;
  followingService: (name: string, date: string) => string;
  openService: string;
  continuePreparing: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function NextServiceWidget({
  instance,
  data,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  data: NextServiceWidgetData | null;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: NextServiceWidgetLabels;
  actions?: {
    openService?: WidgetAction;
    openFollowing?: WidgetAction;
    openAllServices?: WidgetAction;
    createService?: WidgetAction;
  };
}) {
  const compact = instance.h <= 1;

  if (compact) {
    if (loading) {
      return (
        <div className="flex h-full items-center gap-3" aria-busy="true">
          <SkeletonLine className="h-5 w-16 shrink-0" />
          <SkeletonLine className="h-4 w-40" />
        </div>
      );
    }
    if (error) {
      return (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      );
    }
    if (!data) {
      return (
        <div className="flex h-full items-center justify-between gap-2 text-xs text-m3-secondary">
          <span className="truncate">{labels.emptyTitle}</span>
          {actions?.createService ? (
            <WidgetActionControl action={actions.createService} variant="link" />
          ) : null}
        </div>
      );
    }
    const dayBadge =
      data.daysFromToday === 0
        ? labels.today
        : data.daysFromToday === 1
          ? labels.tomorrow
          : labels.inDays
            ? labels.inDays(data.daysFromToday)
            : formatShortDate(data.dateKey, locale);
    const serviceAction = actions?.openService
      ? { ...actions.openService, label: data.name }
      : undefined;
    return (
      <InteractiveRow
        action={serviceAction}
        className="group/row flex h-full w-full items-center justify-between gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Badge variant={data.daysFromToday <= 1 ? "accent" : "neutral"} size="sm">
              {dayBadge}
            </Badge>
            <span className="truncate text-caption">
              {formatShortDate(data.dateKey, locale)}
              {data.startTime ? ` · ${formatClock(data.startTime, locale)}` : ""}
            </span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-m3-text group-hover/row:text-m3-primary">
            {data.name}
          </p>
        </div>
        {serviceAction ? (
          <ChevronRight className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden="true" />
        ) : null}
      </InteractiveRow>
    );
  }

  const showMetadataRow =
    data !== null &&
    instance.h >= 3 &&
    ((data.elementCount !== null && data.elementCount > 0) ||
      (instance.h >= 4 && data.songCount !== null && data.songCount > 0) ||
      (instance.h >= 4 && data.totalDurationSeconds !== null && data.totalDurationSeconds > 0) ||
      Boolean(data.location));

  const primaryAction =
    data && actions?.openService
      ? {
          ...actions.openService,
          label: data.status === "draft" ? labels.continuePreparing : labels.openService,
        }
      : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={
          <div className="flex shrink-0 items-center gap-2">
            {data && data.upcomingCount > 0 && labels.upcomingCount ? (
              <Badge variant="neutral" size="sm" className="tabular-nums">
                {labels.upcomingCount(data.upcomingCount)}
              </Badge>
            ) : null}
            <Church className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
          </div>
        }
      />
      {loading ? (
        <WidgetLoadingRows />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : data ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile
              dateKey={data.dateKey}
              daysFromToday={data.daysFromToday}
              locale={locale}
              todayLabel={labels.today}
              tomorrowLabel={labels.tomorrow}
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-xl font-semibold leading-snug text-m3-text">
                {data.name}
              </p>
              <p className="mt-1 text-caption">
                {formatLongDate(data.dateKey, locale)}
                {data.startTime ? ` · ${formatClock(data.startTime, locale)}` : ""}
              </p>
              {data.status || data.responsibilityCount > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {data.status ? (
                    <WidgetServiceStatusBadge
                      status={data.status}
                      draftLabel={labels.draft}
                      publishedLabel={labels.published}
                    />
                  ) : null}
                  {data.responsibilityCount > 0 ? (
                    <Badge variant="neutral">
                      {labels.assignmentCount(
                        data.assignedResponsibilityCount,
                        data.responsibilityCount,
                      )}
                    </Badge>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {showMetadataRow ? (
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-m3-border/60 pt-2.5 text-sm">
              {data.elementCount !== null && data.elementCount > 0 ? (
                <div>
                  <dt className="text-caption">{labels.serviceItems}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-m3-text">
                    {data.elementCount}
                  </dd>
                </div>
              ) : null}
              {instance.h >= 4 && data.songCount !== null && data.songCount > 0 ? (
                <div>
                  <dt className="text-caption">{labels.songs}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-m3-text">{data.songCount}</dd>
                </div>
              ) : null}
              {instance.h >= 4 &&
              data.totalDurationSeconds !== null &&
              data.totalDurationSeconds > 0 ? (
                <div>
                  <dt className="text-caption">{labels.duration}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-m3-text">
                    {labels.durationMinutes(Math.round(data.totalDurationSeconds / 60))}
                  </dd>
                </div>
              ) : null}
              {data.location ? (
                <div className="min-w-0">
                  <dt className="text-caption">{labels.location}</dt>
                  <dd className="mt-0.5 inline-flex max-w-full items-center gap-1 font-medium text-m3-text">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{data.location}</span>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : instance.h < 3 &&
            (data.location || (data.elementCount !== null && data.elementCount > 0)) ? (
            <p className="mt-2 flex min-w-0 items-center gap-1.5 text-caption">
              {data.location ? (
                <>
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{data.location}</span>
                </>
              ) : null}
              {data.location && data.elementCount !== null && data.elementCount > 0 ? (
                <span aria-hidden="true">·</span>
              ) : null}
              {data.elementCount !== null && data.elementCount > 0 ? (
                <span className="shrink-0 tabular-nums">{labels.itemCount(data.elementCount)}</span>
              ) : null}
            </p>
          ) : null}

          {instance.h >= 3 && data.setlistSongs.length > 0 ? (
            <div className="surface-inset mt-2.5 min-h-0 overflow-y-auto px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-m3-secondary">
                {labels.setlistPreview}
              </p>
              <ol className="mt-1 space-y-0.5 text-xs text-m3-text">
                {data.setlistSongs.slice(0, 5).map((song, index) => (
                  <li key={`${song.id}-${index}`} className="flex items-center gap-1.5 truncate">
                    <span className="w-4 shrink-0 tabular-nums text-m3-secondary">
                      {index + 1}.
                    </span>
                    <span className="truncate">{song.title}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : instance.h >= 4 && data.notes ? (
            <p className="surface-inset mt-2.5 line-clamp-2 px-3 py-2 text-xs text-m3-secondary">
              {data.notes}
            </p>
          ) : null}

          {primaryAction || (instance.h >= 3 && (data.following || actions?.openAllServices)) ? (
            <div
              className={`mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 ${
                instance.h >= 3 ? "border-t border-m3-border/60" : ""
              }`}
            >
              {instance.h >= 3 && data.following ? (
                actions?.openFollowing ? (
                  <WidgetActionControl
                    action={{
                      ...actions.openFollowing,
                      label: labels.followingService(
                        data.following.name,
                        formatShortDate(data.following.dateKey, locale),
                      ),
                    }}
                    variant="link"
                    className="min-w-0 truncate text-xs font-normal text-m3-secondary hover:text-m3-text"
                  />
                ) : (
                  <span className="min-w-0 truncate text-caption">
                    {labels.followingService(
                      data.following.name,
                      formatShortDate(data.following.dateKey, locale),
                    )}
                  </span>
                )
              ) : instance.h >= 3 && actions?.openAllServices ? (
                <WidgetActionControl
                  action={actions.openAllServices}
                  variant="link"
                  className="text-xs font-medium text-m3-secondary hover:text-m3-text"
                />
              ) : (
                <span />
              )}
              {primaryAction ? <WidgetActionControl action={primaryAction} variant="link" /> : null}
            </div>
          ) : null}
        </div>
      ) : (
        <WidgetEmptyState
          icon={<Church className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            actions?.createService ? (
              <WidgetActionControl action={actions.createService} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type NextEventWidgetLabels = {
  title: string;
  today: string;
  tomorrow: string;
  responsibilityCount: (count: number) => string;
  openRoleChip: (count: number) => string;
  linkedService: string;
  openEvent: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function NextEventWidget({
  instance,
  data,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  data: NextEventWidgetData | null;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: NextEventWidgetLabels;
  actions?: {
    openEvent?: WidgetAction;
    createEvent?: WidgetAction;
  };
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<CalendarRange className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : data ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile
              dateKey={data.dateKey}
              daysFromToday={data.daysFromToday}
              locale={locale}
              todayLabel={labels.today}
              tomorrowLabel={labels.tomorrow}
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-xl font-semibold leading-snug text-m3-text">
                {data.title}
              </p>
              <p className="mt-1 text-caption">
                {formatLongDate(data.dateKey, locale)}
                {data.time ? ` · ${formatClock(data.time, locale)}` : ""}
              </p>
              {data.location ? (
                <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 text-caption">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{data.location}</span>
                </p>
              ) : null}
            </div>
          </div>
          {instance.h >= 4 && data.notes ? (
            <p className="mt-3 line-clamp-3 max-w-prose whitespace-pre-wrap text-caption leading-relaxed">
              {data.notes}
            </p>
          ) : null}
          {data.responsibilityCount > 0 ||
          data.openResponsibilityCount > 0 ||
          data.linkedServiceId ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.responsibilityCount > 0 ? (
                <Badge variant="neutral">
                  {labels.responsibilityCount(data.responsibilityCount)}
                </Badge>
              ) : null}
              {data.openResponsibilityCount > 0 ? (
                <Badge variant="warning">{labels.openRoleChip(data.openResponsibilityCount)}</Badge>
              ) : null}
              {data.linkedServiceId ? (
                <Badge variant="neutral">{labels.linkedService}</Badge>
              ) : null}
            </div>
          ) : null}
          {actions?.openEvent ? (
            <WidgetActionControl
              action={{ ...actions.openEvent, label: labels.openEvent }}
              variant="link"
              className="mt-auto self-start"
            />
          ) : null}
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CalendarRange className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            actions?.createEvent ? (
              <WidgetActionControl action={actions.createEvent} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type EventDetailsWidgetLabels = {
  title: string;
  today: string;
  tomorrow: string;
  serviceAssignments: string;
  fallbackRoleLabel: string;
  noAssignment: string;
  openEvent: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function EventDetailsWidget({
  instance,
  data,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  data: EventDetailsWidgetData | null;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: EventDetailsWidgetLabels;
  actions?: {
    openEvent?: WidgetAction;
    createEvent?: WidgetAction;
  };
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<Users className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : data ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile
              dateKey={data.dateKey}
              daysFromToday={data.daysFromToday}
              locale={locale}
              todayLabel={labels.today}
              tomorrowLabel={labels.tomorrow}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold text-m3-text">{data.title}</p>
              <p className="mt-0.5 text-caption">
                {formatShortDate(data.dateKey, locale)}
                {data.time ? ` · ${formatClock(data.time, locale)}` : ""}
                {data.location ? ` · ${data.location}` : ""}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-label">{labels.serviceAssignments}</p>
            {data.responsibilityCount > 0 ? (
              <span className="text-caption tabular-nums">
                {data.assignedResponsibilityCount}/{data.responsibilityCount}
              </span>
            ) : null}
          </div>
          {data.responsibilities.length > 0 ? (
            <ul className="mt-1 min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
              {data.responsibilities.map((assignment) => (
                <li
                  key={assignment.id}
                  className="flex min-h-10 items-center justify-between gap-3 py-1.5 text-sm"
                >
                  <span className="min-w-0 truncate text-m3-secondary">
                    {assignment.label ?? labels.fallbackRoleLabel}
                  </span>
                  <span
                    className={`min-w-0 truncate text-right ${
                      assignment.assignees.length ? "font-medium text-m3-text" : "text-caption"
                    }`}
                  >
                    {assignment.assignees.join(", ") || labels.noAssignment}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-caption">{labels.noAssignment}</p>
          )}
          {instance.h >= 4 && data.notes ? (
            <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-caption leading-relaxed">
              {data.notes}
            </p>
          ) : null}
          {actions?.openEvent ? (
            <WidgetActionControl
              action={{ ...actions.openEvent, label: labels.openEvent }}
              variant="link"
              className="mt-auto self-start"
            />
          ) : null}
        </div>
      ) : (
        <WidgetEmptyState
          icon={<Users className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            actions?.createEvent ? (
              <WidgetActionControl action={actions.createEvent} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type UpcomingActivityWidgetLabels = {
  title: string;
  nextUp: string;
  laterItems: string;
  today: string;
  tomorrow: string;
  activityEvent: string;
  activityService: string;
  draft: string;
  published: string;
  openRoleChip: (count: number) => string;
  itemCount: (count: number) => string;
  upcomingCount: (count: number) => string;
  upcomingMore: (count: number) => string;
  openService: string;
  continuePreparing: string;
  openEvent: string;
  nothingElseScheduled: string;
  nothingElseScheduledDescription: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function UpcomingActivityWidget({
  instance,
  items,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  items: readonly UpcomingActivityItem[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: UpcomingActivityWidgetLabels;
  actions?: {
    getActivityAction?: (item: UpcomingActivityItem) => WidgetAction | undefined;
    openCalendar?: WidgetAction;
    createService?: WidgetAction;
    createEvent?: WidgetAction;
  };
}) {
  const limit = instance.h >= 6 ? 12 : instance.h >= 4 ? 8 : 4;
  const shown = items.slice(0, limit);
  const [next, ...later] = shown;
  const remaining = items.length - shown.length;

  const dayLabel = (activity: UpcomingActivityItem) => {
    if (activity.daysFromToday === 0) return labels.today;
    if (activity.daysFromToday === 1) return labels.tomorrow;
    const date = new Date(`${activity.dateKey}T00:00:00`);
    const weekday = date
      .toLocaleDateString(locale, { weekday: "short" })
      .replace(/\.$/, "")
      .slice(0, 3);
    return `${weekday} ${date.toLocaleDateString(locale, { day: "numeric", month: "short" })}`;
  };

  const activitySummary = (activity: UpcomingActivityItem) => {
    const time = activity.startTime ? formatClock(activity.startTime, locale) : null;
    const type = activity.kind === "event" ? labels.activityEvent : labels.activityService;
    const draft = activity.status === "draft" ? labels.draft : null;
    return [dayLabel(activity), time, type, draft].filter(Boolean).join(" · ");
  };

  const nextDetails = next
    ? [
        next.startTime ? formatClock(next.startTime, locale) : null,
        next.kind === "event"
          ? next.location
          : next.itemCount > 0
            ? labels.itemCount(next.itemCount)
            : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const nextActionLabel = next
    ? next.kind === "service"
      ? next.status === "draft"
        ? labels.continuePreparing
        : labels.openService
      : labels.openEvent
    : "";

  const emptyCreate = actions?.createService ?? actions?.createEvent;

  return (
    <div className="@container flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows count={3} />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : next ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <InteractiveRow
            action={actions?.getActivityAction?.(next)}
            className={`group/next flex w-full flex-col rounded-lg border border-m3-border/70 bg-m3-sidebar/40 p-3 text-left transition-colors hover:border-m3-primary/40 hover:bg-m3-sidebar/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary motion-reduce:transition-none ${
              later.length > 0 && later.length <= 2 ? "min-h-0 flex-1 justify-center" : ""
            }`}
          >
            <span className="flex min-w-0 flex-col gap-2 @min-[30rem]:flex-row @min-[30rem]:items-end @min-[30rem]:justify-between @min-[30rem]:gap-4">
              <span className="flex min-w-0 items-start gap-3">
                <WidgetDateTile
                  dateKey={next.dateKey}
                  daysFromToday={next.daysFromToday}
                  locale={locale}
                  todayLabel={labels.today}
                  tomorrowLabel={labels.tomorrow}
                />
                <span className="min-w-0 flex-1">
                  <span className="text-label">{labels.nextUp}</span>
                  <span className="mt-0.5 line-clamp-2 block text-base font-semibold leading-snug text-m3-text">
                    {next.title}
                  </span>
                  {nextDetails ? (
                    <span className="mt-1 block text-caption">{nextDetails}</span>
                  ) : null}
                  <span className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral">
                      {next.kind === "event" ? labels.activityEvent : labels.activityService}
                    </Badge>
                    {next.status ? (
                      <WidgetServiceStatusBadge
                        status={next.status}
                        draftLabel={labels.draft}
                        publishedLabel={labels.published}
                      />
                    ) : null}
                    {next.openRoles > 0 ? (
                      <Badge variant="warning">{labels.openRoleChip(next.openRoles)}</Badge>
                    ) : null}
                  </span>
                </span>
              </span>
              {actions?.getActivityAction?.(next) ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-m3-primary">
                  {nextActionLabel}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover/next:translate-x-0.5 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </span>
              ) : null}
            </span>
          </InteractiveRow>
          <div className="mt-3 flex min-h-0 flex-1 flex-col">
            {later.length ? (
              <>
                <p className="mb-1 text-label">{labels.laterItems}</p>
                <ul className="flex min-h-0 flex-1 flex-col divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
                  {later.map((activity) => {
                    const rowAction = actions?.getActivityAction?.(activity);
                    return (
                      <li key={activity.id}>
                        <InteractiveRow
                          action={rowAction}
                          className="group/row flex min-h-11 w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary motion-reduce:transition-none"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-m3-text group-hover/row:text-m3-primary">
                              {activity.title}
                            </span>
                            <span className="mt-0.5 block truncate text-caption">
                              {activitySummary(activity)}
                            </span>
                          </span>
                          {rowAction ? (
                            <ChevronRight
                              className="h-3.5 w-3.5 shrink-0 text-m3-secondary opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                              aria-hidden="true"
                            />
                          ) : null}
                        </InteractiveRow>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <WidgetEmptyState
                icon={<CalendarDays className="h-4 w-4" />}
                badgeIcon={<CircleCheck className="h-4 w-4" />}
                tone="success"
                size="sm"
                title={labels.nothingElseScheduled}
                description={labels.nothingElseScheduledDescription}
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-m3-border/60 pt-2">
            <span className="text-caption tabular-nums">
              {remaining > 0 ? labels.upcomingMore(remaining) : labels.upcomingCount(items.length)}
            </span>
            {actions?.openCalendar ? (
              <WidgetActionControl
                action={actions.openCalendar}
                variant="link"
                trailingIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CalendarDays className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            emptyCreate ? (
              <WidgetActionControl action={emptyCreate} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type ScheduleChartWidgetLabels = {
  title: string;
  eventsSeries: string;
  servicesSeries: string;
  range: (count: number) => string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function ScheduleChartWidget({
  instance,
  data,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  data: ScheduleChartWidgetData;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: ScheduleChartWidgetLabels;
  actions?: {
    createEvent?: WidgetAction;
    createService?: WidgetAction;
  };
}) {
  const series = [
    {
      key: "events",
      label: labels.eventsSeries,
      color: "var(--m3-primary)",
      stackId: "schedule",
    },
    {
      key: "services",
      label: labels.servicesSeries,
      color: "var(--m3-success)",
      stackId: "schedule",
    },
  ];
  const emptyCreate = actions?.createEvent ?? actions?.createService;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<ChartColumnIncreasing className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows count={3} />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : data.hasActivity ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <DashboardChartLegend series={series} />
          <DashboardBarChart
            data={data.weeks.map((week) => ({
              label: new Date(`${week.start}T00:00:00`).toLocaleDateString(locale, {
                day: "numeric",
                month: "short",
              }),
              events: week.events,
              services: week.services,
            }))}
            series={series}
            height={instance.h >= 4 ? 230 : 170}
          />
          <p className="mt-auto pt-2 text-xs text-m3-secondary">
            {labels.range(data.weeks.length)}
          </p>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<ChartColumnIncreasing className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            emptyCreate ? (
              <WidgetActionControl action={emptyCreate} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type ServiceQueueWidgetLabels = {
  title: string;
  today: string;
  tomorrow: string;
  draft: string;
  published: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function ServiceQueueWidget({
  instance,
  items,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  items: readonly ServiceQueueItem[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: ServiceQueueWidgetLabels;
  actions?: {
    getServiceAction?: (item: ServiceQueueItem) => WidgetAction | undefined;
    openServices?: WidgetAction;
    createService?: WidgetAction;
  };
}) {
  const limit = instance.h >= 4 ? 6 : 3;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<ListMusic className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows count={2} />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : items.length ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
            {items.slice(0, limit).map((entry) => {
              const rowAction = actions?.getServiceAction?.(entry);
              return (
                <li key={entry.id}>
                  <InteractiveRow
                    action={rowAction}
                    className="group/row flex min-h-12 w-full items-center gap-2.5 rounded-md py-2 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary motion-reduce:transition-none"
                  >
                    <WidgetDateTile
                      dateKey={entry.dateKey}
                      daysFromToday={entry.daysFromToday}
                      locale={locale}
                      todayLabel={labels.today}
                      tomorrowLabel={labels.tomorrow}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-m3-text group-hover/row:text-m3-primary">
                        {entry.name}
                      </span>
                      <span className="mt-0.5 block truncate text-caption">
                        {formatShortDate(entry.dateKey, locale)}
                        {entry.startTime ? ` · ${formatClock(entry.startTime, locale)}` : ""}
                      </span>
                    </span>
                    {entry.status ? (
                      <WidgetServiceStatusBadge
                        status={entry.status}
                        draftLabel={labels.draft}
                        publishedLabel={labels.published}
                      />
                    ) : null}
                  </InteractiveRow>
                </li>
              );
            })}
          </ul>
          {actions?.openServices ? (
            <div className="mt-2 border-t border-m3-border/60 pt-1.5">
              <WidgetActionControl
                action={actions.openServices}
                variant="link"
                trailingIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>
          ) : null}
        </div>
      ) : (
        <WidgetEmptyState
          icon={<ListMusic className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            actions?.createService ? (
              <WidgetActionControl action={actions.createService} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type OpenRolesWidgetLabels = {
  title: string;
  today: string;
  tomorrow: string;
  openRoleCount: (count: number) => string;
  fallbackRoleLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function OpenRolesWidget({
  instance,
  items,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  items: readonly OpenRoleItem[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: OpenRolesWidgetLabels;
  actions?: {
    getEventAction?: (item: OpenRoleItem) => WidgetAction | undefined;
    openCalendar?: WidgetAction;
  };
}) {
  const limit = instance.h >= 4 ? 8 : 4;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<CircleAlert className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows count={2} />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : items.length ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="mb-1.5 text-caption">{labels.openRoleCount(items.length)}</p>
          <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
            {items.slice(0, limit).map((item) => {
              const rowAction = actions?.getEventAction?.(item);
              return (
                <li key={item.key}>
                  <InteractiveRow
                    action={rowAction}
                    className="group/row flex min-h-12 w-full items-center gap-2.5 rounded-md py-2 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary motion-reduce:transition-none"
                  >
                    <WidgetDateTile
                      dateKey={item.dateKey}
                      daysFromToday={item.daysFromToday}
                      locale={locale}
                      todayLabel={labels.today}
                      tomorrowLabel={labels.tomorrow}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-m3-text group-hover/row:text-m3-primary">
                        {item.roleLabel ?? labels.fallbackRoleLabel}
                      </span>
                      <span className="mt-0.5 block truncate text-caption">{item.eventTitle}</span>
                    </span>
                    {rowAction ? (
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-m3-secondary opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                        aria-hidden="true"
                      />
                    ) : null}
                  </InteractiveRow>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CircleAlert className="h-4 w-4" />}
          badgeIcon={<CircleCheck className="h-4 w-4" />}
          tone="success"
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            actions?.openCalendar ? (
              <WidgetActionControl action={actions.openCalendar} variant="outline" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type MonthOverviewWidgetLabels = {
  title: string;
  next30Days: string;
  monthEvents: string;
  monthServices: string;
  openRoles: string;
  totalCount: (count: number) => string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function MonthOverviewWidget({
  instance,
  data,
  loading = false,
  error = false,
  onRetry,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  data: MonthOverviewWidgetData;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  labels: MonthOverviewWidgetLabels;
  actions?: {
    openCalendar?: WidgetAction;
    createService?: WidgetAction;
    createEvent?: WidgetAction;
  };
}) {
  const metrics = [
    { label: labels.monthEvents, value: data.eventsCount },
    { label: labels.monthServices, value: data.servicesCount },
    { label: labels.openRoles, value: data.openRolesCount },
  ];
  const emptyCreate = actions?.createService ?? actions?.createEvent;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows count={1} />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : data.totalCount > 0 ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="text-caption">{labels.next30Days}</p>
          <div className="mt-2 grid min-h-0 flex-1 grid-cols-3 gap-2">
            {metrics.map((metric) => (
              <WidgetStat key={metric.label} label={metric.label} value={metric.value} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-m3-border/60 pt-2">
            <span className="text-caption tabular-nums">{labels.totalCount(data.totalCount)}</span>
            {actions?.openCalendar ? (
              <WidgetActionControl
                action={actions.openCalendar}
                variant="link"
                trailingIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CalendarDays className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            emptyCreate ? (
              <WidgetActionControl action={emptyCreate} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type PreparationWidgetLabels = {
  title: string;
  today: string;
  tomorrow: string;
  draft: string;
  published: string;
  songs: string;
  serviceItems: string;
  duration: string;
  durationMinutes: (minutes: number) => string;
  assignmentCoverage: string;
  noServiceAssignments: string;
  openService: string;
  continuePreparing: string;
  emptyTitle: string;
  emptyDescription: string;
  loadError: string;
  retry: string;
};

export function PreparationWidget({
  instance,
  data,
  loading = false,
  error = false,
  onRetry,
  locale,
  labels,
  actions,
}: {
  instance: WidgetInstance;
  data: PreparationWidgetData | null;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  locale: string;
  labels: PreparationWidgetLabels;
  actions?: {
    openService?: WidgetAction;
    createService?: WidgetAction;
  };
}) {
  const minutes =
    data && data.totalDurationSeconds !== null && data.totalDurationSeconds > 0
      ? Math.round(data.totalDurationSeconds / 60)
      : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={labels.title}
        action={<ClipboardCheck className="h-4 w-4 text-m3-secondary" aria-hidden="true" />}
      />
      {loading ? (
        <WidgetLoadingRows count={2} />
      ) : error ? (
        <WidgetDataError message={labels.loadError} retryLabel={labels.retry} onRetry={onRetry} />
      ) : data ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile
              dateKey={data.dateKey}
              daysFromToday={data.daysFromToday}
              locale={locale}
              todayLabel={labels.today}
              tomorrowLabel={labels.tomorrow}
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-base font-semibold leading-snug text-m3-text">
                {data.name}
              </p>
              <p className="mt-1 text-caption">
                {formatLongDate(data.dateKey, locale)}
                {data.startTime ? ` · ${formatClock(data.startTime, locale)}` : ""}
              </p>
              {data.status ? (
                <div className="mt-2">
                  <WidgetServiceStatusBadge
                    status={data.status}
                    draftLabel={labels.draft}
                    publishedLabel={labels.published}
                  />
                </div>
              ) : null}
            </div>
          </div>
          <div className="mt-3 grid min-h-0 flex-1 auto-rows-fr grid-cols-3 gap-2">
            <WidgetStat label={labels.songs} value={data.songCount ?? "—"} />
            <WidgetStat label={labels.serviceItems} value={data.elementCount ?? "—"} />
            <WidgetStat
              label={labels.duration}
              value={minutes === null ? "—" : labels.durationMinutes(minutes)}
            />
          </div>
          <div className="mt-3">
            {data.responsibilityCount > 0 ? (
              <>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-caption">
                  <span className="truncate">{labels.assignmentCoverage}</span>
                  <span className="shrink-0 font-medium tabular-nums text-m3-text">
                    {data.assignedResponsibilityCount}/{data.responsibilityCount}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-m3-hover"
                  role="progressbar"
                  aria-label={labels.assignmentCoverage}
                  aria-valuemin={0}
                  aria-valuemax={data.responsibilityCount}
                  aria-valuenow={data.assignedResponsibilityCount}
                >
                  <div
                    className="h-full rounded-full bg-m3-primary transition-[width] duration-300 motion-reduce:transition-none"
                    style={{
                      width: `${(data.assignedResponsibilityCount / data.responsibilityCount) * 100}%`,
                    }}
                  />
                </div>
              </>
            ) : (
              <p className="text-caption">{labels.noServiceAssignments}</p>
            )}
          </div>
          {actions?.openService ? (
            <WidgetActionControl
              action={{
                ...actions.openService,
                label: data.status === "draft" ? labels.continuePreparing : labels.openService,
              }}
              variant="link"
              className="mt-auto self-start"
            />
          ) : null}
        </div>
      ) : (
        <WidgetEmptyState
          icon={<ClipboardCheck className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          action={
            actions?.createService ? (
              <WidgetActionControl action={actions.createService} variant="primary" size="sm" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}
