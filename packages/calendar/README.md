# @hosanna/calendar

Reusable React event calendar components with day, week, month, year, and agenda views.

```tsx
import { Calendar, type AgendaEvent } from "@hosanna/calendar";
import "@hosanna/calendar/styles.css";

export function Schedule({ events }: { events: AgendaEvent[] }) {
  return (
    <Calendar
      events={events}
      users={[]}
      defaultView="month"
      onEventCreate={(event) => saveEvent(event)}
      onEventUpdate={(event) => saveEvent(event)}
    />
  );
}
```

`Calendar` renders the supplied `events`. When `events` is empty, it keeps local state for created, updated, and deleted events. Pass `onEventCreate`, `onEventUpdate`, and `onEventDelete` to persist changes in the host app.

## Exports

- `Calendar`, `CalendarProps`, `CalendarProvider`, `useCalendar`, and `useUpdateEvent`.
- View components: `CalendarAgendaView`, `CalendarDayView`, `CalendarWeekView`, `CalendarMonthView`, `CalendarYearView`, `SideMonthCalendar`, and `AvailabilityMonthCalendar`.
- Supporting pieces: `UserSelectDropdown`, `EventFormModal`, `ServiceLinkField`, `serviceTotalMinutes`, `AvatarStack`, helpers, interfaces, and types.

The package is a private source-only workspace package. Import `@hosanna/calendar/styles.css` alongside the components.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
