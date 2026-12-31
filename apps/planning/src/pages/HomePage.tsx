import { useAuth, type Organization } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { usePlanningSettings } from "@/src/hooks/usePersonalSettings";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import {
  addWidget,
  applyWidgetGeometry,
  buildEventDetailsWidgetData,
  buildMonthOverviewWidgetData,
  buildNextEventWidgetData,
  buildNextServiceWidgetData,
  buildOpenRolesWidgetData,
  buildPreparationWidgetData,
  buildScheduleChartWidgetData,
  buildServiceQueueWidgetData,
  buildUpcomingActivityWidgetData,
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
  EventDetailsWidget as SharedEventDetailsWidget,
  MonthOverviewWidget as SharedMonthOverviewWidget,
  NextEventWidget as SharedNextEventWidget,
  NextServiceWidget as SharedNextServiceWidget,
  OpenRolesWidget as SharedOpenRolesWidget,
  PreparationWidget as SharedPreparationWidget,
  ScheduleChartWidget as SharedScheduleChartWidget,
  ServiceQueueWidget as SharedServiceQueueWidget,
  TodoWidget,
  UpcomingActivityWidget as SharedUpcomingActivityWidget,
  WidgetGallery,
  type WidgetRendererProps,
  type WidgetRenderers,
} from "@hosanna/dashboard/react";
import { GridstackAdapter } from "@hosanna/dashboard/gridstack";
import { Button, Spinner, Surface, useCan } from "@hosanna/ui";
import { useAgenda, useServices } from "@hosanna/workspace-data/react";
import type { AgendaEvent, ResponsibilityDefinition, Service } from "@hosanna/workspace-data/types";
import { Plus } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  buildPlanningDashboardPreset,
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

function useWidgetActions() {
  const { t } = useI18n();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const canCreateService = useCan("service.create").granted;
  const canCreateEvent = useCan("agenda.create").granted;
  const prefix = organization?.slug ? `/${organization.slug}` : null;

  return {
    createService:
      prefix && canCreateService
        ? {
            label: t("planningDashboard.emptyCreateService"),
            onClick: () => navigate(`${prefix}/services?create=1`),
          }
        : undefined,
    createEvent:
      prefix && canCreateEvent
        ? {
            label: t("planningDashboard.emptyCreateEvent"),
            onClick: () => navigate(`${prefix}/events?create=1`),
          }
        : undefined,
    openCalendar: prefix
      ? {
          label: t("planningDashboard.openCalendar"),
          onClick: () => navigate(`${prefix}/calendar`),
        }
      : undefined,
    openServices: prefix
      ? {
          label: t("planningDashboard.openServices"),
          onClick: () => navigate(`${prefix}/services`),
        }
      : undefined,
  };
}

