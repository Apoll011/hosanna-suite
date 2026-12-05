/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type Translate = (key: string) => string;

const EVENT_TYPE_KEYS = [
  "agenda.eventTypes.sundayService",
  "agenda.eventTypes.prayerService",
  "agenda.eventTypes.worshipRehearsal",
  "agenda.eventTypes.bibleStudy",
  "agenda.eventTypes.teamMeeting",
  "agenda.eventTypes.specialEvent",
] as const;

export function getDefaultEventTypes(t: Translate): string[] {
  return EVENT_TYPE_KEYS.map((key) => t(key));
}

export function resolveEventTypes(
  configured: readonly string[] | undefined,
  defaults: readonly string[],
  additional: readonly (string | null | undefined)[] = [],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of [...(configured ?? defaults), ...additional]) {
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    const key = value.toLocaleLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }

  return result;
}

export function resolveDefaultEventType(
  configured: string | undefined,
  eventTypes: readonly string[],
): string {
  return configured && eventTypes.includes(configured) ? configured : (eventTypes[0] ?? "");
}
