export type PlanningServiceElementInput = {
  id?: string;
  type?: string | null;
  title?: string | null;
  songId?: string | null;
  song?: { id?: string; title?: string | null } | null;
  duration?: number | null;
};

export type PlanningServiceInput = {
  id: string;
  name: string;
  date: string;
  archived?: boolean | null;
  draft?: boolean | null;
  deleted?: boolean | null;
  isDeleted?: boolean | null;
  _deleted?: boolean | null;
  notes?: string | null;
  elements?: readonly PlanningServiceElementInput[] | null;
  elementCount?: number | null;
  hasSongs?: boolean | null;
};

export type PlanningResponsibilityAssigneeInput =
  | { type?: "member"; memberId?: string; id?: string; name?: string | null }
  | { type: "external"; name?: string | null };

export type PlanningResponsibilityAssignmentInput = {
  id?: string;
  definitionId?: string | null;
  assignees?: readonly PlanningResponsibilityAssigneeInput[] | null;
};

export type PlanningEventInput = {
  id: string;
  title: string;
  date: string;
  time?: string | null;
  type?: string | null;
  location?: string | null;
  notes?: string | null;
  durationMinutes?: number | null;
  linkedServiceId?: string | null;
  responsibilities?: readonly PlanningResponsibilityAssignmentInput[] | null;
  deleted?: boolean | null;
  isDeleted?: boolean | null;
  _deleted?: boolean | null;
};

export type PlanningResponsibilityDefinitionInput = {
  id: string;
  label: string;
  teamIds?: readonly string[] | null;
};

export type PlanningMemberInput = {
  id: string;
  name?: string | null;
};

export type PlanningTeamInput = {
  id: string;
  name: string;
};

export type SetlistSongPreview = {
  id: string;
  title: string;
};

export type NextServiceWidgetData = {
  id: string;
  name: string;
  dateKey: string;
  daysFromToday: number;
  startTime: string | null;
  status: "draft" | "published" | null;
  location: string | null;
  notes: string | null;
  elementCount: number | null;
  songCount: number | null;
  totalDurationSeconds: number | null;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
  setlistSongs: readonly SetlistSongPreview[];
  upcomingCount: number;
  following: {
    id: string;
    name: string;
    dateKey: string;
    startTime: string | null;
  } | null;
};

export type NextEventWidgetData = {
  id: string;
  title: string;
  dateKey: string;
  daysFromToday: number;
  time: string | null;
  location: string | null;
  notes: string | null;
  responsibilityCount: number;
  openResponsibilityCount: number;
  linkedServiceId: string | null;
};

export type EventDetailsResponsibilityRow = {
  id: string;
  label: string | null;
  assignees: readonly string[];
};

export type EventDetailsWidgetData = {
  id: string;
  title: string;
  dateKey: string;
  daysFromToday: number;
  time: string | null;
  location: string | null;
  notes: string | null;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
  responsibilities: readonly EventDetailsResponsibilityRow[];
};

export type UpcomingActivityItem = {
  id: string;
  targetId: string;
  kind: "event" | "service";
  title: string;
  dateKey: string;
  startTime: string | null;
  daysFromToday: number;
  location: string | null;
  status: "draft" | "published" | null;
  itemCount: number;
  openRoles: number;
};

export type ScheduleChartWeek = {
  start: string;
  end: string;
  events: number;
  services: number;
};

export type ScheduleChartWidgetData = {
  weeks: readonly ScheduleChartWeek[];
  hasActivity: boolean;
};

export type ServiceQueueItem = {
  id: string;
  name: string;
  dateKey: string;
  daysFromToday: number;
  startTime: string | null;
  status: "draft" | "published" | null;
};

export type OpenRoleItem = {
  key: string;
  eventId: string;
  eventTitle: string;
  dateKey: string;
  daysFromToday: number;
  roleLabel: string | null;
};

export type MonthOverviewWidgetData = {
  eventsCount: number;
  servicesCount: number;
  openRolesCount: number;
  totalCount: number;
};

export type PreparationWidgetData = {
  id: string;
  name: string;
  dateKey: string;
  daysFromToday: number;
  startTime: string | null;
  status: "draft" | "published" | null;
  songCount: number | null;
  elementCount: number | null;
  totalDurationSeconds: number | null;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
};

