// SPDX-License-Identifier: AGPL-3.0-only
import { createHash, createHmac } from "node:crypto";

export type CalendarTokenSubject = {
  id: string;
  userId: string;
  tokenVersion: number;
};

export function hashCalendarToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

export function deriveCalendarToken(secret: string, subject: CalendarTokenSubject): string {
  return createHmac("sha256", secret)
    .update(`hosanna.calendar.v1:${subject.id}:${subject.userId}:${subject.tokenVersion}`)
    .digest("base64url");
}

export function calendarSubscriptionUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/api/calendar/subscriptions/${token}.ics`;
}
