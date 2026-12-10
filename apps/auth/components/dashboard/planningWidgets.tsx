"use client";

import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { ensureActiveOrganizationSession } from "@/lib/services/api";
import { availabilityAgendaApi, type AgendaEventSummary } from "@/lib/services/availability-api";
import {
  responsibilityApi,
  type ResponsibilityDefinitionSummary,
} from "@/lib/services/responsibility-api";
import { useI18n } from "@/lib/ui/i18n";
import { can } from "@hosanna/auth";
import {
  buildEventDetailsWidgetData,
  buildMonthOverviewWidgetData,
  buildNextEventWidgetData,
  buildNextServiceWidgetData,
  buildOpenRolesWidgetData,
  buildPreparationWidgetData,
  buildScheduleChartWidgetData,
  buildServiceQueueWidgetData,
  buildUpcomingActivityWidgetData,
  toPlanningDateKey,
  type PlanningEventInput,
  type PlanningMemberInput,
  type PlanningResponsibilityDefinitionInput,
  type PlanningServiceInput,
  type PlanningTeamInput,
} from "@hosanna/dashboard/core";
import {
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
  type WidgetAction,
  type WidgetRendererProps,
} from "@hosanna/dashboard/react";
import { useCallback, useMemo } from "react";
import {
  useMusicHomeUrl,
  useOrganizationData,
  useOrganizationLoader,
  usePlanningHomeUrl,
  useWidgetPreview,
} from "./shared";

type TeamSummaryRow = {
  id: string;
  name: string;
};

function usePlanningPermissions() {
  const preview = useWidgetPreview();
  const { activeRoles } = useActiveOrganization();
  return useMemo(() => {
    if (preview) {
      return {
        canAccessAgenda: true,
        canAccessServices: true,
        canCreateAgenda: true,
        canCreateServices: true,
      };
    }
    return {
      canAccessAgenda: can(activeRoles, "agenda.access"),
      canAccessServices: can(activeRoles, "service.access"),
      canCreateAgenda: can(activeRoles, "agenda.create"),
      canCreateServices: can(activeRoles, "service.create"),
    };
  }, [activeRoles, preview]);
}

function usePlanningAgendaEvents(enabled: boolean) {
  const preview = useWidgetPreview();
  const loadEvents = useCallback((orgId: string) => {
    const from = new Date();
    from.setDate(from.getDate() - 7);
    const to = new Date();
    to.setDate(to.getDate() + 120);
    return availabilityAgendaApi.listEvents(
      { from: toPlanningDateKey(from), to: toPlanningDateKey(to) },
      orgId,
    );
  }, []);
  const live = useOrganizationLoader<AgendaEventSummary[]>(
    "agenda-events",
    loadEvents,
    enabled && !preview,
  );
  if (preview) {
    return {
      events: (preview.orgData["agenda-events"] as PlanningEventInput[] | undefined) ?? [],
      loading: false,
      error: false,
      reload: () => {},
    };
  }
  return {
    events: (live.value ?? []) as PlanningEventInput[],
    loading: enabled ? live.loading : false,
    error: enabled ? live.error : false,
    reload: live.reload,
  };
}

function usePlanningServices(enabled: boolean) {
  const res = useOrganizationData<PlanningServiceInput[]>("services-full", "/services", enabled);
  return {
    services: res.value ?? [],
    loading: enabled ? res.loading : false,
    error: enabled ? res.error : false,
    reload: res.reload,
  };
}

function usePlanningResponsibilities(enabled: boolean) {
  const preview = useWidgetPreview();
  const loadDefinitions = useCallback((orgId: string) => responsibilityApi.list(orgId), []);
  const live = useOrganizationLoader<ResponsibilityDefinitionSummary[]>(
    "responsibilities",
    loadDefinitions,
    enabled && !preview,
  );
  if (preview) {
    return {
      definitions:
        (preview.orgData["responsibilities"] as
          PlanningResponsibilityDefinitionInput[] | undefined) ?? [],
      loading: false,
      error: false,
      reload: () => {},
    };
  }
  return {
    definitions: (live.value ?? []) as PlanningResponsibilityDefinitionInput[],
    loading: enabled ? live.loading : false,
    error: enabled ? live.error : false,
    reload: live.reload,
  };
}

