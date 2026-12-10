// SPDX-License-Identifier: AGPL-3.0-only
import type { TEventColor } from "./types";

export type TEventId = string | number;

export type ResponsibilityColor =
  "amber" | "violet" | "sky" | "rose" | "emerald" | "cyan" | "slate" | "indigo";

export type ResponsibilityIconKey =
  | "mic"
  | "music"
  | "volume"
  | "light"
  | "monitor"
  | "book"
  | "heart"
  | "users"
  | "camera"
  | "custom";

export type Assignee =
  | { type: "member"; memberId: string; notified?: boolean }
  | { type: "external"; name: string; notified?: boolean };

export interface Responsibility {
  id: string;
  definitionId: string;
  assignees: Assignee[];
  source: string;
  status: "pending" | "accepted" | "declined";
}

export function assigneeName(assignee: Assignee, usersById?: Map<string, IUser>): string {
  if (assignee.type === "external") return assignee.name;
  return usersById?.get(assignee.memberId)?.name ?? "";
}

export function assigneeAvatarUrl(
  assignee: Assignee,
  usersById?: Map<string, IUser>,
): string | null {
  if (assignee.type === "external") return null;
  const user = usersById?.get(assignee.memberId);
  return user?.avatarUrl ?? user?.picturePath ?? null;
}

export interface ResponsibilityCategory {
  id: string;
  label: string;
  color?: string;
  icon?: string;
  defaultAssignees?: string[];
  position?: number;
}

export interface ServiceElement {
  id?: string;
  title?: string;
  duration?: number;
}

export interface Service {
  id: string;
  name: string;
  date: string;
  archived?: boolean;
  notes?: string | null;
  elements?: ServiceElement[];
}

export interface EventFormValue {
  title: string;
  type: string;
  date: string;
  time: string;
  durationMinutes: number;
  location: string;
  notes: string;
  color?: TEventColor;
  linkedServiceId: string | null;
}

export interface EventCreateRequest {
  date?: string;
  time?: string;
  anchor?: HTMLElement | null;
}

export interface ReminderSettings {
  enabled: boolean;
  label: string;
}

export interface IUser {
  id: string;
  name: string;
  picturePath?: string | null;
  avatarUrl?: string | null;
}

export interface AgendaEvent {
  id: string;
  date: string;
  time: string;
  durationMinutes: number;
  title: string;
  type: string;
  location?: string | null;
  notes?: string | null;
  color?: TEventColor | null;
  reminder?: ReminderSettings;
  linkedServiceId?: string | null;
  responsibilities: Responsibility[];
  createdAt?: string;
  updatedAt?: string;
  isDeleted?: boolean;
  purgeAt?: string | null;

  startDate?: string;
  endDate?: string;
  description?: string;
  user?: IUser;
}

export type IEvent = AgendaEvent;

export type TEventDraft = Partial<AgendaEvent>;

export interface ICalendarCell {
  day: number;
  currentMonth: boolean;
  date: Date;
}
