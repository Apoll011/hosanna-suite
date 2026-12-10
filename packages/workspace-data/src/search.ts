import { filter as liqeFilter, parse as liqeParse } from "liqe";
import type { ParsedSong, SearchableSong } from "./types";

export function parseDurationToSeconds(durationStr: string | undefined): number | undefined {
  if (!durationStr) return undefined;
  const trimmed = durationStr.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10);

  const parts = trimmed.split(":").map((part) => Number.parseInt(part, 10));
  if (parts.some(Number.isNaN)) return undefined;
  if (parts.length === 2) return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  if (parts.length === 3) return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
  return undefined;
}

export function parsedSongToSearchableSong(parsedSong: ParsedSong): SearchableSong {
  const meta = parsedSong.metadata || {};
  const yearValue = meta.year ? Number.parseInt(meta.year, 10) : Number.NaN;
  const tempoValue = meta.tempo ? Number.parseInt(meta.tempo, 10) : Number.NaN;
  const metadataSongNumber = meta.songNumber ? Number.parseInt(meta.songNumber, 10) : Number.NaN;
  const songNumber = parsedSong.song_number ?? metadataSongNumber;

  return {
    id: parsedSong.id,
    title: parsedSong.title || meta.title || "",
    subtitle: meta.subtitle || undefined,
    artist: parsedSong.artist || meta.artist || "",
    content: parsedSong.content || "",
    composer: meta.composer || undefined,
    year: Number.isNaN(yearValue) ? undefined : yearValue,
    lyricist: meta.lyricist || undefined,
    number: Number.isNaN(songNumber) ? undefined : songNumber,
    path: parsedSong.path || "",
    tags: Array.isArray(parsedSong.tags) ? parsedSong.tags : [],
    folder: parsedSong.folder || "",
    album: meta.album || undefined,
    key: meta.key || undefined,
    originalKey: meta.originalKey || undefined,
    tempo: Number.isNaN(tempoValue) ? undefined : tempoValue,
    time: meta.time || undefined,
    capo: meta.capo || undefined,
    ccli: meta.ccli || undefined,
    duration: parseDurationToSeconds(meta.duration),
    youtube: meta.youtube || undefined,
  };
}

export function filterSearchableSongsWithLiqe(
  searchableSongs: readonly SearchableSong[],
  rawQuery: string,
): SearchableSong[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [...searchableSongs];
  try {
    return liqeFilter(liqeParse(trimmed), searchableSongs) as SearchableSong[];
  } catch {
    const lower = trimmed.toLowerCase();
    return searchableSongs.filter((song) =>
      [song.title, song.artist, song.content, song.folder, ...song.tags, song.key ?? ""].some(
        (value) => value.toLowerCase().includes(lower),
      ),
    );
  }
}

export type SearchMatchField =
  | "title"
  | "artist"
  | "subtitle"
  | "ccli"
  | "tags"
  | "key"
  | "composer"
  | "album"
  | "lyricist"
  | "folder"
  | "path"
  | "content";

export interface SongSearchMatch {
  song: SearchableSong;
  score: number;
  matchedFields: SearchMatchField[];
  snippet: string | null;
}

export interface SongSearchResult {
  matches: SongSearchMatch[];
  hasFreeText: boolean;
  tokens: string[];
}

const FIELD_WEIGHTS: Record<SearchMatchField, number> = {
  title: 1,
  artist: 0.55,
  subtitle: 0.45,
  ccli: 0.42,
  tags: 0.36,
  key: 0.34,
  composer: 0.32,
  album: 0.3,
  lyricist: 0.28,
  folder: 0.26,
  path: 0.2,
  content: 0.1,
};

const MATCH_QUALITY = {
  exact: 1000,
  word: 700,
  prefix: 600,
  substring: 350,
  fuzzy: 180,
} as const;

const FUZZY_FIELDS = new Set<SearchMatchField>([
  "title",
  "artist",
  "subtitle",
  "composer",
  "album",
  "lyricist",
]);

const TEXT_FIELDS = new Set([
  "title",
  "artist",
  "content",
  "lyrics",
  "lyric",
  "album",
  "composer",
  "lyricist",
  "subtitle",
  "ccli",
]);

const FIELD_PREFIX_PATTERN =
  /\b(?:title|artist|content|lyrics?|tags?|folder|path|key|ccli|album|composer|lyricist|subtitle|year|tempo|duration|number)\s*:/i;
const BOOLEAN_PATTERN = /\b(?:AND|OR|NOT)\b/;
const RANGE_PATTERN = /\[[^\]]*\]/;

const FIELD_CLAUSE_PATTERN =
  /\b(title|artist|content|lyrics?|tags?|folder|path|key|ccli|album|composer|lyricist|subtitle|year|tempo|duration|number)\s*:\s*("[^"]*"|'[^']*'|\([^)]*\)|\[[^\]]*\]|[^\s)]+)/gi;

