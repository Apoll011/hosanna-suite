/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { parseChordPro } from "@hosanna/chordpro";
import type { Song } from "@hosanna/workspace-data/types";

export type TempoBucketId = "slow" | "moderate" | "upbeat" | "fast" | "unknown";
export type CoverageFieldId = "key" | "tempo" | "capo" | "youtube" | "duration" | "songNumber";

export const TEMPO_BUCKET_IDS: TempoBucketId[] = ["slow", "moderate", "upbeat", "fast", "unknown"];

export const COVERAGE_FIELDS: CoverageFieldId[] = [
  "key",
  "tempo",
  "capo",
  "youtube",
  "duration",
  "songNumber",
];

export interface RepertoireRow {
  label: string;
  count: number;
}

export interface RepertoireInsights {
  songCount: number;
  keys: RepertoireRow[];
  keylessCount: number;
  tempoBuckets: Array<{ id: TempoBucketId; count: number }>;
  averageTempo: number | null;
  artists: RepertoireRow[];
  unknownArtistCount: number;
  tags: RepertoireRow[];
  averageChordCount: number;
  averageSectionCount: number;
  coverage: Array<{ id: CoverageFieldId; count: number }>;
}

const MAX_ROWS = 8;

const TEMPO_RANGES: Array<{ id: Exclude<TempoBucketId, "unknown">; min: number; max: number }> = [
  { id: "slow", min: 0, max: 69 },
  { id: "moderate", min: 70, max: 99 },
  { id: "upbeat", min: 100, max: 139 },
  { id: "fast", min: 140, max: Number.POSITIVE_INFINITY },
];

function topRows(counts: Map<string, number>): RepertoireRow[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_ROWS)
    .map(([label, count]) => ({ label, count }));
}

interface ParsedSongMetadata {
  key: string;
  tempo: number | null;
  capo: string;
  youtube: string;
  duration: string;
  songNumber: string;
  chordCount: number;
  sectionCount: number;
}

function parseSongMetadata(song: Song): ParsedSongMetadata {
  try {
    const ast = parseChordPro(song.content || "");
    const analysis = ast.analyze();
    const tempo = analysis.tempo && analysis.tempo > 0 ? analysis.tempo : null;

    return {
      key: (ast.metadata.key || analysis.detectedKey || "").trim(),
      tempo,
      capo: (ast.metadata.capo || "").trim(),
      youtube: (ast.metadata.youtube || "").trim(),
      duration: (ast.metadata.duration || "").trim(),
      songNumber: (ast.metadata.songNumber || String(song.song_number ?? "")).trim(),
      chordCount: analysis.chordCount,
      sectionCount: analysis.sections,
    };
  } catch {
    return {
      key: "",
      tempo: null,
      capo: "",
      youtube: "",
      duration: "",
      songNumber: "",
      chordCount: 0,
      sectionCount: 0,
    };
  }
}

function tempoBucketFor(tempo: number): TempoBucketId {
  const range = TEMPO_RANGES.find((entry) => tempo >= entry.min && tempo <= entry.max);
  return range?.id ?? "unknown";
}

/**
 * Library repertoire metrics parsed from ChordPro content: keys, tempo,
 * artists, tags and metadata coverage. Does not touch agenda or service data.
 */
