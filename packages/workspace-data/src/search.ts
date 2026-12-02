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
