// SPDX-License-Identifier: AGPL-3.0-only
import { createHash } from "node:crypto";
import { DateTime } from "luxon";
import { parseServiceDate, toServiceDateKey } from "../utils/serviceDate.js";

export const USAGE_CATEGORIES = [
  "church_copyright",
  "streaming",
  "streaming_plus",
  "rehearsal",
  "music_reproduction",
] as const;

export type UsageCategory = (typeof USAGE_CATEGORIES)[number];

/**
 * CCLI auto-reporting (service plans/setlists) covers the Church Copyright
 * and Streaming licences. Streaming Plus, Rehearsal, and Music Reproduction
 * need usage details that a setlist cannot prove, so they stay manual.
 */
export const SERVICE_CONFIRMABLE_CATEGORIES: readonly UsageCategory[] = [
  "church_copyright",
  "streaming",
];

export const CATEGORY_ORDER: readonly UsageCategory[] = USAGE_CATEGORIES;

export const CATEGORY_LABELS: Record<UsageCategory, string> = {
  church_copyright: "Church Copyright Licence",
  streaming: "Streaming Licence",
  streaming_plus: "Streaming Plus Licence",
  rehearsal: "Rehearsal Licence",
  music_reproduction: "Music Reproduction Licence",
};

export const SUBMISSION_STATUS_NOTE =
  "PREPARED ONLY - NOT SUBMITTED TO CCLI. Review and submit through CCLI's official reporting channel.";

export function isUsageCategory(value: string): value is UsageCategory {
  return (USAGE_CATEGORIES as readonly string[]).includes(value);
}

export interface ReportPeriod {
  /** Inclusive calendar date, yyyy-mm-dd. */
  from: string;
  /** Inclusive calendar date, yyyy-mm-dd. */
  to: string;
}

export interface ResolvedPeriod extends ReportPeriod {
  fromDate: Date;
  /** Exclusive upper bound for database queries. */
  toExclusive: Date;
  timezone: string;
}

export function addCalendarDays(dateKey: string, days: number): string {
  const date = parseServiceDate(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return toServiceDateKey(date);
}

export function resolvePeriod(period: ReportPeriod, timezone: string): ResolvedPeriod {
  if (period.from > period.to) {
    throw new Error("Period start must be on or before the end date.");
  }
  const fromDate = parseServiceDate(period.from);
  const toDate = parseServiceDate(period.to);
  const spanDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1;
  if (spanDays > 366) {
    throw new Error("Reporting period cannot exceed 366 days.");
  }
  assertTimezone(timezone);
  return {
    ...period,
    fromDate,
    toExclusive: parseServiceDate(addCalendarDays(period.to, 1)),
    timezone,
  };
}

export function monthPeriod(month: string): ReportPeriod {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error("Month must use yyyy-mm.");
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) throw new Error("Month must use yyyy-mm.");
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const last = new Date(Date.UTC(year, monthNumber, 0));
  return { from: toServiceDateKey(first), to: toServiceDateKey(last) };
}

/** Calendar month containing `now` in the organization timezone. */
export function currentMonthKey(timezone: string, now: Date = new Date()): string {
  assertTimezone(timezone);
  const local = DateTime.fromJSDate(now, { zone: timezone });
  return `${local.year.toString().padStart(4, "0")}-${local.month.toString().padStart(2, "0")}`;
}

export function assertTimezone(timezone: string): void {
  if (!timezone || !DateTime.now().setZone(timezone).isValid) {
    throw new Error(`Invalid timezone: ${timezone}`);
  }
}

export interface UsageRecordInput {
  id: string;
  serviceId: string | null;
  serviceElementId: string | null;
  songId: string | null;
  usageCategory: string;
  occurredOn: Date | string;
  quantity: number;
  songTitle: string;
  songAuthors: string | null;
  ccliSongNumber: string | null;
  source: string;
  reference: string | null;
  notes: string | null;
}

export interface ServiceElementInput {
  id?: string;
  type?: string;
  songId?: string;
  title?: string;
}

export interface ServiceInput {
  id: string;
  name: string;
  date: Date | string;
  draft: boolean;
  archived: boolean;
  deleted: boolean;
  elements: ServiceElementInput[];
}

export interface SongInput {
  id: string;
  title: string;
  artist: string;
  ccliSongNumber: string | null;
  content: string;
  deleted: boolean;
}

export type CcliNumberStatus = "present" | "missing" | "partial" | "conflict";

export interface ReportOccurrence {
  recordId: string;
  date: string;
  serviceId: string | null;
  serviceName: string | null;
  source: string;
  quantity: number;
  reference: string | null;
}