const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function toPlanningDateKey(value: string | Date): string {
  if (typeof value === "string") {
    const key = value.slice(0, 10);
    if (PLAIN_DATE.test(key)) return key;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value.slice(0, 10) : "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

export function daysUntilDateKey(key: string, now: Date = new Date()): number {
  const today = toPlanningDateKey(now);
  const start = new Date(`${today}T00:00:00`);
  const target = new Date(`${key}T00:00:00`);
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

function isRecordDeleted(record: {
  deleted?: boolean | null;
  isDeleted?: boolean | null;
  _deleted?: boolean | null;
}): boolean {
  return Boolean(record.deleted || record.isDeleted || record._deleted);
}

function isUpcomingServiceDate(dateKey: string, startTime: string | null, now: Date): boolean {
  const today = toPlanningDateKey(now);
  if (dateKey > today) return true;
  if (dateKey < today) return false;
  if (!startTime) return true;
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return startTime >= currentTime;
}

function eventStartTimestamp(dateKey: string, time: string | null | undefined): number {
  const cleanTime = time?.trim() || "00:00";
  const parsed = new Date(`${dateKey}T${cleanTime}`).getTime();
  if (!Number.isNaN(parsed)) return parsed;
  const fallback = new Date(`${dateKey}T00:00`).getTime();
  return Number.isNaN(fallback) ? 0 : fallback;
}

type ResolvedServiceEntry = {
  service: PlanningServiceInput;
  event: PlanningEventInput | null;
  dateKey: string;
  startTime: string | null;
  status: "draft" | "published" | null;
  location: string | null;
  elementCount: number | null;
  songCount: number | null;
  totalDurationSeconds: number | null;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
  setlistSongs: SetlistSongPreview[];
};

function resolveUpcomingServices(
  services: readonly PlanningServiceInput[],
  events: readonly PlanningEventInput[],
  now: Date,
): ResolvedServiceEntry[] {
  const eventsByService = new Map<string, PlanningEventInput[]>();
  for (const event of events) {
    if (isRecordDeleted(event) || !event.linkedServiceId) continue;
    const list = eventsByService.get(event.linkedServiceId) ?? [];
    list.push(event);
    eventsByService.set(event.linkedServiceId, list);
  }

  return services
    .filter((service) => !isRecordDeleted(service) && !service.archived)
    .map((service) => {
      const dateKey = toPlanningDateKey(service.date);
      const linked = [...(eventsByService.get(service.id) ?? [])].sort((a, b) =>
        a.date === b.date
          ? (a.time ?? "").localeCompare(b.time ?? "")
          : a.date.localeCompare(b.date),
      );
      const event =
        linked.find((item) => toPlanningDateKey(item.date) === dateKey) ?? linked[0] ?? null;
      const startTime = event?.time?.trim() || null;
      const elements = Array.isArray(service.elements) ? service.elements : null;
      const elementCount = elements
        ? elements.length
        : typeof service.elementCount === "number"
          ? service.elementCount
          : null;
      const songElements = elements ? elements.filter((el) => el.type === "song") : null;
      const songCount = songElements ? songElements.length : null;
      const totalDurationSeconds = elements
        ? elements.reduce((sum, el) => sum + Math.max(0, Number(el.duration || 0)), 0)
        : null;
      const setlistSongs: SetlistSongPreview[] = (songElements ?? [])
        .slice(0, 5)
        .map((el, index) => ({
          id: el.id ?? el.songId ?? `song-${index}`,
          title: el.song?.title?.trim() || el.title?.trim() || "",
        }))
        .filter((song) => Boolean(song.title));
      const responsibilities = event?.responsibilities ?? [];
      const responsibilityCount = responsibilities.length;
      const assignedResponsibilityCount = responsibilities.filter(
        (item) => (item.assignees ?? []).length > 0,
      ).length;
      const status: "draft" | "published" | null =
        typeof service.draft === "boolean" ? (service.draft ? "draft" : "published") : null;

      return {
        service,
        event,
        dateKey,
        startTime,
        status,
        location: event?.location?.trim() || null,
        elementCount,
        songCount,
        totalDurationSeconds,
        responsibilityCount,
        assignedResponsibilityCount,
        setlistSongs,
      };
    })
    .filter((entry) => isUpcomingServiceDate(entry.dateKey, entry.startTime, now))
    .sort(
      (a, b) =>
        a.dateKey.localeCompare(b.dateKey) ||
        (a.startTime ?? "").localeCompare(b.startTime ?? "") ||
        a.service.name.localeCompare(b.service.name),
    );
}

type ResolvedEventEntry = {
  event: PlanningEventInput;
  dateKey: string;
  startsAt: number;
  time: string | null;
  location: string | null;
  notes: string | null;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
  openResponsibilityCount: number;
};

function resolveUpcomingEvents(
  events: readonly PlanningEventInput[],
  now: Date,
): ResolvedEventEntry[] {
  const nowMs = now.getTime();
  return events
    .filter((event) => !isRecordDeleted(event))
    .map((event) => {
      const dateKey = toPlanningDateKey(event.date);
      const startsAt = eventStartTimestamp(dateKey, event.time);
      const responsibilities = event.responsibilities ?? [];
      const responsibilityCount = responsibilities.length;
      const assignedResponsibilityCount = responsibilities.filter(
        (item) => (item.assignees ?? []).length > 0,
      ).length;
      return {
        event,
        dateKey,
        startsAt,
        time: event.time?.trim() || null,
        location: event.location?.trim() || null,
        notes: event.notes?.trim() || null,
        responsibilityCount,
        assignedResponsibilityCount,
        openResponsibilityCount: responsibilityCount - assignedResponsibilityCount,
      };
    })
    .filter((entry) => entry.startsAt >= nowMs)
    .sort((a, b) => a.startsAt - b.startsAt || a.event.title.localeCompare(b.event.title));
}

export function buildNextServiceWidgetData(
  services: readonly PlanningServiceInput[],
  events: readonly PlanningEventInput[],
  options?: { setlistSongs?: readonly SetlistSongPreview[]; now?: Date },
): NextServiceWidgetData | null {
  const now = options?.now ?? new Date();
  const upcoming = resolveUpcomingServices(services, events, now);
  const next = upcoming[0];
  if (!next) return null;
  const following = upcoming[1] ?? null;
  const setlistSongs =
    options?.setlistSongs && options.setlistSongs.length > 0
      ? options.setlistSongs.slice(0, 5)
      : next.setlistSongs;

  return {
    id: next.service.id,
    name: next.service.name,
    dateKey: next.dateKey,
    daysFromToday: daysUntilDateKey(next.dateKey, now),
    startTime: next.startTime,
    status: next.status,
    location: next.location,
    notes: next.service.notes?.trim() || null,
    elementCount: next.elementCount,
    songCount: next.songCount,
    totalDurationSeconds: next.totalDurationSeconds,
    responsibilityCount: next.responsibilityCount,
    assignedResponsibilityCount: next.assignedResponsibilityCount,
    setlistSongs,
    upcomingCount: upcoming.length,
    following: following
      ? {
          id: following.service.id,
          name: following.service.name,
          dateKey: following.dateKey,
          startTime: following.startTime,
        }
      : null,
  };
}

export function buildNextEventWidgetData(
  events: readonly PlanningEventInput[],
  now: Date = new Date(),
): NextEventWidgetData | null {
  const next = resolveUpcomingEvents(events, now)[0];
  if (!next) return null;
  return {
    id: next.event.id,
    title: next.event.title,
    dateKey: next.dateKey,
    daysFromToday: daysUntilDateKey(next.dateKey, now),
    time: next.time,
    location: next.location,
    notes: next.notes,
    responsibilityCount: next.responsibilityCount,
    openResponsibilityCount: next.openResponsibilityCount,
    linkedServiceId: next.event.linkedServiceId ?? null,
  };
}

export function buildEventDetailsWidgetData(
  events: readonly PlanningEventInput[],
  definitions: readonly PlanningResponsibilityDefinitionInput[],
  members: readonly PlanningMemberInput[],
  teams: readonly PlanningTeamInput[],
  now: Date = new Date(),
): EventDetailsWidgetData | null {
  const next = resolveUpcomingEvents(events, now)[0];
  if (!next) return null;
  const definitionsById = new Map(definitions.map((item) => [item.id, item]));
  const membersById = new Map(members.map((item) => [item.id, item]));
  const teamsById = new Map(teams.map((item) => [item.id, item]));

  const responsibilities: EventDetailsResponsibilityRow[] = (next.event.responsibilities ?? []).map(
    (assignment, index) => {
      const definition = assignment.definitionId
        ? definitionsById.get(assignment.definitionId)
        : undefined;
      const assigned = (assignment.assignees ?? [])
        .map((assignee) => {
          if (assignee.type === "external") return assignee.name?.trim() || null;
          const memberId = assignee.memberId ?? assignee.id;
          return (
            (memberId ? membersById.get(memberId)?.name?.trim() : null) ||
            assignee.name?.trim() ||
            null
          );
        })
        .filter((name): name is string => Boolean(name));
      const assignedTeams = (definition?.teamIds ?? [])
        .map((teamId) => teamsById.get(teamId)?.name?.trim())
        .filter((name): name is string => Boolean(name));

      return {
        id: assignment.id ?? `${next.event.id}:resp:${index}`,
        label: definition?.label ?? null,
        assignees: [...assignedTeams, ...assigned],
      };
    },
  );

  return {
    id: next.event.id,
    title: next.event.title,
    dateKey: next.dateKey,
    daysFromToday: daysUntilDateKey(next.dateKey, now),
    time: next.time,
    location: next.location,
    notes: next.notes,
    responsibilityCount: next.responsibilityCount,
    assignedResponsibilityCount: next.assignedResponsibilityCount,
    responsibilities,
  };
}

export function buildUpcomingActivityWidgetData(
  events: readonly PlanningEventInput[],
  services: readonly PlanningServiceInput[],
  now: Date = new Date(),
): UpcomingActivityItem[] {
  const eventEntries = resolveUpcomingEvents(events, now);
  const linkedServiceIds = new Set(
    eventEntries
      .map((entry) => entry.event.linkedServiceId)
      .filter((id): id is string => Boolean(id)),
  );
  const serviceEntries = resolveUpcomingServices(services, events, now).filter(
    (entry) => !linkedServiceIds.has(entry.service.id),
  );

  return [
    ...eventEntries.map<UpcomingActivityItem>((entry) => ({
      id: `event:${entry.event.id}`,
      targetId: entry.event.id,
      kind: "event",
      title: entry.event.title,
      dateKey: entry.dateKey,
      startTime: entry.time,
      daysFromToday: daysUntilDateKey(entry.dateKey, now),
      location: entry.location,
      status: null,
      itemCount: 0,
      openRoles: entry.openResponsibilityCount,
    })),
    ...serviceEntries.map<UpcomingActivityItem>((entry) => ({
      id: `service:${entry.service.id}`,
      targetId: entry.service.id,
      kind: "service",
      title: entry.service.name,
      dateKey: entry.dateKey,
      startTime: entry.startTime,
      daysFromToday: daysUntilDateKey(entry.dateKey, now),
      location: entry.location,
      status: entry.status,
      itemCount: entry.elementCount ?? 0,
      openRoles: entry.responsibilityCount - entry.assignedResponsibilityCount,
    })),
  ].sort(
    (a, b) =>
      `${a.dateKey}T${a.startTime ?? "00:00"}`.localeCompare(
        `${b.dateKey}T${b.startTime ?? "00:00"}`,
      ) || a.title.localeCompare(b.title),
  );
}

export function buildScheduleChartWidgetData(
  events: readonly PlanningEventInput[],
  services: readonly PlanningServiceInput[],
  weeksCount = 6,
  now: Date = new Date(),
): ScheduleChartWidgetData {
  const today = toPlanningDateKey(now);
  const eventEntries = events
    .filter((event) => !isRecordDeleted(event))
    .map((event) => ({ event, dateKey: toPlanningDateKey(event.date) }))
    .filter((entry) => entry.dateKey >= today);
  const linkedServiceIds = new Set(
    eventEntries
      .map((entry) => entry.event.linkedServiceId)
      .filter((id): id is string => Boolean(id)),
  );
  const serviceEntries = services
    .filter(
      (service) =>
        !isRecordDeleted(service) && !service.archived && !linkedServiceIds.has(service.id),
    )
    .map((service) => ({ service, dateKey: toPlanningDateKey(service.date) }))
    .filter((entry) => entry.dateKey >= today);

  const weeks = Array.from({ length: weeksCount }, (_, index) => {
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index * 7);
    const endDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + 6,
    );
    const start = toPlanningDateKey(startDate);
    const end = toPlanningDateKey(endDate);
    return {
      start,
      end,
      events: eventEntries.filter((entry) => entry.dateKey >= start && entry.dateKey <= end).length,
      services: serviceEntries.filter((entry) => entry.dateKey >= start && entry.dateKey <= end)
        .length,
    };
  });

  return {
    weeks,
    hasActivity: eventEntries.length > 0 || serviceEntries.length > 0,
  };
}

export function buildServiceQueueWidgetData(
  services: readonly PlanningServiceInput[],
  events: readonly PlanningEventInput[],
  now: Date = new Date(),
): ServiceQueueItem[] {
  return resolveUpcomingServices(services, events, now).map((entry) => ({
    id: entry.service.id,
    name: entry.service.name,
    dateKey: entry.dateKey,
    daysFromToday: daysUntilDateKey(entry.dateKey, now),
    startTime: entry.startTime,
    status: entry.status,
  }));
}

export function buildOpenRolesWidgetData(
  events: readonly PlanningEventInput[],
  definitions: readonly PlanningResponsibilityDefinitionInput[],
  now: Date = new Date(),
): OpenRoleItem[] {
  const definitionsById = new Map(definitions.map((item) => [item.id, item]));
  return resolveUpcomingEvents(events, now).flatMap((entry) =>
    (entry.event.responsibilities ?? [])
      .filter((responsibility) => (responsibility.assignees ?? []).length === 0)
      .map((responsibility, index) => ({
        key: `${entry.event.id}:${responsibility.id ?? index}`,
        eventId: entry.event.id,
        eventTitle: entry.event.title,
        dateKey: entry.dateKey,
        daysFromToday: daysUntilDateKey(entry.dateKey, now),
        roleLabel: responsibility.definitionId
          ? (definitionsById.get(responsibility.definitionId)?.label ?? null)
          : null,
      })),
  );
}

export function buildMonthOverviewWidgetData(
  events: readonly PlanningEventInput[],
  services: readonly PlanningServiceInput[],
  now: Date = new Date(),
): MonthOverviewWidgetData {
  const endDate = new Date(now);
  endDate.setDate(now.getDate() + 29);
  const today = toPlanningDateKey(now);
  const end = toPlanningDateKey(endDate);

  const rangeEvents = events.filter((event) => {
    const dateKey = toPlanningDateKey(event.date);
    return !isRecordDeleted(event) && dateKey >= today && dateKey <= end;
  });
  const linkedServiceIds = new Set(
    rangeEvents.map((event) => event.linkedServiceId).filter((id): id is string => Boolean(id)),
  );
  const rangeServices = services.filter((service) => {
    const dateKey = toPlanningDateKey(service.date);
    return !isRecordDeleted(service) && !service.archived && dateKey >= today && dateKey <= end;
  });
  const unlinkedServices = rangeServices.filter((service) => !linkedServiceIds.has(service.id));
  const openRolesCount = rangeEvents.reduce(
    (count, event) =>
      count +
      (event.responsibilities ?? []).filter((item) => (item.assignees ?? []).length === 0).length,
    0,
  );

  return {
    eventsCount: rangeEvents.length,
    servicesCount: rangeServices.length,
    openRolesCount,
    totalCount: rangeEvents.length + unlinkedServices.length,
  };
}

export function buildPreparationWidgetData(
  services: readonly PlanningServiceInput[],
  events: readonly PlanningEventInput[],
  now: Date = new Date(),
): PreparationWidgetData | null {
  const next = resolveUpcomingServices(services, events, now)[0];
  if (!next) return null;
  return {
    id: next.service.id,
    name: next.service.name,
    dateKey: next.dateKey,
    daysFromToday: daysUntilDateKey(next.dateKey, now),
    startTime: next.startTime,
    status: next.status,
    songCount: next.songCount,
    elementCount: next.elementCount,
    totalDurationSeconds: next.totalDurationSeconds,
    responsibilityCount: next.responsibilityCount,
    assignedResponsibilityCount: next.assignedResponsibilityCount,
  };
}
