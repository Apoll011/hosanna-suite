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
  WidgetGallery,
  WidgetEmptyState,
  WidgetErrorBox,
  WidgetHeader,
  TodoWidget,
  type WidgetRendererProps,
  type WidgetRenderers,
} from "@hosanna/dashboard/react";
import { GridstackAdapter } from "@hosanna/dashboard/gridstack";
import { Badge, Button, Spinner, Surface, useCan } from "@hosanna/ui";
import { useAgenda, useServices } from "@hosanna/workspace-data/react";
import type { AgendaEvent, ResponsibilityDefinition, Service } from "@hosanna/workspace-data/types";
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  ChartColumnIncreasing,
  ChevronRight,
  ClipboardCheck,
  Church,
  CircleAlert,
  CircleCheck,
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
import { buildServiceListEntries, daysUntil, toDateKey } from "../utils/serviceListModel";
import { buildUpcomingActivities, type UpcomingActivity } from "../utils/upcomingActivityModel";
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

function WidgetDateTile({
  dateKey,
  daysFromToday,
  size = "md",
}: {
  dateKey: string;
  daysFromToday: number;
  size?: "sm" | "md";
}) {
  const { t, locale } = useI18n();
  const date = new Date(`${dateKey}T00:00:00`);
  const weekday = date
    .toLocaleDateString(locale, { weekday: "short" })
    .replace(/\.$/, "")
    .slice(0, 3);
  const label =
    daysFromToday === 0
      ? t("planningDashboard.today")
      : daysFromToday === 1
        ? t("planningDashboard.tomorrow")
        : weekday;
  const compact = size === "sm";
  return (
    <span
      className={`flex shrink-0 flex-col items-center rounded-lg border border-m3-border bg-m3-card text-center shadow-sm ${
        compact ? "w-11 px-0.5 py-1" : "w-14 px-1 py-2"
      }`}
      aria-hidden="true"
    >
      <span
        className={`font-semibold uppercase text-m3-primary ${
          compact ? "text-[0.5rem] tracking-[0.06em]" : "text-[0.625rem] tracking-[0.12em]"
        }`}
      >
        {label}
      </span>
      <span
        className={`font-semibold leading-tight tabular-nums text-m3-text ${
          compact ? "text-sm" : "text-2xl leading-none"
        }`}
      >
        {date.getDate()}
      </span>
      <span
        className={`font-semibold uppercase tracking-[0.1em] text-m3-secondary ${
          compact ? "text-[0.5625rem]" : "text-[0.625rem] tracking-[0.12em]"
        } ${compact ? "" : "mt-1"}`}
      >
        {date.toLocaleDateString(locale, { month: "short" })}
      </span>
    </span>
  );
}

function ServiceStatusBadge({ status }: { status: "draft" | "published" }) {
  const { t } = useI18n();
  return (
    <Badge variant={status === "draft" ? "warning" : "success"}>
      {status === "draft" ? t("planningDashboard.draft") : t("planningDashboard.published")}
    </Badge>
  );
}

function WidgetStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex min-w-0 flex-col justify-center rounded-lg border border-m3-border/60 bg-m3-sidebar/40 px-2.5 py-2">
      <p className="truncate text-base font-semibold leading-tight tabular-nums text-m3-text">
        {value}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-tight text-m3-secondary">
        {label}
      </p>
    </div>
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
            run: () => navigate(`${prefix}/services?create=1`),
          }
        : null,
    createEvent:
      prefix && canCreateEvent
        ? {
            label: t("planningDashboard.emptyCreateEvent"),
            run: () => navigate(`${prefix}/events?create=1`),
          }
        : null,
    openCalendar: prefix
      ? {
          label: t("planningDashboard.openCalendar"),
          run: () => navigate(`${prefix}/calendar`),
        }
      : null,
    openServices: prefix
      ? {
          label: t("planningDashboard.openServices"),
          run: () => navigate(`${prefix}/services`),
        }
      : null,
  };
}