export interface ReportRow {
  usageCategory: UsageCategory;
  ccliSongNumber: string | null;
  ccliNumberStatus: CcliNumberStatus;
  songTitle: string;
  songAuthors: string | null;
  quantity: number;
  occurrences: ReportOccurrence[];
  notes: string[];
}

export interface PlannedSong {
  elementId: string | null;
  songId: string | null;
  title: string;
  ccliSongNumber: string | null;
  songFound: boolean;
}

export interface PlannedService {
  id: string;
  name: string;
  date: string;
  songs: PlannedSong[];
  confirmedCategories: UsageCategory[];
  confirmable: boolean;
}

export type ReportIssueCode =
  | "missing_ccli_number"
  | "ccli_number_conflict"
  | "unconfirmed_service"
  | "draft_service"
  | "archived_service"
  | "deleted_service"
  | "missing_song"
  | "no_usage_records";

export interface ReportIssue {
  code: ReportIssueCode;
  severity: "warning" | "info";
  message: string;
  serviceId?: string;
  songId?: string;
  title?: string;
}

export interface ReportTotals {
  rowCount: number;
  totalQuantity: number;
  songCount: number;
  byCategory: Array<{ usageCategory: UsageCategory; quantity: number; rows: number }>;
}

export interface ReportResult {
  period: ReportPeriod;
  timezone: string;
  territory: string;
  categories: UsageCategory[];
  rows: ReportRow[];
  plannedServices: PlannedService[];
  issues: ReportIssue[];
  totals: ReportTotals;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function ccliFromContent(content: string): string | null {
  const match = content.match(/\{ccli:\s*(\d{1,10})\s*\}/i);
  return match?.[1] ?? null;
}

export function resolveSongCcli(
  song: Pick<SongInput, "ccliSongNumber" | "content">,
): string | null {
  return song.ccliSongNumber?.trim() || ccliFromContent(song.content);
}

interface Group {
  usageCategory: UsageCategory;
  songId: string | null;
  title: string;
  authors: string | null;
  ccliNumbers: Set<string>;
  allHaveCcli: boolean;
  quantity: number;
  occurrences: ReportOccurrence[];
  notes: Set<string>;
}

export function buildCcliReport(input: {
  period: ReportPeriod;
  timezone: string;
  territory: string;
  categories: UsageCategory[];
  records: UsageRecordInput[];
  services: ServiceInput[];
  songs: SongInput[];
  serviceNamesById?: Map<string, string>;
}): ReportResult {
  const { period, timezone, territory } = input;
  const categories = [...input.categories];
  const categorySet = new Set(categories);
  const songById = new Map(input.songs.map((song) => [song.id, song]));
  const groups = new Map<string, Group>();
  const issues: ReportIssue[] = [];
  const inPeriod = (value: Date | string) => {
    const date = toServiceDateKey(value);
    return date >= period.from && date <= period.to;
  };
  const records = input.records.filter((record) => inPeriod(record.occurredOn));

  for (const record of records) {
    if (!isUsageCategory(record.usageCategory) || !categorySet.has(record.usageCategory)) continue;
    const song = record.songId ? songById.get(record.songId) : undefined;
    const title = record.songTitle || song?.title || "Unknown song";
    const authors = record.songAuthors ?? song?.artist ?? null;
    const ccli = record.ccliSongNumber?.trim() || (song ? resolveSongCcli(song) : null);
    const identity = record.songId
      ? `song:${record.songId}`
      : `text:${normalize(title)}|${normalize(authors ?? "")}`;
    const key = `${record.usageCategory}|${identity}`;

    let group = groups.get(key);
    if (!group) {
      group = {
        usageCategory: record.usageCategory,
        songId: record.songId,
        title,
        authors,
        ccliNumbers: new Set(),
        allHaveCcli: true,
        quantity: 0,
        occurrences: [],
        notes: new Set(),
      };
      groups.set(key, group);
    }

    group.quantity += record.quantity;
    if (ccli) group.ccliNumbers.add(ccli);
    else group.allHaveCcli = false;
    if (record.notes) group.notes.add(record.notes);
    group.occurrences.push({
      recordId: record.id,
      date: toServiceDateKey(record.occurredOn),
      serviceId: record.serviceId,
      serviceName: record.serviceId
        ? (input.serviceNamesById?.get(record.serviceId) ??
          input.services.find((service) => service.id === record.serviceId)?.name ??
          null)
        : null,
      source: record.source,
      quantity: record.quantity,
      reference: record.reference,
    });
  }

  const rows: ReportRow[] = [...groups.values()]
    .map((group) => {
      const numbers = [...group.ccliNumbers].sort();
      const quantityStatus: CcliNumberStatus =
        numbers.length === 0
          ? "missing"
          : numbers.length > 1
            ? "conflict"
            : group.allHaveCcli
              ? "present"
              : "partial";
      if (numbers.length > 1) {
        issues.push({
          code: "ccli_number_conflict",
          severity: "warning",
          message: `${group.title} has more than one CCLI number in this period (${numbers.join(", ")}).`,
          title: group.title,
          songId: group.songId ?? undefined,
        });
      }
      if (numbers.length === 0) {
        issues.push({
          code: "missing_ccli_number",
          severity: "warning",
          message: `${group.title} has no CCLI song number. Add it to the song (ChordPro {ccli: ...}) before submitting to CCLI.`,
          title: group.title,
          songId: group.songId ?? undefined,
        });
      }
      return {
        usageCategory: group.usageCategory,
        ccliSongNumber: numbers[0] ?? null,
        ccliNumberStatus: quantityStatus,
        songTitle: group.title,
        songAuthors: group.authors,
        quantity: group.quantity,
        occurrences: group.occurrences.sort((a, b) => a.date.localeCompare(b.date)),
        notes: [...group.notes],
      };
    })
    .sort(compareRows);

  const plannedServices: PlannedService[] = [];

  for (const service of input.services) {
    const date = toServiceDateKey(service.date);
    if (!inPeriod(service.date)) continue;
    const songElements = service.elements.filter(
      (element) => element?.type === "song" && Boolean(element.songId),
    );
    if (songElements.length === 0) continue;

    if (service.deleted) {
      issues.push({
        code: "deleted_service",
        severity: "info",
        message: `${service.name} (${date}) is in the trash and was not counted as planned usage.`,
        serviceId: service.id,
      });
      continue;
    }
    if (service.archived) {
      issues.push({
        code: "archived_service",
        severity: "info",
        message: `${service.name} (${date}) is archived and was not counted as planned usage.`,
        serviceId: service.id,
      });
      continue;
    }
    if (service.draft) {
      issues.push({
        code: "draft_service",
        severity: "info",
        message: `${service.name} (${date}) is still a draft and cannot be confirmed as usage.`,
        serviceId: service.id,
      });
      continue;
    }

    const confirmedCategories = [
      ...new Set(
        input.records
          .filter(
            (record) =>
              record.serviceId === service.id &&
              record.source === "confirmed_service" &&
              isUsageCategory(record.usageCategory) &&
              categorySet.has(record.usageCategory),
          )
          .map((record) => record.usageCategory as UsageCategory),
      ),
    ];

    const songs: PlannedSong[] = songElements.map((element) => {
      const song = element.songId ? songById.get(element.songId) : undefined;
      if (!song) {
        issues.push({
          code: "missing_song",
          severity: "warning",
          message: `${service.name} (${date}) references a song that is no longer in the library.`,
          serviceId: service.id,
          title: element.title,
        });
      }
      return {
        elementId: element.id ?? null,
        songId: element.songId ?? null,
        title: song?.title ?? element.title ?? "Unknown song",
        ccliSongNumber: song ? resolveSongCcli(song) : null,
        songFound: Boolean(song),
      };
    });

    const confirmable = categories.some((category) =>
      SERVICE_CONFIRMABLE_CATEGORIES.includes(category),
    );
    plannedServices.push({
      id: service.id,
      name: service.name,
      date,
      songs,
      confirmedCategories,
      confirmable,
    });

    const missingCcli = songs.filter((song) => !song.ccliSongNumber).length;
    if (missingCcli > 0) {
      issues.push({
        code: "missing_ccli_number",
        severity: "warning",
        message: `${service.name} (${date}) has ${missingCcli} planned song${missingCcli === 1 ? "" : "s"} without a CCLI number.`,
        serviceId: service.id,
      });
    }

    if (
      confirmable &&
      !categories.some(
        (category) =>
          SERVICE_CONFIRMABLE_CATEGORIES.includes(category) &&
          confirmedCategories.includes(category),
      )
    ) {
      issues.push({
        code: "unconfirmed_service",
        severity: "warning",
        message: `${service.name} (${date}) has a setlist but no confirmed usage for this period.`,
        serviceId: service.id,
      });
    }
  }

  if (rows.length === 0) {
    issues.push({
      code: "no_usage_records",
      severity: "info",
      message: "No confirmed usage records were found for this period.",
    });
  }

  const byCategory = CATEGORY_ORDER.filter((category) => categorySet.has(category)).map(
    (category) => {
      const categoryRows = rows.filter((row) => row.usageCategory === category);
      return {
        usageCategory: category,
        quantity: categoryRows.reduce((sum, row) => sum + row.quantity, 0),
        rows: categoryRows.length,
      };
    },
  );

  return {
    period: { from: period.from, to: period.to },
    timezone,
    territory,
    categories,
    rows,
    plannedServices: plannedServices.sort(
      (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
    ),
    issues: sortIssues(issues),
    totals: {
      rowCount: rows.length,
      totalQuantity: rows.reduce((sum, row) => sum + row.quantity, 0),
      songCount: rows.length,
      byCategory,
    },
  };
}

function compareRows(a: ReportRow, b: ReportRow): number {
  const categoryDiff =
    CATEGORY_ORDER.indexOf(a.usageCategory) - CATEGORY_ORDER.indexOf(b.usageCategory);
  if (categoryDiff !== 0) return categoryDiff;

  if (a.ccliSongNumber && b.ccliSongNumber) {
    const numberDiff = a.ccliSongNumber.localeCompare(b.ccliSongNumber, undefined, {
      numeric: true,
    });
    if (numberDiff !== 0) return numberDiff;
  } else if (a.ccliSongNumber) {
    return -1;
  } else if (b.ccliSongNumber) {
    return 1;
  }

  const titleDiff = a.songTitle.localeCompare(b.songTitle, undefined, { sensitivity: "base" });
  if (titleDiff !== 0) return titleDiff;
  return (a.songAuthors ?? "").localeCompare(b.songAuthors ?? "", undefined, {
    sensitivity: "base",
  });
}

const ISSUE_ORDER: ReportIssueCode[] = [
  "missing_ccli_number",
  "ccli_number_conflict",
  "unconfirmed_service",
  "missing_song",
  "draft_service",
  "archived_service",
  "deleted_service",
  "no_usage_records",
];

function sortIssues(issues: ReportIssue[]): ReportIssue[] {
  return [...issues].sort(
    (a, b) =>
      ISSUE_ORDER.indexOf(a.code) - ISSUE_ORDER.indexOf(b.code) ||
      (a.serviceId ?? "").localeCompare(b.serviceId ?? "") ||
      (a.title ?? "").localeCompare(b.title ?? ""),
  );
}

export interface ReportExportMeta {
  organizationName: string;
  organizationId: string;
}

export const CSV_COLUMNS = [
  "organization",
  "organization_id",
  "territory",
  "timezone",
  "period_start",
  "period_end",
  "usage_category",
  "usage_category_label",
  "ccli_song_number",
  "ccli_number_status",
  "song_title",
  "song_authors",
  "quantity",
  "occurrence_dates",
  "service_references",
  "source",
  "notes",
  "submission_status",
] as const;

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function reportToCsv(report: ReportResult, meta: ReportExportMeta): string {
  const lines = [CSV_COLUMNS.join(",")];
  for (const row of report.rows) {
    const services = [
      ...new Set(
        row.occurrences.map((occurrence) => occurrence.serviceName ?? occurrence.reference ?? ""),
      ),
    ]
      .filter(Boolean)
      .join(" | ");
    const sources = [...new Set(row.occurrences.map((occurrence) => occurrence.source))].join(
      " | ",
    );
    lines.push(
      [
        meta.organizationName,
        meta.organizationId,
        report.territory,
        report.timezone,
        report.period.from,
        report.period.to,
        row.usageCategory,
        CATEGORY_LABELS[row.usageCategory],
        row.ccliSongNumber ?? "",
        row.ccliNumberStatus,
        row.songTitle,
        row.songAuthors ?? "",
        row.quantity,
        row.occurrences.map((occurrence) => occurrence.date).join(" | "),
        services,
        sources,
        row.notes.join(" | "),
        SUBMISSION_STATUS_NOTE,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\n")}\n`;
}

/** Stable hash of the report contents, excluding generation timestamps. */
export function reportContentHash(report: ReportResult): string {
  const canonical = {
    period: report.period,
    timezone: report.timezone,
    territory: report.territory,
    categories: report.categories,
    totals: report.totals,
    rows: report.rows.map((row) => ({
      usageCategory: row.usageCategory,
      ccliSongNumber: row.ccliSongNumber,
      ccliNumberStatus: row.ccliNumberStatus,
      songTitle: row.songTitle,
      songAuthors: row.songAuthors,
      quantity: row.quantity,
      notes: row.notes,
      occurrences: row.occurrences.map((occurrence) => ({
        date: occurrence.date,
        serviceName: occurrence.serviceName,
        source: occurrence.source,
        quantity: occurrence.quantity,
        reference: occurrence.reference,
      })),
    })),
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

export function usageKeyForService(
  serviceId: string,
  elementId: string,
  category: UsageCategory,
): string {
  return `service:${serviceId}:${elementId}:${category}`;
}
