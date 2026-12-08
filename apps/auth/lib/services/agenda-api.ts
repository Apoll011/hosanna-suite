// SPDX-License-Identifier: AGPL-3.0-only
import type { AgendaEvent, Assignee, TEventColor } from "@hosanna/calendar";

import { apiFetch } from "./api";

export type PersonalAgendaResponsibility = {
  id: string;
  definitionId: string;
  assignees: Assignee[];
  source?: string;
  status?: "pending" | "accepted" | "declined";
};

export type PersonalAgendaEvent = {
  id: string;
  date: string;
  time: string;
  durationMinutes: number;
  title: string;
  type: string;
  location?: string | null;
  notes?: string | null;
  color?: string | null;
  reminder?: { enabled: boolean; label: string } | null;
  linkedServiceId?: string | null;
  responsibilities: PersonalAgendaResponsibility[];
  createdAt?: string;
  updatedAt?: string;
};

const EVENT_COLORS = new Set<TEventColor>([
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
  "gray",
]);

function toEventColor(value: string | null | undefined): TEventColor | null {
  if (!value) return null;
  return EVENT_COLORS.has(value as TEventColor) ? (value as TEventColor) : null;
}

export function toCalendarEvent(event: PersonalAgendaEvent): AgendaEvent {
  return {
    id: event.id,
    date: event.date,
    time: event.time,
    durationMinutes: event.durationMinutes,
    title: event.title,
    type: event.type,
    location: event.location ?? null,
    notes: event.notes ?? null,
    color: toEventColor(event.color),
    reminder: event.reminder ?? { enabled: false, label: "" },
    linkedServiceId: event.linkedServiceId ?? null,
    responsibilities: (event.responsibilities ?? []).map((responsibility) => ({
      id: responsibility.id,
      definitionId: responsibility.definitionId,
      assignees: responsibility.assignees,
      source: responsibility.source ?? "",
      status: responsibility.status ?? "pending",
    })),
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export const personalAgendaApi = {
  listMine: async (
    params: { from?: string; to?: string; limit?: number } = {},
    organizationId?: string | null,
  ): Promise<PersonalAgendaEvent[]> => {
    const query = new URLSearchParams();
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    if (params.limit) query.set("limit", String(params.limit));
    const search = query.toString();
    const data = await apiFetch<{ memberId: string; events: PersonalAgendaEvent[] }>(
      search ? `/agenda-events/mine?${search}` : "/agenda-events/mine",
      { organizationId },
    );
    return data.events ?? [];
  },
};
