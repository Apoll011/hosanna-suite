import { useAuth, type Organization } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { usePlanningSettings } from "@/src/hooks/usePersonalSettings";
import { useI18n } from "@/src/lib/i18n";
import {
  addWidget,
  isWidgetEligible,
  normalizeLayout,
  removeWidget,
  updateWidget,
  type DashboardContext,
  type DashboardLayout,
  type WidgetInstance,
} from "@hosanna/dashboard/core";
import {
  planningDashboardRegistry,
  planningDashboardWidgets,
} from "@hosanna/dashboard/catalogs/planning";
import {
  Dashboard,
  DashboardBarChart,
  DashboardChartLegend,
  WidgetEmptyBox,
  WidgetErrorBox,
  WidgetHeader,
  type WidgetRendererProps,
  type WidgetRenderers,
} from "@hosanna/dashboard/react";
import { GridstackAdapter } from "@hosanna/dashboard/gridstack";
import { Badge, Button, Modal, Spinner, Surface, useCan } from "@hosanna/ui";
import { useAgenda, useServices } from "@hosanna/workspace-data/react";
import type { AgendaEvent, ResponsibilityDefinition, Service } from "@hosanna/workspace-data/types";
import {
  CalendarDays,
  CalendarRange,
  ChartColumnIncreasing,
  ClipboardCheck,
  Church,
  CircleAlert,
  ListMusic,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { buildEventListEntries, type EventListEntry } from "../utils/eventListModel";
import { buildServiceListEntries, toDateKey } from "../utils/serviceListModel";
import {
  buildPlanningDashboardPreset,
  readTodoItems,
  type PlanningDashboardPreset,
} from "../utils/dashboardModel";

type DashboardData = {
  events: AgendaEvent[];
  services: Service[];
  definitions: ResponsibilityDefinition[];
  eventsLoading: boolean;
  servicesLoading: boolean;
  eventsError: boolean;
  servicesError: boolean;
  reloadEvents: () => void;
  reloadServices: () => void;
  organization: Organization | null;
};

const DashboardDataContext = createContext<DashboardData | null>(null);

function useDashboardData(): DashboardData {
  const value = useContext(DashboardDataContext);
  if (!value) throw new Error("Planning dashboard data is unavailable");
  return value;
}

function DashboardDataGate({
  canAccessAgenda,
  canAccessServices,
  organization,
  children,
}: {
  canAccessAgenda: boolean;
  canAccessServices: boolean;
  organization: Organization | null;
  children: ReactNode;
}) {
  if (canAccessAgenda && canAccessServices) {
    return <AgendaAndServicesData organization={organization}>{children}</AgendaAndServicesData>;
  }
  if (canAccessAgenda) {
    return <AgendaData organization={organization}>{children}</AgendaData>;
  }
  if (canAccessServices) {
    return <ServicesData organization={organization}>{children}</ServicesData>;
  }
  return (
    <DashboardDataContext.Provider value={emptyDashboardData(organization)}>
      {children}
    </DashboardDataContext.Provider>
  );
}

function emptyDashboardData(organization: Organization | null): DashboardData {
  return {
    events: [],
    services: [],
    definitions: [],
    eventsLoading: false,
    servicesLoading: false,
    eventsError: false,
    servicesError: false,
    reloadEvents: () => {},
    reloadServices: () => {},
    organization,
  };
}

function AgendaAndServicesData({
  organization,
  children,
}: {
  organization: Organization | null;
  children: ReactNode;
}) {
  const agenda = useAgenda();
  const { servicesQuery } = useServices(true);
  return (
    <DashboardDataContext.Provider
      value={{
        events: agenda.events,
        services: servicesQuery.data ?? [],
        definitions: agenda.definitions,
        eventsLoading: agenda.isLoading,
        servicesLoading: servicesQuery.isLoading,
        servicesError: servicesQuery.isError,
        eventsError: agenda.isError,
        reloadEvents: agenda.reload,
        reloadServices: () => void servicesQuery.refetch(),
        organization,
      }}
    >
      {children}
    </DashboardDataContext.Provider>
  );
}

function AgendaData({
  organization,
  children,
}: {
  organization: Organization | null;
  children: ReactNode;
}) {
  const agenda = useAgenda();
  return (
    <DashboardDataContext.Provider
      value={{
        ...emptyDashboardData(organization),
        events: agenda.events,
        definitions: agenda.definitions,
        eventsLoading: agenda.isLoading,
        eventsError: agenda.isError,
        reloadEvents: agenda.reload,
      }}
    >
      {children}
    </DashboardDataContext.Provider>
  );
}

function ServicesData({
  organization,
  children,
}: {
  organization: Organization | null;
  children: ReactNode;
}) {
  const { servicesQuery } = useServices(true);
  return (
    <DashboardDataContext.Provider
      value={{
        ...emptyDashboardData(organization),
        services: servicesQuery.data ?? [],
        servicesLoading: servicesQuery.isLoading,
        servicesError: servicesQuery.isError,
        reloadServices: () => void servicesQuery.refetch(),
      }}
    >
      {children}
    </DashboardDataContext.Provider>
  );
}

function dateKeyNow(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function isUpcomingService(dateKey: string, startTime: string | null, now: Date): boolean {
  const today = dateKeyNow(now);
  if (dateKey > today) return true;
  if (dateKey < today) return false;
  if (!startTime) return true;
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return startTime >= currentTime;
}

function nextEventEntry(
  events: AgendaEvent[],
  services: Service[],
  now: Date,
): EventListEntry | null {
  return (
    buildEventListEntries(events, services, now)
      .filter((entry) => entry.startsAt >= now.getTime())
      .sort((a, b) => a.startsAt - b.startsAt)[0] ?? null
  );
}

function LoadingRows({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-4 w-2/3 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

function DataError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <WidgetErrorBox
      message={t("planningDashboard.loadError")}
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("planningDashboard.retry")}
        </Button>
      }
    />
  );
}

function NextServiceWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { services, servicesLoading, servicesError, reloadServices, events, eventsLoading } =
    useDashboardData();
  const { navigate } = useAppNavigate();
  const { organization } = useAuth();
  const now = new Date();
  const next = buildServiceListEntries(services, events)
    .filter(
      (entry) =>
        entry.status !== "archived" && isUpcomingService(entry.dateKey, entry.startTime, now),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0];

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.nextService")}
        action={<Church className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {servicesLoading || eventsLoading ? (
        <LoadingRows />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : next ? (
        <div className="flex flex-1 flex-col items-start">
          <p className="text-xl font-semibold text-m3-text">{next.service.name}</p>
          <p className="mt-1 text-sm text-m3-secondary">
            {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
            {next.startTime ? ` · ${next.startTime}` : ""}
          </p>
          <div className="mt-3">
            <Badge variant={next.status === "draft" ? "warning" : "success"}>
              {next.status === "draft"
                ? t("planningDashboard.draft")
                : t("planningDashboard.published")}
            </Badge>
          </div>
          {next.elementCount > 0 || next.responsibilityCount > 0 || next.location ? (
            <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-3 border-t border-m3-border/60 pt-4 text-sm">
              {next.elementCount > 0 ? (
                <div>
                  <dt className="text-xs text-m3-secondary">
                    {t("planningDashboard.serviceItems")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-m3-text">{next.elementCount}</dd>
                </div>
              ) : null}
              {instance.h >= 4 && next.songCount > 0 ? (
                <div>
                  <dt className="text-xs text-m3-secondary">{t("planningDashboard.songs")}</dt>
                  <dd className="mt-0.5 font-medium text-m3-text">{next.songCount}</dd>
                </div>
              ) : null}
              {instance.h >= 4 && next.totalDurationSeconds > 0 ? (
                <div>
                  <dt className="text-xs text-m3-secondary">{t("planningDashboard.duration")}</dt>
                  <dd className="mt-0.5 font-medium text-m3-text">
                    {t("planningDashboard.serviceDuration", {
                      minutes: Math.round(next.totalDurationSeconds / 60),
                    })}
                  </dd>
                </div>
              ) : null}
              {next.responsibilityCount > 0 ? (
                <div>
                  <dt className="text-xs text-m3-secondary">
                    {t("planningDashboard.serviceAssignments")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-m3-text">
                    {t("planningDashboard.assignmentCount", {
                      assigned: next.assignedResponsibilityCount,
                      total: next.responsibilityCount,
                    })}
                  </dd>
                </div>
              ) : null}
              {next.location ? (
                <div className="min-w-0">
                  <dt className="text-xs text-m3-secondary">{t("planningDashboard.location")}</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 font-medium text-m3-text">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{next.location}</span>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
          <Button
            className="mt-auto"
            variant="link"
            onClick={() =>
              organization?.slug && navigate(`/${organization.slug}/services/${next.service.id}`)
            }
          >
            {next.status === "draft"
              ? t("planningDashboard.continuePreparing")
              : t("planningDashboard.openService")}
          </Button>
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<Church className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingService")}
        />
      )}
    </div>
  );
}

function NextEventWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, services, eventsLoading, eventsError, reloadEvents } = useDashboardData();
  const { navigate } = useAppNavigate();
  const { organization } = useAuth();
  const next = nextEventEntry(events, services, new Date());

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.nextEvent")}
        action={<CalendarRange className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading ? (
        <LoadingRows />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : next ? (
        <div className="flex flex-1 flex-col items-start">
          <p className="text-xl font-semibold text-m3-text">{next.event.title}</p>
          <p className="mt-1 text-sm text-m3-secondary">
            {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
            {" · "}
            {next.event.time}
          </p>
          {next.event.location ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-m3-secondary">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {next.event.location}
            </p>
          ) : null}
          {instance.h >= 4 && next.event.notes?.trim() ? (
            <p className="mt-4 max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-m3-secondary">
              {next.event.notes.trim()}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-2">
            {next.event.responsibilities.length > 0 ? (
              <Badge variant="neutral">
                {t("planningDashboard.responsibilityCount", {
                  count: next.event.responsibilities.length,
                })}
              </Badge>
            ) : null}
            {next.event.linkedServiceId ? (
              <Badge variant="neutral">{t("planningDashboard.linkedService")}</Badge>
            ) : null}
          </div>
          <Button
            className="mt-auto"
            variant="link"
            onClick={() =>
              organization?.slug && navigate(`/${organization.slug}/events/${next.event.id}`)
            }
          >
            {t("planningDashboard.openEvent")}
          </Button>
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<CalendarRange className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingEvent")}
        />
      )}
    </div>
  );
}

function EventDetailsWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, services, definitions, eventsLoading, eventsError, reloadEvents, organization } =
    useDashboardData();
  const { navigate } = useAppNavigate();
  const next = nextEventEntry(events, services, new Date());
  const linkedService = next?.event.linkedServiceId
    ? services.find((service) => service.id === next.event.linkedServiceId)
    : null;
  const definitionsById = new Map(definitions.map((definition) => [definition.id, definition]));
  const membersById = new Map((organization?.members ?? []).map((member) => [member.id, member]));
  const teamsById = new Map((organization?.teams ?? []).map((team) => [team.id, team]));

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.eventDetails")}
        action={<Users className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading ? (
        <LoadingRows />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : next ? (
        <div className="space-y-2 text-sm">
          <p className="font-medium text-m3-text">{next.event.title}</p>
          <p className="text-xs text-m3-secondary">
            {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
            {" · "}
            {next.event.time}
            {next.event.location ? ` · ${next.event.location}` : ""}
          </p>
          {next.event.responsibilities.length > 0 ? (
            <ul className="space-y-2">
              {next.event.responsibilities.map((assignment) => {
                const definition = definitionsById.get(assignment.definitionId);
                const assigned = assignment.assignees
                  .map((assignee) =>
                    assignee.type === "external"
                      ? assignee.name
                      : membersById.get(assignee.memberId)?.user.name,
                  )
                  .filter((name): name is string => Boolean(name));
                const teams = (definition?.teamIds ?? [])
                  .map((teamId) => teamsById.get(teamId)?.name)
                  .filter((name): name is string => Boolean(name));
                return (
                  <li key={assignment.id} className="flex flex-wrap gap-x-2 gap-y-1">
                    <span className="text-m3-secondary">
                      {definition?.label ?? t("planningDashboard.assigned")}:
                    </span>
                    <span>
                      {[...teams, ...assigned].join(", ") || t("planningDashboard.noAssignment")}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-m3-secondary">{t("planningDashboard.noAssignment")}</p>
          )}
          {linkedService ? (
            <button
              type="button"
              className="min-h-10 rounded-md text-left text-m3-primary hover:underline focus-visible:outline-2 focus-visible:outline-m3-primary"
              onClick={() =>
                organization?.slug && navigate(`/${organization.slug}/services/${linkedService.id}`)
              }
            >
              {t("planningDashboard.linkedService")}: {linkedService.name}
            </button>
          ) : null}
          {instance.h >= 4 && next.event.notes?.trim() ? (
            <p className="whitespace-pre-wrap pt-1 leading-relaxed text-m3-secondary">
              {next.event.notes.trim()}
            </p>
          ) : null}
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<Users className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingEvent")}
        />
      )}
    </div>
  );
}

type Activity = {
  id: string;
  title: string;
  date: string;
  kind: "event" | "service";
  targetId: string;
};

function UpcomingActivityWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const {
    events,
    services,
    eventsLoading,
    servicesLoading,
    eventsError,
    servicesError,
    reloadEvents,
    reloadServices,
    organization,
  } = useDashboardData();
  const { navigate } = useAppNavigate();
  const now = new Date();
  const upcomingEvents = buildEventListEntries(events, services, now).filter(
    (entry) => entry.startsAt >= now.getTime(),
  );
  const linkedServiceIds = new Set(
    upcomingEvents
      .map((entry) => entry.event.linkedServiceId)
      .filter((id): id is string => Boolean(id)),
  );
  const activities: Activity[] = [
    ...upcomingEvents.map((entry) => ({
      id: `event:${entry.event.id}`,
      title: entry.event.title,
      date: entry.event.date + `T${entry.event.time}`,
      kind: "event" as const,
      targetId: entry.event.id,
    })),
    ...services
      .filter(
        (service) =>
          !service.archived &&
          !linkedServiceIds.has(service.id) &&
          isUpcomingService(toDateKey(service.date), null, now),
      )
      .map((service) => ({
        id: `service:${service.id}`,
        title: service.name,
        date: `${toDateKey(service.date)}T00:00`,
        kind: "service" as const,
        targetId: service.id,
      })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, instance.h >= 4 ? 8 : 4);

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.upcomingActivity")}
        action={<CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading || servicesLoading ? (
        <LoadingRows count={3} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : activities.length > 0 ? (
        <ul className="divide-y divide-m3-border/60">
          {activities.map((activity) => (
            <li key={activity.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-m3-primary"
                onClick={() =>
                  organization?.slug &&
                  navigate(
                    `/${organization.slug}/${activity.kind === "event" ? "events" : "services"}/${activity.targetId}`,
                  )
                }
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{activity.title}</span>
                  <span className="text-caption text-m3-secondary">
                    {new Date(activity.date).toLocaleDateString(locale, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </span>
                <Badge variant="neutral">
                  {activity.kind === "event"
                    ? t("planningDashboard.nextEvent")
                    : t("planningDashboard.nextService")}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-m3-secondary">{t("planningDashboard.noEvents")}</p>
      )}
    </div>
  );
}

function PlanningMetricsWidget() {
  const { t } = useI18n();
  const {
    events,
    services,
    eventsLoading,
    servicesLoading,
    eventsError,
    servicesError,
    reloadEvents,
    reloadServices,
  } = useDashboardData();
  const today = toDateKey(new Date());
  const end = toDateKey(new Date(Date.now() + 29 * 86_400_000));
  const rangeEvents = events.filter((event) => {
    const date = toDateKey(event.date);
    return !event.isDeleted && date >= today && date <= end;
  });
  const linkedServiceIds = new Set(
    rangeEvents.map((event) => event.linkedServiceId).filter(Boolean),
  );
  const rangeServices = buildServiceListEntries(services, events).filter(
    (entry) =>
      !entry.service.deleted &&
      entry.status !== "archived" &&
      entry.dateKey >= today &&
      entry.dateKey <= end,
  );
  const unlinkedServices = rangeServices.filter((entry) => !linkedServiceIds.has(entry.service.id));
  const openRoles = rangeEvents.reduce(
    (count, event) =>
      count + event.responsibilities.filter((item) => item.assignees.length === 0).length,
    0,
  );
  const metrics = [
    { label: t("planningDashboard.monthEvents"), value: rangeEvents.length },
    { label: t("planningDashboard.monthServices"), value: rangeServices.length },
    { label: t("planningDashboard.openRoles"), value: openRoles },
  ];

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.monthOverview")}
        action={<CalendarDays className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading || servicesLoading ? (
        <LoadingRows count={1} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <p className="text-sm text-m3-secondary">{t("planningDashboard.next30Days")}</p>
          <dl className="grid grid-cols-3 gap-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="min-w-0">
                <dd className="tabular-nums text-2xl font-semibold text-m3-text">{metric.value}</dd>
                <dt className="mt-1 text-xs leading-snug text-m3-secondary">{metric.label}</dt>
              </div>
            ))}
          </dl>
          <p className="text-xs text-m3-secondary">
            {t("planningDashboard.serviceAndEventTotal", {
              count: rangeEvents.length + unlinkedServices.length,
            })}
          </p>
        </div>
      )}
    </div>
  );
}

function ScheduleChartWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const {
    events,
    services,
    eventsLoading,
    servicesLoading,
    eventsError,
    servicesError,
    reloadEvents,
    reloadServices,
  } = useDashboardData();
  const now = new Date();
  const today = toDateKey(now);
  const eventEntries = buildEventListEntries(events, services, now).filter(
    (entry) => entry.dateKey >= today,
  );
  const linkedServiceIds = new Set(
    eventEntries.map((entry) => entry.event.linkedServiceId).filter(Boolean),
  );
  const serviceEntries = buildServiceListEntries(services, events).filter(
    (entry) =>
      !entry.service.deleted &&
      entry.status !== "archived" &&
      entry.dateKey >= today &&
      !linkedServiceIds.has(entry.service.id),
  );
  const weeks = Array.from({ length: 6 }, (_, index) => {
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index * 7);
    const endDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + 6,
    );
    const start = toDateKey(startDate);
    const end = toDateKey(endDate);
    return {
      start,
      end,
      events: eventEntries.filter((entry) => entry.dateKey >= start && entry.dateKey <= end).length,
      services: serviceEntries.filter((entry) => entry.dateKey >= start && entry.dateKey <= end)
        .length,
    };
  });
  const series = [
    {
      key: "events",
      label: t("planningDashboard.nextEvent"),
      color: "var(--m3-primary)",
      stackId: "schedule",
    },
    {
      key: "services",
      label: t("planningDashboard.nextService"),
      color: "var(--m3-success)",
      stackId: "schedule",
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.scheduleChart")}
        action={<ChartColumnIncreasing className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading || servicesLoading ? (
        <LoadingRows count={3} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : eventEntries.length || serviceEntries.length ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <DashboardChartLegend series={series} />
          <DashboardBarChart
            data={weeks.map((week) => ({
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
            {t("planningDashboard.scheduleChartRange", { count: weeks.length })}
          </p>
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<ChartColumnIncreasing className="h-4 w-4" />}
          title={t("planningDashboard.noScheduleActivity")}
        />
      )}
    </div>
  );
}

function ServiceQueueWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const {
    events,
    services,
    servicesLoading,
    eventsLoading,
    servicesError,
    eventsError,
    reloadServices,
    reloadEvents,
  } = useDashboardData();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const entries = buildServiceListEntries(services, events)
    .filter(
      (entry) =>
        entry.status !== "archived" &&
        isUpcomingService(entry.dateKey, entry.startTime, new Date()),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const limit = instance.h >= 4 ? 6 : 3;

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.serviceQueue")}
        action={<ListMusic className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {servicesLoading || eventsLoading ? (
        <LoadingRows count={2} />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : entries.length ? (
        <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto">
          {entries.slice(0, limit).map((entry) => (
            <li key={entry.service.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-m3-primary"
                onClick={() =>
                  organization?.slug &&
                  navigate(`/${organization.slug}/services/${entry.service.id}`)
                }
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{entry.service.name}</span>
                  <span className="text-xs text-m3-secondary">
                    {new Date(`${entry.dateKey}T00:00:00`).toLocaleDateString(locale, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                    {entry.startTime ? ` · ${entry.startTime}` : ""}
                  </span>
                </span>
                <Badge variant={entry.status === "draft" ? "warning" : "success"}>
                  {entry.status === "draft"
                    ? t("planningDashboard.draft")
                    : t("planningDashboard.published")}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <WidgetEmptyBox
          icon={<Church className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingService")}
        />
      )}
    </div>
  );
}

function OpenRolesWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, eventsLoading, eventsError, reloadEvents, definitions } = useDashboardData();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const now = new Date();
  const open = buildEventListEntries(events, [], now)
    .filter((entry) => entry.startsAt >= now.getTime())
    .flatMap((entry) =>
      entry.event.responsibilities
        .filter((responsibility) => responsibility.assignees.length === 0)
        .map((responsibility) => ({ entry, responsibility })),
    );
  const limit = instance.h >= 4 ? 8 : 4;

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.openRoles")}
        action={<CircleAlert className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading ? (
        <LoadingRows count={2} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : open.length ? (
        <>
          <p className="mb-2 text-xs text-m3-secondary">
            {t("planningDashboard.openRoleCount", { count: open.length })}
          </p>
          <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto">
            {open.slice(0, limit).map(({ entry, responsibility }) => {
              const label =
                definitions.find((definition) => definition.id === responsibility.definitionId)
                  ?.label ?? t("planningDashboard.assigned");
              return (
                <li key={`${entry.event.id}:${responsibility.id}`}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-m3-primary"
                    onClick={() =>
                      organization?.slug &&
                      navigate(`/${organization.slug}/events/${entry.event.id}`)
                    }
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{label}</span>
                      <span className="block truncate text-xs text-m3-secondary">
                        {entry.event.title}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-m3-secondary">
                      {new Date(`${entry.dateKey}T00:00:00`).toLocaleDateString(locale, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <WidgetEmptyBox
          icon={<ClipboardCheck className="h-4 w-4" />}
          title={t("planningDashboard.noOpenRoles")}
        />
      )}
    </div>
  );
}

function PreparationWidget() {
  const { t } = useI18n();
  const {
    services,
    events,
    servicesLoading,
    eventsLoading,
    servicesError,
    eventsError,
    reloadServices,
    reloadEvents,
  } = useDashboardData();
  const next = buildServiceListEntries(services, events)
    .filter(
      (entry) =>
        entry.status !== "archived" &&
        isUpcomingService(entry.dateKey, entry.startTime, new Date()),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0];

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={t("planningDashboard.preparation")}
        action={<ClipboardCheck className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {servicesLoading || eventsLoading ? (
        <LoadingRows count={2} />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : next ? (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <div>
            <p className="truncate font-medium text-m3-text">{next.service.name}</p>
            <p className="mt-1 text-xs text-m3-secondary">
              {t("planningDashboard.preparationSummary", {
                songs: next.songCount,
                items: next.elementCount,
              })}
            </p>
          </div>
          {next.responsibilityCount > 0 ? (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-m3-secondary">
                  {t("planningDashboard.assignmentCoverage")}
                </span>
                <span className="tabular-nums font-medium text-m3-text">
                  {next.assignedResponsibilityCount}/{next.responsibilityCount}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-m3-hover"
                role="progressbar"
                aria-label={t("planningDashboard.assignmentCoverage")}
                aria-valuemin={0}
                aria-valuemax={next.responsibilityCount}
                aria-valuenow={next.assignedResponsibilityCount}
              >
                <div
                  className="h-full rounded-full bg-m3-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{
                    width: `${(next.assignedResponsibilityCount / next.responsibilityCount) * 100}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-m3-secondary">
              {t("planningDashboard.noServiceAssignments")}
            </p>
          )}
          {next.totalDurationSeconds > 0 ? (
            <p className="text-xs text-m3-secondary">
              {t("planningDashboard.serviceDuration", {
                minutes: Math.round(next.totalDurationSeconds / 60),
              })}
            </p>
          ) : null}
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<ClipboardCheck className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingService")}
        />
      )}
    </div>
  );
}

function TodoWidget({ instance, onUpdate }: WidgetRendererProps) {
  const { t } = useI18n();
  const items = readTodoItems(instance.data);
  const [draft, setDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const title =
    typeof instance.config?.title === "string" && instance.config.title.trim()
      ? instance.config.title
      : t("planningDashboard.todoDefaultTitle");
  const completedCount = items.filter((item) => item.done).length;
  const saveItems = (next: typeof items) =>
    onUpdate?.({ data: { ...(instance.data ?? {}), items: next } });

  return (
    <div className="flex h-full flex-col">
      <WidgetHeader
        title={title}
        action={
          <button
            type="button"
            className="min-h-9 rounded-md px-2 text-xs text-m3-primary hover:bg-m3-primary/10 focus-visible:outline-2 focus-visible:outline-m3-primary"
            onClick={() => {
              setTitleDraft(title);
              setRenaming(true);
            }}
          >
            {t("planningDashboard.rename")}
          </button>
        }
      />
      {items.length > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-3 text-xs text-m3-secondary">
          <span>
            {t("planningDashboard.taskProgress", {
              completed: completedCount,
              total: items.length,
            })}
          </span>
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-m3-hover" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-m3-primary transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${(completedCount / items.length) * 100}%` }}
            />
          </span>
        </div>
      ) : null}
      {renaming ? (
        <form
          className="mb-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const nextTitle = titleDraft.trim();
            if (nextTitle) onUpdate?.({ config: { ...(instance.config ?? {}), title: nextTitle } });
            setRenaming(false);
          }}
        >
          <input
            aria-label={t("planningDashboard.todoTitleLabel")}
            className="min-h-10 min-w-0 flex-1 rounded-md border border-m3-border bg-m3-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-m3-primary"
            maxLength={80}
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
          />
          <Button type="submit" size="sm">
            {t("planningDashboard.saveTitle")}
          </Button>
        </form>
      ) : null}
      <form
        className="mb-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const taskTitle = draft.trim();
          if (!taskTitle) return;
          saveItems([...items, { id: crypto.randomUUID(), title: taskTitle, done: false }]);
          setDraft("");
        }}
      >
        <input
          aria-label={t("planningDashboard.taskPlaceholder")}
          className="min-h-10 min-w-0 flex-1 rounded-md border border-m3-border bg-m3-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-m3-primary"
          maxLength={300}
          placeholder={t("planningDashboard.taskPlaceholder")}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" size="icon" aria-label={t("planningDashboard.addTask")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
      {items.length > 0 ? (
        <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className="flex min-h-12 items-center gap-3 py-1.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                aria-label={`${t(item.done ? "planningDashboard.markUndone" : "planningDashboard.markDone")}: ${item.title}`}
                className="planning-todo-checkbox group/check flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-m3-hover text-white transition-[background-color,transform] duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary active:scale-95 motion-reduce:transition-none"
                data-checked={item.done || undefined}
                onClick={() =>
                  saveItems(
                    items.map((entry) =>
                      entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                    ),
                  )
                }
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="m6 12.5 4 4L18 8" />
                </svg>
              </button>
              <span
                className={`planning-todo-label relative min-w-0 flex-1 break-words text-sm ${item.done ? "text-m3-secondary" : "text-m3-text"}`}
                data-checked={item.done || undefined}
              >
                {item.title}
              </span>
              <button
                type="button"
                className="min-h-9 rounded-md px-2 text-xs text-m3-secondary hover:bg-m3-hover hover:text-m3-danger focus-visible:outline-2 focus-visible:outline-m3-primary"
                aria-label={`${t("planningDashboard.deleteTask")}: ${item.title}`}
                onClick={() => saveItems(items.filter((entry) => entry.id !== item.id))}
              >
                {t("planningDashboard.deleteTask")}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-m3-border bg-m3-sidebar/40 px-4 py-6 text-center">
          <p className="text-sm font-medium text-m3-text">{t("planningDashboard.noTasks")}</p>
          <p className="mt-1 max-w-xs text-xs text-m3-secondary">
            {t("planningDashboard.todoEmptyHint")}
          </p>
        </div>
      )}
    </div>
  );
}

const planningRenderers: WidgetRenderers = {
  "planning.next-service": NextServiceWidget,
  "planning.next-event": NextEventWidget,
  "planning.event-details": EventDetailsWidget,
  "planning.upcoming-activity": UpcomingActivityWidget,
  "planning.schedule-chart": ScheduleChartWidget,
  "planning.service-queue": ServiceQueueWidget,
  "planning.open-roles": OpenRolesWidget,
  "planning.month-overview": PlanningMetricsWidget,
  "planning.preparation": PreparationWidget,
  "planning.todo": TodoWidget,
};

function PresetPreview({ preset }: { preset: PlanningDashboardPreset }) {
  const blocks: Record<PlanningDashboardPreset, string[]> = {
    "service-first": [
      "col-span-6 row-span-1",
      "col-span-6 row-span-1",
      "col-span-6 row-span-1",
      "col-span-6 row-span-1",
      "col-span-8 row-span-1 bg-m3-primary/10",
      "col-span-4 row-span-1",
      "col-span-6 row-span-1",
      "col-span-6 row-span-1",
    ],
    "event-first": [
      "col-span-7 row-span-1",
      "col-span-5 row-span-1",
      "col-span-7 row-span-1",
      "col-span-5 row-span-1",
      "col-span-8 row-span-1 bg-m3-primary/10",
      "col-span-4 row-span-1",
      "col-span-8 row-span-1",
      "col-span-4 row-span-1",
    ],
    "timeline-first": [
      "col-span-8 row-span-1 bg-m3-primary/10",
      "col-span-4 row-span-1",
      "col-span-8 row-span-1 bg-m3-primary/10",
      "col-span-4 row-span-1",
      "col-span-8 row-span-1",
      "col-span-4 row-span-1",
      "col-span-12 row-span-1",
    ],
  };
  return (
    <div className="grid h-28 grid-cols-12 grid-rows-4 gap-1.5" aria-hidden="true">
      {blocks[preset].map((block, index) => (
        <div key={index} className={`${block} rounded-md border border-m3-border bg-m3-sidebar`} />
      ))}
    </div>
  );
}

const PRESETS: Array<{
  id: PlanningDashboardPreset;
  titleKey:
    | "planningDashboard.serviceFirst"
    | "planningDashboard.eventFirst"
    | "planningDashboard.timelineFirst";
  descriptionKey:
    | "planningDashboard.serviceFirstDescription"
    | "planningDashboard.eventFirstDescription"
    | "planningDashboard.timelineFirstDescription";
}> = [
  {
    id: "service-first",
    titleKey: "planningDashboard.serviceFirst",
    descriptionKey: "planningDashboard.serviceFirstDescription",
  },
  {
    id: "event-first",
    titleKey: "planningDashboard.eventFirst",
    descriptionKey: "planningDashboard.eventFirstDescription",
  },
  {
    id: "timeline-first",
    titleKey: "planningDashboard.timelineFirst",
    descriptionKey: "planningDashboard.timelineFirstDescription",
  },
];

export function HomePage() {
  const { t } = useI18n();
  const { organization } = useAuth();
  const { settings, updateSetting } = usePlanningSettings();
  const serviceAccess = useCan("service.access");
  const agendaAccess = useCan("agenda.access");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DashboardLayout | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const orgId = organization?.id;
  const savedLayout = orgId ? (settings.dashboardLayouts[orgId] ?? null) : null;
  const selectedPreset = orgId
    ? (settings.dashboardPresets[orgId] ?? "service-first")
    : "service-first";
  const permissions = useMemo(
    () => [
      ...(serviceAccess.granted ? ["service.access"] : []),
      ...(agendaAccess.granted ? ["agenda.access"] : []),
    ],
    [agendaAccess.granted, serviceAccess.granted],
  );
  const dashboardContext = useMemo<DashboardContext>(
    () => ({
      permissions,
      orgRole: null,
      apps: [{ id: "planning", status: "live", accessible: true }],
    }),
    [permissions],
  );
  const currentLayout = editing ? draft : savedLayout;
  const renderLayout = useMemo(
    () =>
      currentLayout
        ? {
            ...normalizeLayout(currentLayout, planningDashboardRegistry),
            items: currentLayout.items.filter((item) => {
              const definition = planningDashboardRegistry.get(item.widget);
              return definition && isWidgetEligible(definition, dashboardContext);
            }),
          }
        : null,
    [currentLayout, dashboardContext],
  );
  const gallery = useMemo(
    () =>
      planningDashboardWidgets.filter((definition) =>
        isWidgetEligible(definition, dashboardContext),
      ),
    [dashboardContext],
  );
  const showSetup = !renderLayout || renderLayout.items.length === 0;

  useEffect(() => {
    const update = () => setMobile(window.matchMedia("(max-width: 767px)").matches);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const saveLayout = useCallback(
    (layout: DashboardLayout) => {
      if (!orgId) return;
      updateSetting("dashboardLayouts", {
        ...settings.dashboardLayouts,
        [orgId]: normalizeLayout(layout, planningDashboardRegistry),
      });
    },
    [orgId, settings.dashboardLayouts, updateSetting],
  );

  const choosePreset = (preset: PlanningDashboardPreset) => {
    if (!orgId) return;
    const layout = buildPlanningDashboardPreset(preset);
    updateSetting("dashboardPresets", { ...settings.dashboardPresets, [orgId]: preset });
    saveLayout(layout);
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };

  const beginEditing = () => {
    if (savedLayout) {
      setDraft(structuredClone(savedLayout));
      setEditing(true);
    }
  };
  const cancelEditing = () => {
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };
  const finishEditing = () => {
    if (draft) saveLayout(draft);
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };
  const resetEditing = () => setDraft(buildPlanningDashboardPreset(selectedPreset));
  const handleRemove = (instanceId: string) => {
    setDraft((layout) => (layout ? removeWidget(layout, instanceId) : layout));
  };
  const handleAddWidget = (widgetId: string) => {
    setDraft((layout) =>
      layout
        ? addWidget(
            layout,
            widgetId,
            planningDashboardRegistry,
            `${widgetId}:${crypto.randomUUID()}`,
          )
        : layout,
    );
  };
  const handleWidgetUpdate = (
    instanceId: string,
    update: Partial<Pick<WidgetInstance, "config" | "data">>,
  ) => {
    const base = editing ? draft : savedLayout;
    if (!base) return;
    const next = updateWidget(base, instanceId, update, planningDashboardRegistry);
    if (editing) setDraft(next);
    else saveLayout(next);
  };
  const handleLayoutChange = (next: DashboardLayout) => {
    setDraft((current) =>
      current
        ? {
            ...next,
            items: next.items.filter((item) =>
              current.items.some((currentItem) => currentItem.instanceId === item.instanceId),
            ),
          }
        : current,
    );
  };

  if (!orgId || serviceAccess.loading || agendaAccess.loading) {
    return (
      <main className="flex min-h-0 flex-1 items-center justify-center">
        <Spinner size="md" label={t("common.loading")} />
      </main>
    );
  }

  const canAccessAgenda = agendaAccess.granted;
  const canAccessServices = serviceAccess.granted;

  return (
    <DashboardDataGate
      canAccessAgenda={canAccessAgenda}
      canAccessServices={canAccessServices}
      organization={organization}
    >
      <main className="min-h-0 flex-1 overflow-y-auto p-4 pb-10 sm:p-6 lg:p-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-display">{t("planningDashboard.title")}</h1>
            <p className="mt-1 text-muted">{organization.name}</p>
          </div>
          {editing && !showSetup ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => setGalleryOpen(true)}
                icon={<Plus className="h-4 w-4" aria-hidden />}
              >
                {t("planningDashboard.addWidget")}
              </Button>
              <Button variant="ghost" onClick={resetEditing}>
                {t("planningDashboard.reset")}
              </Button>
              <Button variant="outline" onClick={cancelEditing}>
                {t("planningDashboard.cancel")}
              </Button>
              <Button onClick={finishEditing}>{t("planningDashboard.done")}</Button>
            </div>
          ) : !showSetup ? (
            <Button variant="outline" onClick={beginEditing}>
              {t("planningDashboard.personalize")}
            </Button>
          ) : editing ? (
            <Button variant="outline" onClick={cancelEditing}>
              {t("planningDashboard.cancel")}
            </Button>
          ) : null}
        </header>

        {showSetup ? (
          <section aria-labelledby="dashboard-layout-title">
            <h2 id="dashboard-layout-title" className="mb-1 text-title">
              {t("planningDashboard.chooseLayout")}
            </h2>
            <p className="mb-5 text-muted">{t("planningDashboard.chooseLayoutDescription")}</p>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {PRESETS.map((preset) => (
                <Surface
                  key={preset.id}
                  variant="default"
                  padding="md"
                  className="flex flex-col gap-4"
                >
                  <PresetPreview preset={preset.id} />
                  <div>
                    <h3 className="text-title">{t(preset.titleKey)}</h3>
                    <p className="mt-1 text-sm text-m3-secondary">{t(preset.descriptionKey)}</p>
                  </div>
                  <Button className="mt-auto" onClick={() => choosePreset(preset.id)}>
                    {t("planningDashboard.useLayout")}
                  </Button>
                </Surface>
              ))}
            </div>
          </section>
        ) : renderLayout ? (
          <DashboardDataContent
            layout={renderLayout}
            registry={planningDashboardRegistry}
            renderers={planningRenderers}
            editing={editing}
            mobile={mobile}
            onRemove={handleRemove}
            onChange={handleLayoutChange}
            onUpdate={handleWidgetUpdate}
          />
        ) : null}

        <Modal
          isOpen={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          title={t("planningDashboard.addWidget")}
          maxWidth="lg"
        >
          <div className="space-y-2">
            {gallery.map((definition) => {
              const exists = draft?.items.some((item) => item.widget === definition.id);
              const blockedBySingleton = Boolean(definition.singleton && exists);
              return (
                <div
                  key={definition.id}
                  className="flex items-center justify-between gap-3 border-b border-m3-border/60 py-3 last:border-0"
                >
                  <div className="min-w-0">
                    <h3 className="font-medium">
                      {t(definition.title as Parameters<typeof t>[0])}
                    </h3>
                    <p className="text-sm text-m3-secondary">
                      {t(definition.description as Parameters<typeof t>[0])}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={blockedBySingleton}
                    onClick={() => handleAddWidget(definition.id)}
                  >
                    {blockedBySingleton ? t("planningDashboard.done") : t("planningDashboard.add")}
                  </Button>
                </div>
              );
            })}
          </div>
        </Modal>
      </main>
    </DashboardDataGate>
  );
}

function DashboardDataContent({
  layout,
  registry,
  renderers,
  editing,
  mobile,
  onRemove,
  onChange,
  onUpdate,
}: {
  layout: DashboardLayout;
  registry: typeof planningDashboardRegistry;
  renderers: WidgetRenderers;
  editing: boolean;
  mobile: boolean;
  onRemove: (instanceId: string) => void;
  onChange: (layout: DashboardLayout) => void;
  onUpdate: (instanceId: string, update: Partial<Pick<WidgetInstance, "config" | "data">>) => void;
}) {
  const { t } = useI18n();
  if (editing && !mobile) {
    return (
      <GridstackAdapter
        layout={layout}
        registry={registry}
        renderers={renderers}
        onChange={onChange}
        onRemove={onRemove}
        removeLabel={t("planningDashboard.removeWidget")}
        getTitle={(definition) => t(definition.title as Parameters<typeof t>[0])}
      />
    );
  }
  return (
    <Dashboard
      layout={layout}
      registry={registry}
      renderers={renderers}
      editable={editing}
      removeLabel={t("planningDashboard.removeWidget")}
      errorLabel={t("planningDashboard.loadError")}
      onRemove={onRemove}
      onUpdate={onUpdate}
      getTitle={(definition) => t(definition.title as Parameters<typeof t>[0])}
    />
  );
}
