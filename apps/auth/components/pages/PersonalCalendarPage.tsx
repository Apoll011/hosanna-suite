// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { AssignmentRequestsSection } from "@/components/account/AssignmentRequestsSection";
import { AvailabilitySection } from "@/components/account/AvailabilitySection";
import { CalendarSubscriptionSection } from "@/components/account/CalendarSubscriptionSection";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import {
  readCachedPersonalCalendar,
  writeCachedPersonalCalendar,
} from "@/lib/account/calendar-cache";
import { readOrgGeneral } from "@/lib/organization/ui";
import {
  personalAgendaApi,
  toCalendarEvent,
  type PersonalAgendaEvent,
} from "@/lib/services/agenda-api";
import {
  responsibilityApi,
  type ResponsibilityDefinitionSummary,
} from "@/lib/services/responsibility-api";
import { useI18n } from "@/lib/ui/i18n";
import {
  Calendar,
  getMonthGridDateRange,
  type AgendaEvent,
  type TCalendarView,
} from "@hosanna/calendar";
import { Button, Modal, PageHeader, Spinner, Surface, Tabs } from "@hosanna/ui";
import {
  CalendarDays,
  CalendarOff,
  CalendarX2,
  ClipboardCheck,
  Clock,
  Link2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Tag,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

type CalendarTab = "schedule" | "requests" | "availability" | "subscription";

const CALENDAR_VIEWS: TCalendarView[] = ["month", "week", "agenda"];

function formatEventDate(date: string, locale: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year || 1970, (month || 1) - 1, day || 1)));
}