function usePlanningMembersAndTeams(enabled: boolean) {
  const preview = useWidgetPreview();
  const { organization } = useActiveOrganization();
  const loadTeams = useCallback(async (orgId: string) => {
    await ensureActiveOrganizationSession(orgId);
    const res = await fetch("/api/organization/teams", { credentials: "include" });
    if (!res.ok) throw new Error("Request failed");
    return (await res.json()) as { teams: TeamSummaryRow[] };
  }, []);
  const teamsRes = useOrganizationLoader<{ teams: TeamSummaryRow[] }>(
    "org-teams",
    loadTeams,
    enabled && !preview,
  );

  const members = useMemo<PlanningMemberInput[]>(() => {
    const source = preview ? preview.organization.members : (organization?.members ?? []);
    return source.map((member) => ({
      id: member.id,
      name: member.user?.name ?? member.user?.email ?? null,
    }));
  }, [organization?.members, preview]);

  const teams = useMemo<PlanningTeamInput[]>(() => {
    const source = preview ? preview.teams : (teamsRes.value?.teams ?? []);
    return source.map((team) => ({ id: team.id, name: team.name }));
  }, [preview, teamsRes.value?.teams]);

  return { members, teams };
}

function usePlanningActions() {
  const { t } = useI18n();
  const planningUrl = usePlanningHomeUrl();
  const musicUrl = useMusicHomeUrl();
  const { canCreateAgenda, canCreateServices } = usePlanningPermissions();

  const serviceHref = (id: string): string | undefined =>
    planningUrl
      ? `${planningUrl}/services/${id}`
      : musicUrl
        ? `${musicUrl}/services/${id}`
        : undefined;

  const eventHref = (id: string): string | undefined =>
    planningUrl ? `${planningUrl}/events/${id}` : undefined;

  const createService: WidgetAction | undefined =
    canCreateServices && (planningUrl || musicUrl)
      ? {
          label: t("home.widgets.planningCommon.createService"),
          href: planningUrl ? `${planningUrl}/services?create=1` : `${musicUrl}/services`,
        }
      : undefined;

  const createEvent: WidgetAction | undefined =
    canCreateAgenda && planningUrl
      ? {
          label: t("home.widgets.planningCommon.createEvent"),
          href: `${planningUrl}/events?create=1`,
        }
      : undefined;

  const openCalendar: WidgetAction | undefined = planningUrl
    ? {
        label: t("home.widgets.planningCommon.openCalendar"),
        href: `${planningUrl}/calendar`,
      }
    : undefined;

  const openServices: WidgetAction | undefined =
    planningUrl || musicUrl
      ? {
          label: t("home.widgets.serviceQueue.openServices"),
          href: planningUrl ? `${planningUrl}/services` : `${musicUrl}/services`,
        }
      : undefined;

  return {
    planningUrl,
    musicUrl,
    serviceHref,
    eventHref,
    createService,
    createEvent,
    openCalendar,
    openServices,
  };
}

export function NextServiceWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessServices, canAccessAgenda } = usePlanningPermissions();
  const servicesState = usePlanningServices(canAccessServices);
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const actions = usePlanningActions();

  const data = useMemo(
    () => buildNextServiceWidgetData(servicesState.services, eventsState.events),
    [servicesState.services, eventsState.events],
  );
  const targetBase = actions.musicUrl ?? actions.planningUrl;

  return (
    <SharedNextServiceWidget
      instance={instance}
      data={data}
      loading={servicesState.loading || eventsState.loading}
      error={servicesState.error}
      onRetry={servicesState.reload}
      locale={locale}
      labels={{
        title: t("home.widgets.nextService.title"),
        today: t("home.widgets.nextService.today"),
        tomorrow: t("home.widgets.nextService.tomorrow"),
        inDays: (count) => t("home.widgets.nextService.inDays", { count }),
        draft: t("home.widgets.planningCommon.draft"),
        published: t("home.widgets.planningCommon.published"),
        assignmentCount: (assigned, total) =>
          t("home.widgets.planningCommon.assignmentCount", { assigned, total }),
        upcomingCount: (count) => t("home.widgets.nextService.upcomingCount", { count }),
        serviceItems: t("home.widgets.preparation.serviceItems"),
        itemCount: (count) => t("home.widgets.planningCommon.itemCount", { count }),
        songs: t("home.widgets.preparation.songs"),
        duration: t("home.widgets.preparation.duration"),
        durationMinutes: (minutes) => t("home.widgets.preparation.durationMinutes", { minutes }),
        location: t("home.widgets.planningCommon.location"),
        setlistPreview: t("home.widgets.nextService.setlistPreview"),
        followingService: (name, date) =>
          `${t("home.widgets.nextService.then")}: ${name} (${date})`,
        openService: t("home.widgets.nextService.open"),
        continuePreparing: t("home.widgets.planningCommon.continuePreparing"),
        emptyTitle: t("home.widgets.nextService.empty"),
        emptyDescription: t("home.widgets.nextService.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        openService:
          data && targetBase
            ? {
                label: t("home.widgets.nextService.open"),
                href: `${targetBase}/services/${data.id}`,
              }
            : undefined,
        openFollowing:
          data?.following && targetBase
            ? { label: data.following.name, href: `${targetBase}/services/${data.following.id}` }
            : undefined,
        openAllServices: targetBase
          ? { label: t("home.widgets.nextService.allServices"), href: `${targetBase}/services` }
          : undefined,
        createService: actions.createService,
      }}
    />
  );
}