export function computeRepertoireInsights(songs: Song[]): RepertoireInsights {
  const keyCounts = new Map<string, number>();
  const artistCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  const tempoCounts = new Map<TempoBucketId, number>(TEMPO_BUCKET_IDS.map((id) => [id, 0]));
  const coverageCounts = new Map<CoverageFieldId, number>(COVERAGE_FIELDS.map((id) => [id, 0]));

  let keylessCount = 0;
  let unknownArtistCount = 0;
  let tempoTotal = 0;
  let tempoSamples = 0;
  let chordTotal = 0;
  let sectionTotal = 0;

  for (const song of songs) {
    const parsed = parseSongMetadata(song);

    if (parsed.key) {
      keyCounts.set(parsed.key, (keyCounts.get(parsed.key) ?? 0) + 1);
      coverageCounts.set("key", (coverageCounts.get("key") ?? 0) + 1);
    } else {
      keylessCount += 1;
    }

    const artist = (song.artist || "").trim();
    if (artist) artistCounts.set(artist, (artistCounts.get(artist) ?? 0) + 1);
    else unknownArtistCount += 1;

    for (const tag of song.tags ?? []) {
      const label = String(tag).trim().toLowerCase();
      if (!label) continue;
      tagCounts.set(label, (tagCounts.get(label) ?? 0) + 1);
    }

    if (parsed.tempo != null) {
      tempoTotal += parsed.tempo;
      tempoSamples += 1;
      const bucket = tempoBucketFor(parsed.tempo);
      tempoCounts.set(bucket, (tempoCounts.get(bucket) ?? 0) + 1);
      coverageCounts.set("tempo", (coverageCounts.get("tempo") ?? 0) + 1);
    } else {
      tempoCounts.set("unknown", (tempoCounts.get("unknown") ?? 0) + 1);
    }

    if (parsed.capo) coverageCounts.set("capo", (coverageCounts.get("capo") ?? 0) + 1);
    if (parsed.youtube) coverageCounts.set("youtube", (coverageCounts.get("youtube") ?? 0) + 1);
    if (parsed.duration) coverageCounts.set("duration", (coverageCounts.get("duration") ?? 0) + 1);
    if (parsed.songNumber) {
      coverageCounts.set("songNumber", (coverageCounts.get("songNumber") ?? 0) + 1);
    }

    chordTotal += parsed.chordCount;
    sectionTotal += parsed.sectionCount;
  }

  const songCount = songs.length;

  return {
    songCount,
    keys: topRows(keyCounts),
    keylessCount,
    tempoBuckets: TEMPO_BUCKET_IDS.map((id) => ({ id, count: tempoCounts.get(id) ?? 0 })),
    averageTempo: tempoSamples > 0 ? Math.round(tempoTotal / tempoSamples) : null,
    artists: topRows(artistCounts),
    unknownArtistCount,
    tags: topRows(tagCounts),
    averageChordCount: songCount > 0 ? chordTotal / songCount : 0,
    averageSectionCount: songCount > 0 ? sectionTotal / songCount : 0,
    coverage: COVERAGE_FIELDS.map((id) => ({ id, count: coverageCounts.get(id) ?? 0 })),
  };
}

export interface LibraryActivityMonth {
  key: string;
  added: number;
  updated: number;
}

export interface LibraryActivitySong {
  id: string;
  title: string;
  artist: string;
  date: string;
}

export interface LibraryActivityInsights {
  months: LibraryActivityMonth[];
  addedLast30: number;
  updatedLast30: number;
  staleCount: number;
  averageAgeDays: number | null;
  recentlyUpdated: LibraryActivitySong[];
  recentlyAdded: LibraryActivitySong[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_WINDOW = 6;
const RECENT_LIMIT = 5;

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toActivitySong(song: Song, date: Date): LibraryActivitySong {
  return {
    id: song.id,
    title: song.title || "Untitled",
    artist: song.artist || "",
    date: date.toISOString(),
  };
}

function recentSongs(songs: Song[], pickDate: (song: Song) => Date | null): LibraryActivitySong[] {
  return songs
    .map((song) => ({ song, date: pickDate(song) }))
    .filter((entry): entry is { song: Song; date: Date } => entry.date !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, RECENT_LIMIT)
    .map(({ song, date }) => toActivitySong(song, date));
}

/** Library growth and freshness from song timestamps. Services are ignored. */
export function computeLibraryActivity(
  songs: Song[],
  now: Date = new Date(),
): LibraryActivityInsights {
  const months: LibraryActivityMonth[] = [];
  for (let offset = MONTH_WINDOW - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    months.push({ key: monthKey(date), added: 0, updated: 0 });
  }
  const monthIndex = new Map(months.map((month) => [month.key, month]));

  let addedLast30 = 0;
  let updatedLast30 = 0;
  let staleCount = 0;
  let ageTotal = 0;
  let ageSamples = 0;

  for (const song of songs) {
    const created = parseDate(song.createdAt);
    if (created) {
      const createdMonth = monthIndex.get(monthKey(created));
      if (createdMonth) createdMonth.added += 1;
      if (now.getTime() - created.getTime() <= 30 * DAY_MS) addedLast30 += 1;
    }

    const updated = parseDate(song.updatedAt);
    if (updated) {
      const month = monthIndex.get(monthKey(updated));
      if (month) month.updated += 1;

      const ageDays = Math.max(0, Math.floor((now.getTime() - updated.getTime()) / DAY_MS));
      if (ageDays <= 30) updatedLast30 += 1;
      if (ageDays > 90) staleCount += 1;
      ageTotal += ageDays;
      ageSamples += 1;
    }
  }

  return {
    months,
    addedLast30,
    updatedLast30,
    staleCount,
    averageAgeDays: ageSamples > 0 ? Math.round(ageTotal / ageSamples) : null,
    recentlyUpdated: recentSongs(songs, (song) => parseDate(song.updatedAt)),
    recentlyAdded: recentSongs(songs, (song) => parseDate(song.createdAt)),
  };
}