const STOPWORDS = new Set([
  "a",
  "o",
  "as",
  "os",
  "um",
  "uma",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "em",
  "no",
  "na",
  "nos",
  "nas",
  "por",
  "para",
  "com",
  "que",
  "the",
  "an",
  "of",
  "and",
  "to",
  "in",
  "on",
  "for",
  "with",
  "el",
  "la",
  "los",
  "las",
  "y",
  "en",
  "un",
  "una",
  "oh",
]);

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokenize(value: string): string[] {
  const normalized = normalizeText(value);
  return normalized ? normalized.split(" ") : [];
}

function uniqueTokens(values: readonly string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

interface NormalizedSong {
  title: string;
  artist: string;
  subtitle: string;
  ccli: string;
  composer: string;
  album: string;
  lyricist: string;
  key: string;
  folder: string;
  path: string;
  content: string;
  tags: string[];
}

const normalizedSongCache = new WeakMap<SearchableSong, NormalizedSong>();

function normalizeSong(song: SearchableSong): NormalizedSong {
  const cached = normalizedSongCache.get(song);
  if (cached) return cached;

  const normalized: NormalizedSong = {
    title: normalizeText(song.title),
    artist: normalizeText(song.artist),
    subtitle: normalizeText(song.subtitle ?? ""),
    ccli: normalizeText(song.ccli ?? ""),
    composer: normalizeText(song.composer ?? ""),
    album: normalizeText(song.album ?? ""),
    lyricist: normalizeText(song.lyricist ?? ""),
    key: normalizeText(song.key ?? ""),
    folder: normalizeText(song.folder),
    path: normalizeText(song.path),
    content: normalizeText(song.content),
    tags: song.tags.map(normalizeText).filter(Boolean),
  };

  normalizedSongCache.set(song, normalized);
  return normalized;
}

function editDistanceWithin(a: string, b: string, maxDistance: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDistance) return maxDistance + 1;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  let current = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    let rowMin = current[0];

    for (let j = 1; j <= b.length; j += 1) {
      const substitutionCost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + substitutionCost,
      );
      rowMin = Math.min(rowMin, current[j] ?? 0);
    }

    if (rowMin > maxDistance) return maxDistance + 1;
    [previous, current] = [current, previous];
  }

  return previous[b.length] ?? maxDistance + 1;
}

function matchQuality(value: string, token: string, allowFuzzy: boolean): number {
  if (!value || !token) return 0;
  if (value === token) return MATCH_QUALITY.exact;

  const words = value.split(" ");
  if (words.includes(token)) return MATCH_QUALITY.word;
  if (words.some((word) => word.startsWith(token))) return MATCH_QUALITY.prefix;
  if (value.includes(token)) return MATCH_QUALITY.substring;

  if (allowFuzzy && token.length >= 4) {
    const maxDistance = token.length >= 7 ? 2 : 1;
    const isClose = words.some(
      (word) =>
        word.length >= 3 &&
        word[0] === token[0] &&
        Math.abs(word.length - token.length) <= maxDistance &&
        editDistanceWithin(word, token, maxDistance) <= maxDistance,
    );
    if (isClose) return MATCH_QUALITY.fuzzy;
  }

  return 0;
}

function fieldEntries(song: NormalizedSong): Array<[SearchMatchField, string]> {
  return [
    ["title", song.title],
    ["artist", song.artist],
    ["subtitle", song.subtitle],
    ["ccli", song.ccli],
    ["key", song.key],
    ["composer", song.composer],
    ["album", song.album],
    ["lyricist", song.lyricist],
    ["folder", song.folder],
    ["path", song.path],
    ["content", song.content],
  ];
}

function addMatchedField(fields: Set<SearchMatchField>, field: SearchMatchField) {
  fields.add(field);
}

function scoreToken(
  song: NormalizedSong,
  token: string,
  matchedFields: Set<SearchMatchField>,
): number {
  let bestScore = 0;

  for (const [field, value] of fieldEntries(song)) {
    const quality = matchQuality(value, token, FUZZY_FIELDS.has(field));
    if (!quality) continue;

    addMatchedField(matchedFields, field);
    bestScore = Math.max(bestScore, quality * FIELD_WEIGHTS[field]);
  }

  for (const tag of song.tags) {
    const quality = matchQuality(tag, token, false);
    if (!quality) continue;

    addMatchedField(matchedFields, "tags");
    bestScore = Math.max(bestScore, quality * FIELD_WEIGHTS.tags);
  }

  return bestScore;
}

function buildSnippet(content: string, tokens: readonly string[]): string | null {
  if (!content || tokens.length === 0) return null;

  const lines = content
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  for (const line of lines) {
    const normalizedLine = normalizeText(line);
    if (tokens.some((token) => normalizedLine.includes(token))) {
      return line.length > 120 ? `${line.slice(0, 117)}...` : line;
    }
  }

  return null;
}