export function NextEventWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessAgenda } = usePlanningPermissions();
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const actions = usePlanningActions();

  const data = useMemo(() => buildNextEventWidgetData(eventsState.events), [eventsState.events]);
  const href = data ? actions.eventHref(data.id) : undefined;

  return (
    <SharedNextEventWidget
      instance={instance}
      data={data}
      loading={eventsState.loading}
      error={eventsState.error}
      onRetry={eventsState.reload}
      locale={locale}
      labels={{
        title: t("home.widgets.nextEvent.title"),
        today: t("home.widgets.planningCommon.today"),
        tomorrow: t("home.widgets.planningCommon.tomorrow"),
        responsibilityCount: (count) =>
          t("home.widgets.planningCommon.responsibilityCount", { count }),
        openRoleChip: (count) => t("home.widgets.planningCommon.openRoleChip", { count }),
        linkedService: t("home.widgets.planningCommon.linkedService"),
        openEvent: t("home.widgets.planningCommon.openEvent"),
        emptyTitle: t("home.widgets.nextEvent.empty"),
        emptyDescription: t("home.widgets.nextEvent.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        openEvent: href ? { label: t("home.widgets.planningCommon.openEvent"), href } : undefined,
        createEvent: actions.createEvent,
      }}
    />
  );
}

export function EventDetailsWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessAgenda } = usePlanningPermissions();
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const defsState = usePlanningResponsibilities(canAccessAgenda);
  const { members, teams } = usePlanningMembersAndTeams(canAccessAgenda);
  const actions = usePlanningActions();

  const data = useMemo(
    () => buildEventDetailsWidgetData(eventsState.events, defsState.definitions, members, teams),
    [eventsState.events, defsState.definitions, members, teams],
  );
  const href = data ? actions.eventHref(data.id) : undefined;

  return (
    <SharedEventDetailsWidget
      instance={instance}
      data={data}
      loading={eventsState.loading}
      error={eventsState.error}
      onRetry={eventsState.reload}
      locale={locale}
      labels={{
        title: t("home.widgets.eventDetails.title"),
        today: t("home.widgets.planningCommon.today"),
        tomorrow: t("home.widgets.planningCommon.tomorrow"),
        serviceAssignments: t("home.widgets.eventDetails.assignments"),
        fallbackRoleLabel: t("home.widgets.eventDetails.fallbackRole"),
        noAssignment: t("home.widgets.eventDetails.noAssignment"),
        openEvent: t("home.widgets.planningCommon.openEvent"),
        emptyTitle: t("home.widgets.nextEvent.empty"),
        emptyDescription: t("home.widgets.eventDetails.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        openEvent: href ? { label: t("home.widgets.planningCommon.openEvent"), href } : undefined,
        createEvent: actions.createEvent,
      }}
    />
  );
}