function NextServiceWidget({ instance }: WidgetRendererProps) {
  const { t, tc, locale } = useI18n();
  const { services, servicesLoading, servicesError, reloadServices, events, eventsLoading } =
    useDashboardData();
  const { navigate } = useAppNavigate();
  const { organization } = useAuth();
  const actions = useWidgetActions();

  const data = useMemo(() => buildNextServiceWidgetData(services, events), [services, events]);
  const slug = organization?.slug;

  return (
    <SharedNextServiceWidget
      instance={instance}
      data={data}
      loading={servicesLoading || eventsLoading}
      error={servicesError}
      onRetry={reloadServices}
      locale={locale}
      labels={{
        title: t("planningDashboard.nextService"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        draft: t("planningDashboard.draft"),
        published: t("planningDashboard.published"),
        assignmentCount: (assigned, total) =>
          t("planningDashboard.assignmentCount", { assigned, total }),
        upcomingCount: (count) => t("planningDashboard.upcomingServicesCount", { count }),
        serviceItems: t("planningDashboard.serviceItems"),
        itemCount: (count) => tc("planningDashboard.activityItemCount", count),
        songs: t("planningDashboard.songs"),
        duration: t("planningDashboard.duration"),
        durationMinutes: (minutes) => t("planningDashboard.serviceDuration", { minutes }),
        location: t("planningDashboard.location"),
        setlistPreview: t("planningDashboard.setlistPreview"),
        followingService: (name, date) => t("planningDashboard.followingService", { name, date }),
        openService: t("planningDashboard.openService"),
        continuePreparing: t("planningDashboard.continuePreparing"),
        emptyTitle: t("planningDashboard.noUpcomingService"),
        emptyDescription: t("planningDashboard.emptyNextServiceDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        openService:
          data && slug
            ? {
                label: t("planningDashboard.openService"),
                onClick: () => navigate(`/${slug}/services/${data.id}`),
              }
            : undefined,
        openFollowing:
          data?.following && slug
            ? {
                label: data.following.name,
                onClick: () => navigate(`/${slug}/services/${data.following!.id}`),
              }
            : undefined,
        openAllServices: actions.openServices,
        createService: actions.createService,
      }}
    />
  );
}

function NextEventWidget({ instance }: WidgetRendererProps) {
  const { t, tc, locale } = useI18n();
  const { events, eventsLoading, eventsError, reloadEvents } = useDashboardData();
  const { navigate } = useAppNavigate();
  const { organization } = useAuth();
  const actions = useWidgetActions();

  const data = useMemo(() => buildNextEventWidgetData(events), [events]);
  const slug = organization?.slug;

  return (
    <SharedNextEventWidget
      instance={instance}
      data={data}
      loading={eventsLoading}
      error={eventsError}
      onRetry={reloadEvents}
      locale={locale}
      labels={{
        title: t("planningDashboard.nextEvent"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        responsibilityCount: (count) => t("planningDashboard.responsibilityCount", { count }),
        openRoleChip: (count) => tc("planningDashboard.openRoleChip", count),
        linkedService: t("planningDashboard.linkedService"),
        openEvent: t("planningDashboard.openEvent"),
        emptyTitle: t("planningDashboard.noUpcomingEvent"),
        emptyDescription: t("planningDashboard.emptyNextEventDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        openEvent:
          data && slug
            ? {
                label: t("planningDashboard.openEvent"),
                onClick: () => navigate(`/${slug}/events/${data.id}`),
              }
            : undefined,
        createEvent: actions.createEvent,
      }}
    />
  );
}

function EventDetailsWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, definitions, eventsLoading, eventsError, reloadEvents, organization } =
    useDashboardData();
  const { navigate } = useAppNavigate();
  const actions = useWidgetActions();

  const members = useMemo(
    () =>
      (organization?.members ?? []).map((member) => ({
        id: member.id,
        name: member.user.name,
      })),
    [organization?.members],
  );
  const teams = useMemo(
    () =>
      (organization?.teams ?? []).map((team) => ({
        id: team.id,
        name: team.name,
      })),
    [organization?.teams],
  );
  const data = useMemo(
    () => buildEventDetailsWidgetData(events, definitions, members, teams),
    [events, definitions, members, teams],
  );
  const slug = organization?.slug;

  return (
    <SharedEventDetailsWidget
      instance={instance}
      data={data}
      loading={eventsLoading}
      error={eventsError}
      onRetry={reloadEvents}
      locale={locale}
      labels={{
        title: t("planningDashboard.eventDetails"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        serviceAssignments: t("planningDashboard.serviceAssignments"),
        fallbackRoleLabel: t("planningDashboard.assigned"),
        noAssignment: t("planningDashboard.noAssignment"),
        openEvent: t("planningDashboard.openEvent"),
        emptyTitle: t("planningDashboard.noUpcomingEvent"),
        emptyDescription: t("planningDashboard.emptyEventDetailsDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        openEvent:
          data && slug
            ? {
                label: t("planningDashboard.openEvent"),
                onClick: () => navigate(`/${slug}/events/${data.id}`),
              }
            : undefined,
        createEvent: actions.createEvent,
      }}
    />
  );
}

function UpcomingActivityWidget({ instance }: WidgetRendererProps) {
  const { t, tc, locale } = useI18n();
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
  const actions = useWidgetActions();

  const items = useMemo(
    () => buildUpcomingActivityWidgetData(events, services),
    [events, services],
  );
  const slug = organization?.slug;

  return (
    <SharedUpcomingActivityWidget
      instance={instance}
      items={items}
      loading={eventsLoading || servicesLoading}
      error={eventsError || servicesError}
      onRetry={() => {
        if (eventsError) reloadEvents();
        if (servicesError) reloadServices();
      }}
      locale={locale}
      labels={{
        title: t("planningDashboard.upcomingActivity"),
        nextUp: t("planningDashboard.nextUp"),
        laterItems: t("planningDashboard.laterItems"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        activityEvent: t("planningDashboard.activityEvent"),
        activityService: t("planningDashboard.activityService"),
        draft: t("planningDashboard.draft"),
        published: t("planningDashboard.published"),
        openRoleChip: (count) => tc("planningDashboard.openRoleChip", count),
        itemCount: (count) => tc("planningDashboard.activityItemCount", count),
        upcomingCount: (count) => tc("planningDashboard.upcomingCount", count),
        upcomingMore: (count) => tc("planningDashboard.upcomingMore", count),
        openService: t("planningDashboard.openService"),
        continuePreparing: t("planningDashboard.continuePreparing"),
        openEvent: t("planningDashboard.openEvent"),
        nothingElseScheduled: t("planningDashboard.nothingElseScheduled"),
        nothingElseScheduledDescription: t("planningDashboard.nothingElseScheduledDescription"),
        emptyTitle: t("planningDashboard.emptyActivityTitle"),
        emptyDescription: t("planningDashboard.emptyActivityDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        getActivityAction: (activity) =>
          slug
            ? {
                label: activity.title,
                onClick: () =>
                  navigate(
                    `/${slug}/${activity.kind === "event" ? "events" : "services"}/${activity.targetId}`,
                  ),
              }
            : undefined,
        openCalendar: actions.openCalendar,
        createService: actions.createService,
        createEvent: actions.createEvent,
      }}
    />
  );
}

function PlanningMetricsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const actions = useWidgetActions();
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

  const data = useMemo(() => buildMonthOverviewWidgetData(events, services), [events, services]);

  return (
    <SharedMonthOverviewWidget
      instance={instance}
      data={data}
      loading={eventsLoading || servicesLoading}
      error={eventsError || servicesError}
      onRetry={() => {
        if (eventsError) reloadEvents();
        if (servicesError) reloadServices();
      }}
      labels={{
        title: t("planningDashboard.monthOverview"),
        next30Days: t("planningDashboard.next30Days"),
        monthEvents: t("planningDashboard.monthEvents"),
        monthServices: t("planningDashboard.monthServices"),
        openRoles: t("planningDashboard.openRoles"),
        totalCount: (count) => t("planningDashboard.serviceAndEventTotal", { count }),
        emptyTitle: t("planningDashboard.emptyActivityTitle"),
        emptyDescription: t("planningDashboard.emptyActivityDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        openCalendar: actions.openCalendar,
        createService: actions.createService,
        createEvent: actions.createEvent,
      }}
    />
  );
}

function ScheduleChartWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const actions = useWidgetActions();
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

  const data = useMemo(() => buildScheduleChartWidgetData(events, services), [events, services]);

  return (
    <SharedScheduleChartWidget
      instance={instance}
      data={data}
      loading={eventsLoading || servicesLoading}
      error={eventsError || servicesError}
      onRetry={() => {
        if (eventsError) reloadEvents();
        if (servicesError) reloadServices();
      }}
      locale={locale}
      labels={{
        title: t("planningDashboard.scheduleChart"),
        eventsSeries: t("planningDashboard.nextEvent"),
        servicesSeries: t("planningDashboard.nextService"),
        range: (count) => t("planningDashboard.scheduleChartRange", { count }),
        emptyTitle: t("planningDashboard.noScheduleActivity"),
        emptyDescription: t("planningDashboard.emptyScheduleChartDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        createEvent: actions.createEvent,
        createService: actions.createService,
      }}
    />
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
  const actions = useWidgetActions();

  const items = useMemo(() => buildServiceQueueWidgetData(services, events), [services, events]);
  const slug = organization?.slug;

  return (
    <SharedServiceQueueWidget
      instance={instance}
      items={items}
      loading={servicesLoading || eventsLoading}
      error={servicesError || eventsError}
      onRetry={() => {
        if (servicesError) reloadServices();
        if (eventsError) reloadEvents();
      }}
      locale={locale}
      labels={{
        title: t("planningDashboard.serviceQueue"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        draft: t("planningDashboard.draft"),
        published: t("planningDashboard.published"),
        emptyTitle: t("planningDashboard.noUpcomingService"),
        emptyDescription: t("planningDashboard.emptyServiceQueueDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        getServiceAction: (entry) =>
          slug
            ? {
                label: entry.name,
                onClick: () => navigate(`/${slug}/services/${entry.id}`),
              }
            : undefined,
        openServices: actions.openServices,
        createService: actions.createService,
      }}
    />
  );
}

function OpenRolesWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { events, eventsLoading, eventsError, reloadEvents, definitions } = useDashboardData();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const actions = useWidgetActions();

  const items = useMemo(() => buildOpenRolesWidgetData(events, definitions), [events, definitions]);
  const slug = organization?.slug;

  return (
    <SharedOpenRolesWidget
      instance={instance}
      items={items}
      loading={eventsLoading}
      error={eventsError}
      onRetry={reloadEvents}
      locale={locale}
      labels={{
        title: t("planningDashboard.openRoles"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        openRoleCount: (count) => t("planningDashboard.openRoleCount", { count }),
        fallbackRoleLabel: t("planningDashboard.assigned"),
        emptyTitle: t("planningDashboard.noOpenRoles"),
        emptyDescription: t("planningDashboard.noOpenRolesDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        getEventAction: (item) =>
          slug
            ? {
                label: item.eventTitle,
                onClick: () => navigate(`/${slug}/events/${item.eventId}`),
              }
            : undefined,
        openCalendar: actions.openCalendar,
      }}
    />
  );
}

function PreparationWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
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
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const actions = useWidgetActions();

  const data = useMemo(() => buildPreparationWidgetData(services, events), [services, events]);
  const slug = organization?.slug;

  return (
    <SharedPreparationWidget
      instance={instance}
      data={data}
      loading={servicesLoading || eventsLoading}
      error={servicesError || eventsError}
      onRetry={() => {
        if (servicesError) reloadServices();
        if (eventsError) reloadEvents();
      }}
      locale={locale}
      labels={{
        title: t("planningDashboard.preparation"),
        today: t("planningDashboard.today"),
        tomorrow: t("planningDashboard.tomorrow"),
        draft: t("planningDashboard.draft"),
        published: t("planningDashboard.published"),
        songs: t("planningDashboard.songs"),
        serviceItems: t("planningDashboard.serviceItems"),
        duration: t("planningDashboard.duration"),
        durationMinutes: (minutes) => t("planningDashboard.serviceDuration", { minutes }),
        assignmentCoverage: t("planningDashboard.assignmentCoverage"),
        noServiceAssignments: t("planningDashboard.noServiceAssignments"),
        openService: t("planningDashboard.openService"),
        continuePreparing: t("planningDashboard.continuePreparing"),
        emptyTitle: t("planningDashboard.noUpcomingService"),
        emptyDescription: t("planningDashboard.emptyPreparationDescription"),
        loadError: t("planningDashboard.loadError"),
        retry: t("planningDashboard.retry"),
      }}
      actions={{
        openService:
          data && slug
            ? {
                label: t("planningDashboard.openService"),
                onClick: () => navigate(`/${slug}/services/${data.id}`),
              }
            : undefined,
        createService: actions.createService,
      }}
    />
  );
}

function PlanningTodoWidget(props: WidgetRendererProps) {
  const { t } = useI18n();
  return (
    <TodoWidget
      {...props}
      labels={{
        defaultTitle: t("planningDashboard.todoDefaultTitle"),
        rename: t("planningDashboard.rename"),
        taskProgress: (completed, total) =>
          t("planningDashboard.taskProgress", { completed, total }),
        titleLabel: t("planningDashboard.todoTitleLabel"),
        saveTitle: t("planningDashboard.saveTitle"),
        taskPlaceholder: t("planningDashboard.taskPlaceholder"),
        addTask: t("planningDashboard.addTask"),
        markDone: t("planningDashboard.markDone"),
        markUndone: t("planningDashboard.markUndone"),
        deleteTask: t("planningDashboard.deleteTask"),
        noTasks: t("planningDashboard.noTasks"),
        emptyHint: t("planningDashboard.todoEmptyHint"),
      }}
    />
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
  "planning.todo": PlanningTodoWidget,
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
    track("dashboard_preset_selected", { preset, is_setup: showSetup });
    updateSetting("dashboardPresets", { ...settings.dashboardPresets, [orgId]: preset });
    saveLayout(layout);
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };

  const beginEditing = () => {
    if (savedLayout) {
      track("dashboard_edit_started");
      setDraft(structuredClone(savedLayout));
      setEditing(true);
    }
  };
  const cancelEditing = () => {
    if (editing) track("dashboard_edit_cancelled");
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };
  const finishEditing = () => {
    if (draft) saveLayout(draft);
    track("dashboard_edit_finished", {
      widget_count: (draft ?? savedLayout)?.items.length ?? 0,
    });
    setDraft(null);
    setGalleryOpen(false);
    setEditing(false);
  };
  const resetEditing = () => {
    track("dashboard_layout_reset");
    setDraft(buildPlanningDashboardPreset(selectedPreset));
  };
  const handleRemove = (instanceId: string) => {
    const widgetId =
      draft?.items.find((item) => item.id === instanceId)?.widget ??
      savedLayout?.items.find((item) => item.id === instanceId)?.widget;
    if (widgetId) track("dashboard_widget_removed", { widget_id: widgetId });
    setDraft((layout) => (layout ? removeWidget(layout, instanceId) : layout));
  };
  const handleAddWidget = (widgetId: string) => {
    track("dashboard_widget_added", { widget_id: widgetId });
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
    setDraft((current) => (current ? applyWidgetGeometry(current, next.items) : current));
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

        <WidgetGallery
          isOpen={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          widgets={gallery}
          draft={draft}
          apps={[]}
          renderers={planningRenderers}
          translate={(key) => t(key as Parameters<typeof t>[0])}
          onAddWidget={handleAddWidget}
          title={t("planningDashboard.addWidget")}
          labels={{
            all: t("planningDashboard.allWidgets"),
            search: t("planningDashboard.searchWidgets"),
            noResults: t("planningDashboard.noMatchingWidgets"),
            description: t("planningDashboard.galleryDescription"),
            previewHint: t("planningDashboard.previewHint"),
            preview: t("planningDashboard.preview"),
            close: t("planningDashboard.close"),
            add: t("planningDashboard.add"),
            added: t("planningDashboard.added"),
          }}
        />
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
        onUpdate={onUpdate}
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