function extractFreeTextTokens(query: string): string[] {
  const tokens: string[] = [];

  let remainder = query.replace(RANGE_PATTERN, " ");
  remainder = remainder.replace(
    FIELD_CLAUSE_PATTERN,
    (_match: string, field: string, rawValue: string) => {
      if (TEXT_FIELDS.has(field.toLowerCase())) {
        tokens.push(...tokenize(rawValue));
      }
      return " ";
    },
  );

  remainder = remainder.replace(BOOLEAN_PATTERN, " ");
  tokens.push(...tokenize(remainder));

  return uniqueTokens(tokens);
}

function isStructuredQuery(query: string): boolean {
  return (
    FIELD_PREFIX_PATTERN.test(query) || BOOLEAN_PATTERN.test(query) || RANGE_PATTERN.test(query)
  );
}

function compareMatches(a: SongSearchMatch, b: SongSearchMatch): number {
  if (a.score !== b.score) return b.score - a.score;

  const titleA = normalizeText(a.song.title);
  const titleB = normalizeText(b.song.title);
  if (titleA !== titleB) return titleA < titleB ? -1 : 1;

  return a.song.id < b.song.id ? -1 : a.song.id > b.song.id ? 1 : 0;
}

function scoreSong(
  song: SearchableSong,
  tokens: readonly string[],
  requireCoverage: boolean,
): SongSearchMatch | null {
  if (tokens.length === 0) {
    return { song, score: 0, matchedFields: [], snippet: null };
  }

  const normalized = normalizeSong(song);
  const matchedFields = new Set<SearchMatchField>();
  let score = 0;
  let matchedTokenCount = 0;
  let significantCount = 0;
  let matchedSignificantCount = 0;

  for (const token of tokens) {
    const optional = tokens.length > 1 && STOPWORDS.has(token);
    if (!optional) significantCount += 1;

    const tokenScore = scoreToken(normalized, token, matchedFields);
    if (tokenScore > 0) {
      matchedTokenCount += 1;
      if (!optional) matchedSignificantCount += 1;
      score += tokenScore;
    }
  }

  if (matchedTokenCount === 0) return null;

  if (requireCoverage) {
    if (significantCount === 0 && tokens.length > 1) return null;

    const requiredMatches =
      significantCount <= 2 ? significantCount : Math.ceil(significantCount * 0.66);
    if (matchedSignificantCount < requiredMatches) return null;

    if (matchedSignificantCount === significantCount) score += 150;
  }

  const phrase = tokens.join(" ");
  if (normalized.title === phrase) {
    score += 1200;
    addMatchedField(matchedFields, "title");
  } else if (normalized.title.startsWith(phrase)) {
    score += 450;
    addMatchedField(matchedFields, "title");
  } else if (normalized.title.includes(phrase)) {
    score += 250;
    addMatchedField(matchedFields, "title");
  }

  if (tokens.length > 1 && tokens.every((token) => normalized.title.includes(token))) {
    score += 300;
    addMatchedField(matchedFields, "title");
  }

  if (normalized.artist === phrase) {
    score += 350;
    addMatchedField(matchedFields, "artist");
  } else if (normalized.artist.includes(phrase)) {
    score += 120;
    addMatchedField(matchedFields, "artist");
  }

  if (normalized.content.includes(phrase)) {
    score += 80;
    addMatchedField(matchedFields, "content");
  }

  const orderedFields: SearchMatchField[] = [
    "title",
    "artist",
    "subtitle",
    "ccli",
    "tags",
    "key",
    "composer",
    "album",
    "lyricist",
    "folder",
    "path",
    "content",
  ];

  return {
    song,
    score,
    matchedFields: orderedFields.filter((field) => matchedFields.has(field)),
    snippet: buildSnippet(song.content, tokens),
  };
}

export function searchSearchableSongs(
  searchableSongs: readonly SearchableSong[],
  rawQuery: string,
): SongSearchResult {
  const query = rawQuery.trim();
  if (!query) {
    return { matches: [], hasFreeText: false, tokens: [] };
  }

  const tokens = extractFreeTextTokens(query);
  const structured = isStructuredQuery(query);
  let candidates: readonly SearchableSong[];

  if (structured) {
    try {
      candidates = liqeFilter(liqeParse(query), searchableSongs) as SearchableSong[];
    } catch {
      candidates = searchableSongs.filter((song) => {
        const normalized = normalizeSong(song);
        return tokens.length > 0
          ? tokens.every((token) =>
              fieldEntries(normalized).some(([, value]) => value.includes(token)),
            )
          : false;
      });
    }
  } else {
    candidates = searchableSongs;
  }

  const matches: SongSearchMatch[] = [];
  for (const song of candidates) {
    const match = scoreSong(song, tokens, !structured);
    if (match) matches.push(match);
  }

  matches.sort(compareMatches);

  return {
    matches,
    hasFreeText: tokens.length > 0,
    tokens,
  };
}

export function countMatchingSongs(
  searchableSongs: readonly SearchableSong[],
  rawQuery: string,
): number {
  if (!rawQuery.trim()) return searchableSongs.length;
  return searchSearchableSongs(searchableSongs, rawQuery).matches.length;
}