export function UpcomingActivityWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessAgenda, canAccessServices } = usePlanningPermissions();
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const servicesState = usePlanningServices(canAccessServices);
  const actions = usePlanningActions();

  const items = useMemo(
    () => buildUpcomingActivityWidgetData(eventsState.events, servicesState.services),
    [eventsState.events, servicesState.services],
  );

  return (
    <SharedUpcomingActivityWidget
      instance={instance}
      items={items}
      loading={eventsState.loading || servicesState.loading}
      error={eventsState.error || servicesState.error}
      onRetry={() => {
        if (eventsState.error) eventsState.reload();
        if (servicesState.error) servicesState.reload();
      }}
      locale={locale}
      labels={{
        title: t("home.widgets.upcomingActivity.title"),
        nextUp: t("home.widgets.upcomingActivity.nextUp"),
        laterItems: t("home.widgets.upcomingActivity.later"),
        today: t("home.widgets.planningCommon.today"),
        tomorrow: t("home.widgets.planningCommon.tomorrow"),
        activityEvent: t("home.widgets.upcomingActivity.eventType"),
        activityService: t("home.widgets.upcomingActivity.serviceType"),
        draft: t("home.widgets.planningCommon.draft"),
        published: t("home.widgets.planningCommon.published"),
        openRoleChip: (count) => t("home.widgets.planningCommon.openRoleChip", { count }),
        itemCount: (count) => t("home.widgets.planningCommon.itemCount", { count }),
        upcomingCount: (count) => t("home.widgets.upcomingActivity.upcomingCount", { count }),
        upcomingMore: (count) => t("home.widgets.upcomingActivity.upcomingMore", { count }),
        openService: t("home.widgets.planningCommon.openService"),
        continuePreparing: t("home.widgets.planningCommon.continuePreparing"),
        openEvent: t("home.widgets.planningCommon.openEvent"),
        nothingElseScheduled: t("home.widgets.upcomingActivity.nothingElse"),
        nothingElseScheduledDescription: t("home.widgets.upcomingActivity.nothingElseHint"),
        emptyTitle: t("home.widgets.upcomingActivity.empty"),
        emptyDescription: t("home.widgets.upcomingActivity.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        getActivityAction: (item) => {
          const href =
            item.kind === "event"
              ? actions.eventHref(item.targetId)
              : actions.serviceHref(item.targetId);
          return href ? { label: item.title, href } : undefined;
        },
        openCalendar: actions.openCalendar,
        createService: actions.createService,
        createEvent: actions.createEvent,
      }}
    />
  );
}

export function ScheduleChartWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessAgenda, canAccessServices } = usePlanningPermissions();
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const servicesState = usePlanningServices(canAccessServices);
  const actions = usePlanningActions();

  const data = useMemo(
    () => buildScheduleChartWidgetData(eventsState.events, servicesState.services),
    [eventsState.events, servicesState.services],
  );

  return (
    <SharedScheduleChartWidget
      instance={instance}
      data={data}
      loading={eventsState.loading || servicesState.loading}
      error={eventsState.error || servicesState.error}
      onRetry={() => {
        if (eventsState.error) eventsState.reload();
        if (servicesState.error) servicesState.reload();
      }}
      locale={locale}
      labels={{
        title: t("home.widgets.scheduleChart.title"),
        eventsSeries: t("home.widgets.scheduleChart.series"),
        servicesSeries: t("home.widgets.scheduleChart.servicesSeries"),
        range: (count) => t("home.widgets.scheduleChart.range", { count }),
        emptyTitle: t("home.widgets.scheduleChart.empty"),
        emptyDescription: t("home.widgets.scheduleChart.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        createEvent: actions.createEvent,
        createService: actions.createService,
      }}
    />
  );
}

export function ServiceQueueWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessServices, canAccessAgenda } = usePlanningPermissions();
  const servicesState = usePlanningServices(canAccessServices);
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const actions = usePlanningActions();

  const items = useMemo(
    () => buildServiceQueueWidgetData(servicesState.services, eventsState.events),
    [servicesState.services, eventsState.events],
  );

  return (
    <SharedServiceQueueWidget
      instance={instance}
      items={items}
      loading={servicesState.loading || eventsState.loading}
      error={servicesState.error}
      onRetry={servicesState.reload}
      locale={locale}
      labels={{
        title: t("home.widgets.serviceQueue.title"),
        today: t("home.widgets.planningCommon.today"),
        tomorrow: t("home.widgets.planningCommon.tomorrow"),
        draft: t("home.widgets.planningCommon.draft"),
        published: t("home.widgets.planningCommon.published"),
        emptyTitle: t("home.widgets.serviceQueue.empty"),
        emptyDescription: t("home.widgets.serviceQueue.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        getServiceAction: (item) => {
          const href = actions.serviceHref(item.id);
          return href ? { label: item.name, href } : undefined;
        },
        openServices: actions.openServices,
        createService: actions.createService,
      }}
    />
  );
}

