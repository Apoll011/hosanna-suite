/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { DayAgendaList } from "@/src/components/agenda/DayAgendaList";
import { EventFormValue } from "@/src/components/agenda/EventModals";
import { MiniCalendar, toIso } from "@/src/components/agenda/MiniCalendar";
import { useAuth } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";
import { EventFormModal } from "@hosanna/calendar";
import { usePrint } from "@hosanna/print";
import { Button, Can, PageHeader, Spinner, useCan } from "@hosanna/ui";
import { formatLongDate } from "@hosanna/workspace-data";
import { useAgenda, useOrgSettings, useServices } from "@hosanna/workspace-data/react";
import { CalendarPlus, Printer } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

export const AgendaPage: React.FC = () => {
  const { t } = useI18n();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const store = useAgenda();
  const { servicesQuery } = useServices();
  const { settings: orgSettings } = useOrgSettings();
  const { printEvents } = usePrint();
  const [searchParams, setSearchParams] = useSearchParams();
  const { granted: canCreateAgenda } = useCan("agenda.create");

  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";

  const requestedDate = searchParams.get("date");
  const requestedEventId = searchParams.get("event");
  const validRequestedDate = useMemo(() => {
    if (!requestedDate || !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) return null;
    const parsed = new Date(`${requestedDate}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [requestedDate]);
  const [visibleMonth, setVisibleMonth] = useState(() => validRequestedDate ?? new Date());
  const [selectedDate, setSelectedDate] = useState(() =>
    validRequestedDate ? requestedDate! : toIso(new Date()),
  );
  const [isNewEventOpen, setIsNewEventOpen] = useState(false);

  useEffect(() => {
    if (!validRequestedDate || !requestedDate) return;
    setSelectedDate(requestedDate);
    setVisibleMonth(validRequestedDate);
  }, [requestedDate, validRequestedDate]);

  useEffect(() => {
    if (!requestedEventId) return;
    navigate(`${slugPrefix}/events/${requestedEventId}`, { replace: true });
  }, [navigate, requestedEventId, slugPrefix]);

  const wantsCreate = searchParams.get("create") === "1" && canCreateAgenda;
  const [prevWantsCreate, setPrevWantsCreate] = useState(false);
  if (wantsCreate && !prevWantsCreate) {
    setPrevWantsCreate(true);
    setIsNewEventOpen(true);
  } else if (!wantsCreate && prevWantsCreate) {
    setPrevWantsCreate(false);
  }

  useEffect(() => {
    if (!wantsCreate) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("create");
        return next;
      },
      { replace: true },
    );
  }, [wantsCreate, setSearchParams]);

  const markedDates = useMemo(() => new Set(store.events.map((ev) => ev.date)), [store.events]);

  const eventsForSelectedDate = useMemo(
    () => store.getEventsForDate(selectedDate),
    [store, selectedDate],
  );

  const responsibilityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of store.events) {
      counts[ev.id] = ev.responsibilities.length;
    }
    return counts;
  }, [store.events]);

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set("date", date);
        return next;
      },
      { replace: true },
    );
  };

  const handleCreateEvent = async (value: EventFormValue) => {
    const id = await store.addEvent(value);
    setIsNewEventOpen(false);
    navigate(`${slugPrefix}/events/${id}`);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-m3-bg p-6 dark:bg-m3-bg">
      <div className="w-full space-y-6">
        <PageHeader
          title={t("common.agenda")}
          description={t("agenda.subtitle")}
          actions={
            <>
              {eventsForSelectedDate.length > 0 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Printer className="w-4 h-4" />}
                  onClick={() => {
                    printEvents(
                      eventsForSelectedDate,
                      store.categories,
                      t("agenda.printDayAgenda", {
                        date: formatLongDate(selectedDate, t),
                      }),
                    );
                  }}
                  title={t("print.buttons.printDayTitle")}
                >
                  <span className="hidden sm:inline">
                    {t("print.buttons.printDay", {
                      count: eventsForSelectedDate.length,
                    })}
                  </span>
                </Button>
              ) : null}

              <Can permission="agenda.create">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={<CalendarPlus className="w-4 h-4" />}
                  onClick={() => setIsNewEventOpen(true)}
                >
                  {t("agenda.newEvent")}
                </Button>
              </Can>
            </>
          }
        />

        {store.isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Spinner label={t("common.loading")} />
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            <MiniCalendar
              visibleMonth={visibleMonth}
              selectedDate={selectedDate}
              markedDates={markedDates}
              weekStartsOn={orgSettings.general.weekStartsOn}
              onSelectDate={handleSelectDate}
              onChangeMonth={(delta) =>
                setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
              }
              onGoToday={() => {
                const iso = toIso(new Date());
                setVisibleMonth(new Date());
                handleSelectDate(iso);
              }}
            />

            <DayAgendaList
              events={eventsForSelectedDate}
              responsibilityCounts={responsibilityCounts}
              onOpenEvent={(eventId) => navigate(`${slugPrefix}/events/${eventId}`)}
            />
          </div>
        )}
      </div>

      <EventFormModal
        isOpen={isNewEventOpen}
        onClose={() => setIsNewEventOpen(false)}
        onSubmit={handleCreateEvent}
        title={t("agenda.newEvent")}
        submitLabel={t("agenda.createEvent")}
        services={servicesQuery.data ?? []}
        servicesLoading={servicesQuery.isLoading}
        initial={{ date: selectedDate }}
      />
    </div>
  );
};

export default AgendaPage;