function NextServiceWidget({ instance }: WidgetRendererProps) {
  const { t, tc, locale } = useI18n();
  const { services, servicesLoading, servicesError, reloadServices, events, eventsLoading } =
    useDashboardData();
  const { navigate } = useAppNavigate();
  const { organization } = useAuth();
  const actions = useWidgetActions();
  const now = new Date();
  const next = buildServiceListEntries(services, events)
    .filter(
      (entry) =>
        entry.status !== "archived" && isUpcomingService(entry.dateKey, entry.startTime, now),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("planningDashboard.nextService")}
        action={<Church className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {servicesLoading || eventsLoading ? (
        <LoadingRows />
      ) : servicesError ? (
        <DataError onRetry={reloadServices} />
      ) : next ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile dateKey={next.dateKey} daysFromToday={daysUntil(next.dateKey, now)} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-xl font-semibold leading-snug text-m3-text">
                {next.service.name}
              </p>
              <p className="mt-1 text-caption">
                {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                {next.startTime ? ` · ${next.startTime}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <ServiceStatusBadge status={next.status === "draft" ? "draft" : "published"} />
                {next.responsibilityCount > 0 ? (
                  <Badge variant="neutral">
                    {t("planningDashboard.assignmentCount", {
                      assigned: next.assignedResponsibilityCount,
                      total: next.responsibilityCount,
                    })}
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>
          {instance.h >= 3 &&
          (next.elementCount > 0 || next.location || next.totalDurationSeconds > 0) ? (
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3 border-t border-m3-border/60 pt-3 text-sm">
              {next.elementCount > 0 ? (
                <div>
                  <dt className="text-caption">{t("planningDashboard.serviceItems")}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-m3-text">
                    {next.elementCount}
                  </dd>
                </div>
              ) : null}
              {instance.h >= 4 && next.songCount > 0 ? (
                <div>
                  <dt className="text-caption">{t("planningDashboard.songs")}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-m3-text">{next.songCount}</dd>
                </div>
              ) : null}
              {instance.h >= 4 && next.totalDurationSeconds > 0 ? (
                <div>
                  <dt className="text-caption">{t("planningDashboard.duration")}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-m3-text">
                    {t("planningDashboard.serviceDuration", {
                      minutes: Math.round(next.totalDurationSeconds / 60),
                    })}
                  </dd>
                </div>
              ) : null}
              {next.location ? (
                <div className="min-w-0">
                  <dt className="text-caption">{t("planningDashboard.location")}</dt>
                  <dd className="mt-0.5 inline-flex max-w-full items-center gap-1 font-medium text-m3-text">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{next.location}</span>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : instance.h < 3 && (next.location || next.elementCount > 0) ? (
            <p className="mt-2 flex min-w-0 items-center gap-1.5 text-caption">
              {next.location ? (
                <>
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{next.location}</span>
                </>
              ) : null}
              {next.location && next.elementCount > 0 ? <span aria-hidden>·</span> : null}
              {next.elementCount > 0 ? (
                <span className="shrink-0 tabular-nums">
                  {tc("planningDashboard.activityItemCount", next.elementCount)}
                </span>
              ) : null}
            </p>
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
        <WidgetEmptyState
          icon={<Church className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingService")}
          description={t("planningDashboard.emptyNextServiceDescription")}
          action={
            actions.createService ? (
              <Button size="sm" onClick={actions.createService.run}>
                {actions.createService.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

function NextEventWidget({ instance }: WidgetRendererProps) {
  const { t, tc, locale } = useI18n();
  const { events, services, eventsLoading, eventsError, reloadEvents } = useDashboardData();
  const { navigate } = useAppNavigate();
  const { organization } = useAuth();
  const actions = useWidgetActions();
  const now = new Date();
  const next = nextEventEntry(events, services, now);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("planningDashboard.nextEvent")}
        action={<CalendarRange className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading ? (
        <LoadingRows />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : next ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile dateKey={next.dateKey} daysFromToday={daysUntil(next.dateKey, now)} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-xl font-semibold leading-snug text-m3-text">
                {next.event.title}
              </p>
              <p className="mt-1 text-caption">
                {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                {" · "}
                {next.event.time}
              </p>
              {next.event.location ? (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-caption">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{next.event.location}</span>
                </p>
              ) : null}
            </div>
          </div>
          {instance.h >= 4 && next.event.notes?.trim() ? (
            <p className="mt-3 line-clamp-3 max-w-prose whitespace-pre-wrap text-caption leading-relaxed">
              {next.event.notes.trim()}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {next.event.responsibilities.length > 0 ? (
              <Badge variant="neutral">
                {t("planningDashboard.responsibilityCount", {
                  count: next.event.responsibilities.length,
                })}
              </Badge>
            ) : null}
            {next.openResponsibilityCount > 0 ? (
              <Badge variant="warning">
                {tc("planningDashboard.openRoleChip", next.openResponsibilityCount)}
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
        <WidgetEmptyState
          icon={<CalendarRange className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingEvent")}
          description={t("planningDashboard.emptyNextEventDescription")}
          action={
            actions.createEvent ? (
              <Button size="sm" onClick={actions.createEvent.run}>
                {actions.createEvent.label}
              </Button>
            ) : undefined
          }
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
  const actions = useWidgetActions();
  const now = new Date();
  const next = nextEventEntry(events, services, now);
  const definitionsById = new Map(definitions.map((definition) => [definition.id, definition]));
  const membersById = new Map((organization?.members ?? []).map((member) => [member.id, member]));
  const teamsById = new Map((organization?.teams ?? []).map((team) => [team.id, team]));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("planningDashboard.eventDetails")}
        action={<Users className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading ? (
        <LoadingRows />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : next ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile
              dateKey={next.dateKey}
              daysFromToday={daysUntil(next.dateKey, now)}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold text-m3-text">{next.event.title}</p>
              <p className="mt-0.5 text-caption">
                {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
                {" · "}
                {next.event.time}
                {next.event.location ? ` · ${next.event.location}` : ""}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-label">{t("planningDashboard.serviceAssignments")}</p>
            {next.responsibilityCount > 0 ? (
              <span className="text-caption tabular-nums">
                {next.assignedResponsibilityCount}/{next.responsibilityCount}
              </span>
            ) : null}
          </div>
          {next.event.responsibilities.length > 0 ? (
            <ul className="mt-1 min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto">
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
                const people = [...teams, ...assigned];
                return (
                  <li
                    key={assignment.id}
                    className="flex min-h-10 items-center justify-between gap-3 py-1.5 text-sm"
                  >
                    <span className="min-w-0 truncate text-m3-secondary">
                      {definition?.label ?? t("planningDashboard.assigned")}
                    </span>
                    <span
                      className={`min-w-0 truncate text-right ${
                        people.length ? "font-medium text-m3-text" : "text-caption"
                      }`}
                    >
                      {people.join(", ") || t("planningDashboard.noAssignment")}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-caption">{t("planningDashboard.noAssignment")}</p>
          )}
          {instance.h >= 4 && next.event.notes?.trim() ? (
            <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-caption leading-relaxed">
              {next.event.notes.trim()}
            </p>
          ) : null}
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
        <WidgetEmptyState
          icon={<Users className="h-4 w-4" />}
          title={t("planningDashboard.noUpcomingEvent")}
          description={t("planningDashboard.emptyEventDetailsDescription")}
          action={
            actions.createEvent ? (
              <Button size="sm" onClick={actions.createEvent.run}>
                {actions.createEvent.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

function formatClock(time: string, locale: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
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
  const activities = buildUpcomingActivities(events, services, new Date());
  const limit = instance.h >= 6 ? 12 : instance.h >= 4 ? 8 : 4;
  const shown = activities.slice(0, limit);
  const [next, ...later] = shown;
  const remaining = activities.length - shown.length;

  const openActivity = (activity: UpcomingActivity) => {
    if (!organization?.slug) return;
    navigate(
      `/${organization.slug}/${activity.kind === "event" ? "events" : "services"}/${activity.targetId}`,
    );
  };

  const dayLabel = (activity: UpcomingActivity) => {
    if (activity.daysFromToday === 0) return t("planningDashboard.today");
    if (activity.daysFromToday === 1) return t("planningDashboard.tomorrow");
    const date = new Date(`${activity.dateKey}T00:00:00`);
    const weekday = date
      .toLocaleDateString(locale, { weekday: "short" })
      .replace(/\.$/, "")
      .slice(0, 3);
    return `${weekday} ${date.toLocaleDateString(locale, { day: "numeric", month: "short" })}`;
  };

  const activitySummary = (activity: UpcomingActivity) => {
    const time = activity.startTime ? formatClock(activity.startTime, locale) : null;
    const type = t(
      activity.kind === "event"
        ? "planningDashboard.activityEvent"
        : "planningDashboard.activityService",
    );
    const draft = activity.status === "draft" ? t("planningDashboard.draft") : null;
    return [dayLabel(activity), time, type, draft].filter(Boolean).join(" · ");
  };

  const nextDetails = next
    ? [
        next.startTime ? formatClock(next.startTime, locale) : null,
        next.kind === "event"
          ? next.location
          : next.itemCount > 0
            ? tc("planningDashboard.activityItemCount", next.itemCount)
            : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const nextActionLabel = next
    ? next.kind === "service"
      ? next.status === "draft"
        ? t("planningDashboard.continuePreparing")
        : t("planningDashboard.openService")
      : t("planningDashboard.openEvent")
    : "";

  return (
    <div className="@container flex h-full min-h-0 flex-col">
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
      ) : next ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <button
            type="button"
            className={`group/next flex w-full flex-col rounded-lg border border-m3-border/70 bg-m3-sidebar/40 p-3 text-left transition-colors hover:border-m3-primary/40 hover:bg-m3-sidebar/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary motion-reduce:transition-none ${
              later.length > 0 && later.length <= 2 ? "min-h-0 flex-1 justify-center" : ""
            }`}
            onClick={() => openActivity(next)}
          >
            <span className="flex min-w-0 flex-col gap-2 @min-[30rem]:flex-row @min-[30rem]:items-end @min-[30rem]:justify-between @min-[30rem]:gap-4">
              <span className="flex min-w-0 items-start gap-3">
                <WidgetDateTile dateKey={next.dateKey} daysFromToday={next.daysFromToday} />
                <span className="min-w-0 flex-1">
                  <span className="text-label">{t("planningDashboard.nextUp")}</span>
                  <span className="mt-0.5 line-clamp-2 block text-base font-semibold leading-snug text-m3-text">
                    {next.title}
                  </span>
                  {nextDetails ? (
                    <span className="mt-1 block text-caption">{nextDetails}</span>
                  ) : null}
                  <span className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral">
                      {t(
                        next.kind === "event"
                          ? "planningDashboard.activityEvent"
                          : "planningDashboard.activityService",
                      )}
                    </Badge>
                    {next.status ? <ServiceStatusBadge status={next.status} /> : null}
                    {next.openRoles > 0 ? (
                      <Badge variant="warning">
                        {tc("planningDashboard.openRoleChip", next.openRoles)}
                      </Badge>
                    ) : null}
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-m3-primary">
                {nextActionLabel}
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover/next:translate-x-0.5 motion-reduce:transition-none"
                  aria-hidden
                />
              </span>
            </span>
          </button>
          <div className="mt-3 flex min-h-0 flex-1 flex-col">
            {later.length ? (
              <>
                <p className="mb-1 text-label">{t("planningDashboard.laterItems")}</p>
                <ul className="custom-scrollbar flex min-h-0 flex-1 flex-col divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
                  {later.map((activity) => (
                    <li key={activity.id}>
                      <button
                        type="button"
                        className="group/row flex min-h-11 w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary motion-reduce:transition-none"
                        onClick={() => openActivity(activity)}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-m3-text group-hover/row:text-m3-primary">
                            {activity.title}
                          </span>
                          <span className="mt-0.5 block truncate text-caption">
                            {activitySummary(activity)}
                          </span>
                        </span>
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-m3-secondary opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                          aria-hidden
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <WidgetEmptyState
                icon={<CalendarDays className="h-4 w-4" />}
                badgeIcon={<CircleCheck className="h-4 w-4" />}
                tone="success"
                title={t("planningDashboard.nothingElseScheduled")}
                description={t("planningDashboard.nothingElseScheduledDescription")}
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-m3-border/60 pt-2">
            <span className="text-caption tabular-nums">
              {remaining > 0
                ? tc("planningDashboard.upcomingMore", remaining)
                : tc("planningDashboard.upcomingCount", activities.length)}
            </span>
            {actions.openCalendar ? (
              <button
                type="button"
                className="inline-flex min-h-8 items-center gap-1 rounded-md text-xs font-medium text-m3-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                onClick={actions.openCalendar.run}
              >
                {actions.openCalendar.label}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CalendarDays className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("planningDashboard.emptyActivityTitle")}
          description={t("planningDashboard.emptyActivityDescription")}
          action={
            (actions.createService ?? actions.createEvent) ? (
              <Button size="sm" onClick={(actions.createService ?? actions.createEvent)?.run}>
                {(actions.createService ?? actions.createEvent)?.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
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
  const now = new Date();
  const endDate = new Date(now);
  endDate.setDate(now.getDate() + 29);
  const today = toDateKey(now);
  const end = toDateKey(endDate);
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
  const total = rangeEvents.length + unlinkedServices.length;

  return (
    <div className="flex h-full min-h-0 flex-col">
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
      ) : total > 0 ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="text-caption">{t("planningDashboard.next30Days")}</p>
          <div className="mt-2 grid min-h-0 flex-1 grid-cols-3 gap-2">
            {metrics.map((metric) => (
              <WidgetStat key={metric.label} label={metric.label} value={metric.value} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-m3-border/60 pt-2">
            <span className="text-caption tabular-nums">
              {t("planningDashboard.serviceAndEventTotal", { count: total })}
            </span>
            {actions.openCalendar ? (
              <button
                type="button"
                className="inline-flex min-h-8 items-center gap-1 rounded-md text-xs font-medium text-m3-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                onClick={actions.openCalendar.run}
              >
                {actions.openCalendar.label}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CalendarDays className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("planningDashboard.emptyActivityTitle")}
          description={t("planningDashboard.emptyActivityDescription")}
          action={
            (actions.createService ?? actions.createEvent) ? (
              <Button size="sm" onClick={(actions.createService ?? actions.createEvent)?.run}>
                {(actions.createService ?? actions.createEvent)?.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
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
    <div className="flex h-full min-h-0 flex-col">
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
        <WidgetEmptyState
          icon={<ChartColumnIncreasing className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("planningDashboard.noScheduleActivity")}
          description={t("planningDashboard.emptyScheduleChartDescription")}
          action={
            (actions.createEvent ?? actions.createService) ? (
              <Button size="sm" onClick={(actions.createEvent ?? actions.createService)?.run}>
                {(actions.createEvent ?? actions.createService)?.label}
              </Button>
            ) : undefined
          }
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
  const actions = useWidgetActions();
  const now = new Date();
  const entries = buildServiceListEntries(services, events)
    .filter(
      (entry) =>
        entry.status !== "archived" && isUpcomingService(entry.dateKey, entry.startTime, now),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const limit = instance.h >= 4 ? 6 : 3;

  return (
    <div className="flex h-full min-h-0 flex-col">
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
        <div className="flex min-h-0 flex-1 flex-col">
          <ul className="custom-scrollbar min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
            {entries.slice(0, limit).map((entry) => (
              <li key={entry.service.id}>
                <button
                  type="button"
                  className="group/row flex min-h-12 w-full items-center gap-2.5 rounded-md py-2 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary motion-reduce:transition-none"
                  onClick={() =>
                    organization?.slug &&
                    navigate(`/${organization.slug}/services/${entry.service.id}`)
                  }
                >
                  <WidgetDateTile
                    dateKey={entry.dateKey}
                    daysFromToday={daysUntil(entry.dateKey, now)}
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-m3-text group-hover/row:text-m3-primary">
                      {entry.service.name}
                    </span>
                    <span className="mt-0.5 block truncate text-caption">
                      {new Date(`${entry.dateKey}T00:00:00`).toLocaleDateString(locale, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                      {entry.startTime ? ` · ${formatClock(entry.startTime, locale)}` : ""}
                    </span>
                  </span>
                  <ServiceStatusBadge status={entry.status === "draft" ? "draft" : "published"} />
                </button>
              </li>
            ))}
          </ul>
          {actions.openServices ? (
            <div className="mt-2 border-t border-m3-border/60 pt-1.5">
              <button
                type="button"
                className="inline-flex min-h-8 items-center gap-1 rounded-md text-xs font-medium text-m3-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                onClick={actions.openServices.run}
              >
                {actions.openServices.label}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <WidgetEmptyState
          icon={<ListMusic className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("planningDashboard.noUpcomingService")}
          description={t("planningDashboard.emptyServiceQueueDescription")}
          action={
            actions.createService ? (
              <Button size="sm" onClick={actions.createService.run}>
                {actions.createService.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

function OpenRolesWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const { events, eventsLoading, eventsError, reloadEvents, definitions } = useDashboardData();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const actions = useWidgetActions();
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
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("planningDashboard.openRoles")}
        action={<CircleAlert className="h-4 w-4 text-m3-secondary" aria-hidden />}
      />
      {eventsLoading ? (
        <LoadingRows count={2} />
      ) : eventsError ? (
        <DataError onRetry={reloadEvents} />
      ) : open.length ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="mb-1.5 text-caption">
            {t("planningDashboard.openRoleCount", { count: open.length })}
          </p>
          <ul className="custom-scrollbar min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
            {open.slice(0, limit).map(({ entry, responsibility }) => {
              const label =
                definitions.find((definition) => definition.id === responsibility.definitionId)
                  ?.label ?? t("planningDashboard.assigned");
              return (
                <li key={`${entry.event.id}:${responsibility.id}`}>
                  <button
                    type="button"
                    className="group/row flex min-h-12 w-full items-center gap-2.5 rounded-md py-2 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary motion-reduce:transition-none"
                    onClick={() =>
                      organization?.slug &&
                      navigate(`/${organization.slug}/events/${entry.event.id}`)
                    }
                  >
                    <WidgetDateTile
                      dateKey={entry.dateKey}
                      daysFromToday={daysUntil(entry.dateKey, now)}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-m3-text group-hover/row:text-m3-primary">
                        {label}
                      </span>
                      <span className="mt-0.5 block truncate text-caption">
                        {entry.event.title}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-m3-secondary opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                      aria-hidden
                    />
                  </button>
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
          title={t("planningDashboard.noOpenRoles")}
          description={t("planningDashboard.noOpenRolesDescription")}
          action={
            actions.openCalendar ? (
              <Button size="sm" variant="outline" onClick={actions.openCalendar.run}>
                {actions.openCalendar.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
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
  const now = new Date();
  const next = buildServiceListEntries(services, events)
    .filter(
      (entry) =>
        entry.status !== "archived" && isUpcomingService(entry.dateKey, entry.startTime, now),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0];
  const minutes =
    next && next.totalDurationSeconds > 0 ? Math.round(next.totalDurationSeconds / 60) : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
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
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-w-0 items-start gap-3">
            <WidgetDateTile dateKey={next.dateKey} daysFromToday={daysUntil(next.dateKey, now)} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-base font-semibold leading-snug text-m3-text">
                {next.service.name}
              </p>
              <p className="mt-1 text-caption">
                {new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                {next.startTime ? ` · ${formatClock(next.startTime, locale)}` : ""}
              </p>
              <div className="mt-2">
                <ServiceStatusBadge status={next.status === "draft" ? "draft" : "published"} />
              </div>
            </div>
          </div>
          <div className="mt-3 grid min-h-0 flex-1 auto-rows-fr grid-cols-3 gap-2">
            <WidgetStat label={t("planningDashboard.songs")} value={next.songCount} />
            <WidgetStat label={t("planningDashboard.serviceItems")} value={next.elementCount} />
            <WidgetStat
              label={t("planningDashboard.duration")}
              value={minutes === null ? "—" : t("planningDashboard.serviceDuration", { minutes })}
            />
          </div>
          <div className="mt-3">
            {next.responsibilityCount > 0 ? (
              <>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-caption">
                  <span className="truncate">{t("planningDashboard.assignmentCoverage")}</span>
                  <span className="shrink-0 tabular-nums font-medium text-m3-text">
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
              </>
            ) : (
              <p className="text-caption">{t("planningDashboard.noServiceAssignments")}</p>
            )}
          </div>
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
        <WidgetEmptyState
          icon={<ClipboardCheck className="h-4 w-4" />}
          badgeIcon={<Plus className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("planningDashboard.noUpcomingService")}
          description={t("planningDashboard.emptyPreparationDescription")}
          action={
            actions.createService ? (
              <Button size="sm" onClick={actions.createService.run}>
                {actions.createService.label}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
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
            previewHint: t("planningDashboard.previewHint"),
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