export function OpenRolesWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessAgenda } = usePlanningPermissions();
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const defsState = usePlanningResponsibilities(canAccessAgenda);
  const actions = usePlanningActions();

  const items = useMemo(
    () => buildOpenRolesWidgetData(eventsState.events, defsState.definitions),
    [eventsState.events, defsState.definitions],
  );

  return (
    <SharedOpenRolesWidget
      instance={instance}
      items={items}
      loading={eventsState.loading}
      error={eventsState.error}
      onRetry={eventsState.reload}
      locale={locale}
      labels={{
        title: t("home.widgets.openRoles.title"),
        today: t("home.widgets.planningCommon.today"),
        tomorrow: t("home.widgets.planningCommon.tomorrow"),
        openRoleCount: (count) => t("home.widgets.openRoles.count", { count }),
        fallbackRoleLabel: t("home.widgets.eventDetails.fallbackRole"),
        emptyTitle: t("home.widgets.openRoles.empty"),
        emptyDescription: t("home.widgets.openRoles.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        getEventAction: (item) => {
          const href = actions.eventHref(item.eventId);
          return href ? { label: item.eventTitle, href } : undefined;
        },
        openCalendar: actions.openCalendar,
      }}
    />
  );
}

export function MonthOverviewWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const { canAccessAgenda, canAccessServices } = usePlanningPermissions();
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const servicesState = usePlanningServices(canAccessServices);
  const actions = usePlanningActions();

  const data = useMemo(
    () => buildMonthOverviewWidgetData(eventsState.events, servicesState.services),
    [eventsState.events, servicesState.services],
  );

  return (
    <SharedMonthOverviewWidget
      instance={instance}
      data={data}
      loading={eventsState.loading || servicesState.loading}
      error={eventsState.error || servicesState.error}
      onRetry={() => {
        if (eventsState.error) eventsState.reload();
        if (servicesState.error) servicesState.reload();
      }}
      labels={{
        title: t("home.widgets.monthOverview.title"),
        next30Days: t("home.widgets.monthOverview.range"),
        monthEvents: t("home.widgets.monthOverview.events"),
        monthServices: t("home.widgets.monthOverview.services"),
        openRoles: t("home.widgets.monthOverview.openRoles"),
        totalCount: (count) => t("home.widgets.monthOverview.total", { count }),
        emptyTitle: t("home.widgets.upcomingActivity.empty"),
        emptyDescription: t("home.widgets.upcomingActivity.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        openCalendar: actions.openCalendar,
        createService: actions.createService,
        createEvent: actions.createEvent,
      }}
    />
  );
}

export function PreparationWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { canAccessServices, canAccessAgenda } = usePlanningPermissions();
  const servicesState = usePlanningServices(canAccessServices);
  const eventsState = usePlanningAgendaEvents(canAccessAgenda);
  const actions = usePlanningActions();

  const data = useMemo(
    () => buildPreparationWidgetData(servicesState.services, eventsState.events),
    [servicesState.services, eventsState.events],
  );
  const href = data ? actions.serviceHref(data.id) : undefined;

  return (
    <SharedPreparationWidget
      instance={instance}
      data={data}
      loading={servicesState.loading || eventsState.loading}
      error={servicesState.error}
      onRetry={servicesState.reload}
      locale={locale}
      labels={{
        title: t("home.widgets.preparation.title"),
        today: t("home.widgets.planningCommon.today"),
        tomorrow: t("home.widgets.planningCommon.tomorrow"),
        draft: t("home.widgets.planningCommon.draft"),
        published: t("home.widgets.planningCommon.published"),
        songs: t("home.widgets.preparation.songs"),
        serviceItems: t("home.widgets.preparation.serviceItems"),
        duration: t("home.widgets.preparation.duration"),
        durationMinutes: (minutes) => t("home.widgets.preparation.durationMinutes", { minutes }),
        assignmentCoverage: t("home.widgets.preparation.assignmentCoverage"),
        noServiceAssignments: t("home.widgets.preparation.noServiceAssignments"),
        openService: t("home.widgets.planningCommon.openService"),
        continuePreparing: t("home.widgets.planningCommon.continuePreparing"),
        emptyTitle: t("home.widgets.serviceQueue.empty"),
        emptyDescription: t("home.widgets.preparation.emptyHint"),
        loadError: t("home.widgets.error"),
        retry: t("home.dashboard.retry"),
      }}
      actions={{
        openService: href
          ? { label: t("home.widgets.planningCommon.openService"), href }
          : undefined,
        createService: actions.createService,
      }}
    />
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