function formatTimeRange(time: string, durationMinutes: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const start = (hour || 0) * 60 + (minute || 0);
  const end = start + (durationMinutes || 60);
  const formatMinutes = (value: number) =>
    `${String(Math.floor(value / 60) % 24).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  return `${formatMinutes(start)} – ${formatMinutes(end)}`;
}

function EventDetail({
  event,
  locale,
  definitionsById,
}: {
  event: AgendaEvent;
  locale: string;
  definitionsById: Map<string, ResponsibilityDefinitionSummary>;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-5 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-(--radius-pill) bg-m3-sidebar px-2.5 py-1 text-xs font-semibold text-m3-text">
          <Tag className="h-3.5 w-3.5 text-m3-secondary" aria-hidden />
          {event.type}
        </span>
        <span className="text-caption">{formatEventDate(event.date, locale)}</span>
      </div>

      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div className="flex items-start gap-2.5 rounded-xl border border-m3-border/70 bg-m3-sidebar/40 px-3 py-2.5">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-m3-secondary" aria-hidden />
          <div className="min-w-0">
            <dt className="text-label">{t("account.calendar.detail.time")}</dt>
            <dd className="font-medium text-m3-text">
              {formatTimeRange(event.time, event.durationMinutes)}
            </dd>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-m3-border/70 bg-m3-sidebar/40 px-3 py-2.5">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-m3-secondary" aria-hidden />
          <div className="min-w-0">
            <dt className="text-label">{t("account.calendar.detail.location")}</dt>
            <dd className="font-medium text-m3-text">
              {event.location || t("account.calendar.detail.noLocation")}
            </dd>
          </div>
        </div>
      </dl>

      <div>
        <h3 className="text-label">{t("account.calendar.detail.description")}</h3>
        <p className="mt-1 whitespace-pre-line text-sm text-m3-text">
          {event.notes || t("account.calendar.detail.noDescription")}
        </p>
      </div>

      <div>
        <h3 className="flex items-center gap-1.5 text-label">
          <Users className="h-3.5 w-3.5 text-m3-secondary" aria-hidden />
          {t("account.calendar.detail.responsibilities")}
        </h3>
        {event.responsibilities.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {event.responsibilities.map((responsibility) => (
              <li
                key={responsibility.id}
                className="rounded-(--radius-pill) border border-m3-primary/25 bg-m3-primary/8 px-2.5 py-1 text-xs font-semibold text-m3-primary"
              >
                {definitionsById.get(responsibility.definitionId)?.label ??
                  t("account.calendar.detail.roleFallback")}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-m3-secondary">
            {t("account.calendar.detail.noResponsibilities")}
          </p>
        )}
      </div>
    </div>
  );
}

export function PersonalCalendarPage() {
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

  const [tab, setTab] = useState<CalendarTab>("schedule");
  const [view, setView] = useState<TCalendarView>("month");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [events, setEvents] = useState<PersonalAgendaEvent[]>([]);
  const [definitions, setDefinitions] = useState<ResponsibilityDefinitionSummary[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<AgendaEvent | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const hydratedScopeRef = useRef<string | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ msg: message, type });
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const range = useMemo(
    () => getMonthGridDateRange(selectedDate, weekStartsOn),
    [selectedDate, weekStartsOn],
  );

  useLayoutEffect(() => {
    if (!cacheScope || !userId || !organizationId) return;
    if (hydratedScopeRef.current === cacheScope) return;
    hydratedScopeRef.current = cacheScope;
    const cached = readCachedPersonalCalendar(userId, organizationId);
    setEvents(cached?.events ?? []);
    setDefinitions(cached?.definitions ?? []);
    setHasLoaded(Boolean(cached));
    setLoadError(false);
  }, [cacheScope, organizationId, userId]);

  useEffect(() => {
    if (!cacheScope) {
      hydratedScopeRef.current = null;
      setEvents([]);
      setDefinitions([]);
      setHasLoaded(false);
    }
  }, [cacheScope]);

  useEffect(() => {
    if (!organizationId) {
      setEvents([]);
      setHasLoaded(false);
      setIsFetching(false);
      setLoadError(false);
      return;
    }

    let cancelled = false;
    setIsFetching(true);
    setLoadError(false);

    personalAgendaApi
      .listMine({ from: range.from, to: range.to }, organizationId)
      .then((rows) => {
        if (cancelled) return;
        setEvents(rows);
        setHasLoaded(true);
        if (userId && organizationId) {
          const cached = readCachedPersonalCalendar(userId, organizationId);
          writeCachedPersonalCalendar(userId, organizationId, {
            events: rows,
            definitions: cached?.definitions ?? [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [organizationId, range.from, range.to, reloadToken, userId]);

  useEffect(() => {
    if (!organizationId) {
      setDefinitions([]);
      return;
    }
    let cancelled = false;
    responsibilityApi
      .list(organizationId)
      .then((rows) => {
        if (cancelled) return;
        setDefinitions(rows);
        if (userId) {
          const cached = readCachedPersonalCalendar(userId, organizationId);
          if (cached) {
            writeCachedPersonalCalendar(userId, organizationId, {
              events: cached.events,
              definitions: rows,
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) setDefinitions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId, userId]);

  const calendarEvents = useMemo(() => events.map(toCalendarEvent), [events]);
  const definitionsById = useMemo(
    () => new Map(definitions.map((definition) => [definition.id, definition])),
    [definitions],
  );

  const refresh = () => setReloadToken((value) => value + 1);

  return (
    <AccountCenter toast={toast}>
      <PageHeader
        title={t("account.calendar.title")}
        description={t("account.calendar.subtitle")}
        actions={
          tab === "schedule" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              isLoading={isFetching}
              icon={<RefreshCw className="h-4 w-4" />}
            >
              {t("account.calendar.refresh")}
            </Button>
          ) : null
        }
      />

      <Tabs
        aria-label={t("account.calendar.tabs.ariaLabel")}
        value={tab}
        onChange={(id) => setTab(id as CalendarTab)}
        items={[
          {
            id: "schedule",
            label: t("account.calendar.tabs.schedule"),
            icon: <CalendarDays className="h-4 w-4" />,
          },
          {
            id: "requests",
            label: t("account.calendar.tabs.requests"),
            icon: <ClipboardCheck className="h-4 w-4" />,
          },
          {
            id: "availability",
            label: t("account.calendar.tabs.availability"),
            icon: <CalendarOff className="h-4 w-4" />,
          },
          {
            id: "subscription",
            label: t("account.calendar.tabs.subscription"),
            icon: <Link2 className="h-4 w-4" />,
          },
        ]}
        className="mb-6"
      />

      {tab === "requests" ? (
        <AssignmentRequestsSection onToast={showToast} />
      ) : tab === "availability" ? (
        <div className="pb-8">
          <AvailabilitySection onToast={showToast} />
        </div>
      ) : tab === "subscription" ? (
        <CalendarSubscriptionSection onToast={showToast} />
      ) : (
        <div className="space-y-3 pb-8">
          <p className="text-caption">
            {t("account.calendar.timezone", { timezone: general.timezone })}
          </p>

          {!organizationId ? (
            <Surface className="flex flex-col items-center gap-2 py-12 text-center">
              <ShieldAlert className="h-8 w-8 text-m3-secondary" aria-hidden />
              <p className="text-sm font-semibold text-m3-text">
                {t("account.calendar.noWorkspace")}
              </p>
            </Surface>
          ) : !hasLoaded && isFetching ? (
            <div className="flex justify-center py-16">
              <Spinner size="md" label={t("account.calendar.loading")} />
            </div>
          ) : !hasLoaded && loadError ? (
            <Surface className="flex flex-col items-center gap-3 py-12 text-center">
              <ShieldAlert className="h-8 w-8 text-m3-secondary" aria-hidden />
              <p className="text-sm font-semibold text-m3-text">
                {t("account.calendar.loadError")}
              </p>
              <Button variant="outline" size="sm" onClick={refresh}>
                {t("account.calendar.retry")}
              </Button>
            </Surface>
          ) : (
            <>
              {loadError ? (
                <Surface className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <p className="text-sm text-m3-text">{t("account.calendar.loadError")}</p>
                  <Button variant="outline" size="sm" onClick={refresh}>
                    {t("account.calendar.retry")}
                  </Button>
                </Surface>
              ) : null}

              {hasLoaded && events.length === 0 ? (
                <div className="flex items-start gap-3 rounded-2xl border border-dashed border-m3-border px-4 py-3.5">
                  <CalendarX2 className="mt-0.5 h-5 w-5 shrink-0 text-m3-secondary" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-m3-text">
                      {t("account.calendar.empty")}
                    </p>
                    <p className="text-caption mt-0.5">{t("account.calendar.emptyHint")}</p>
                  </div>
                </div>
              ) : null}

              <Calendar
                events={calendarEvents}
                views={CALENDAR_VIEWS}
                view={view}
                defaultView="month"
                initialDate={selectedDate}
                eventSelectionView={null}
                onViewChange={setView}
                onDateChange={setSelectedDate}
                onEventSelect={setSelectedEvent}
                canCreate={false}
                canUpdate={false}
                canDelete={false}
                locale={locale}
                weekStartsOn={weekStartsOn}
              />
            </>
          )}
        </div>
      )}

      <Modal
        isOpen={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? t("account.calendar.detail.title")}
        maxWidth="lg"
      >
        {selectedEvent ? (
          <EventDetail event={selectedEvent} locale={locale} definitionsById={definitionsById} />
        ) : null}
      </Modal>
    </AccountCenter>
  );
}
