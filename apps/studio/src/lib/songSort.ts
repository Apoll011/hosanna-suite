import type { Song } from "@hosanna/workspace-data/types";

export type SongSortBy = "relevance" | "title" | "artist" | "updatedAt" | "number";

export interface SongSearchRank {
  score: number;
  index: number;
}

function compareText(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function songNumber(song: Song): number {
  return typeof song.song_number === "number" ? song.song_number : Number.POSITIVE_INFINITY;
}

function compareRelevance(a: Song, b: Song, ranks: Map<string, SongSearchRank>): number {
  const rankA = ranks.get(a.id);
  const rankB = ranks.get(b.id);
  const scoreDiff = (rankB?.score ?? 0) - (rankA?.score ?? 0);
  if (scoreDiff !== 0) return scoreDiff;

  const indexDiff =
    (rankA?.index ?? Number.MAX_SAFE_INTEGER) - (rankB?.index ?? Number.MAX_SAFE_INTEGER);
  if (indexDiff !== 0) return indexDiff;

  const numberDiff = songNumber(a) - songNumber(b);
  if (numberDiff !== 0) return numberDiff;
  return compareText(a.title, b.title);
}

export function sortSongs(
  songs: readonly Song[],
  sortBy: SongSortBy,
  sortOrder: "asc" | "desc",
  ranks?: Map<string, SongSearchRank>,
): Song[] {
  const direction = sortOrder === "asc" ? 1 : -1;

  return [...songs].sort((a, b) => {
    if (sortBy === "relevance") {
      if (ranks) return compareRelevance(a, b, ranks) || compareText(a.title, b.title);
      const numberDiff = songNumber(a) - songNumber(b);
      if (numberDiff !== 0) return numberDiff;
      return compareText(a.title, b.title);
    }

    let primary = 0;
    if (sortBy === "title") primary = compareText(a.title, b.title);
    else if (sortBy === "artist") primary = compareText(a.artist ?? "", b.artist ?? "");
    else if (sortBy === "updatedAt") {
      primary = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    } else if (sortBy === "number") {
      primary = songNumber(a) - songNumber(b);
    }

    if (primary !== 0) return primary * direction;

    if (ranks) {
      const scoreDiff = (ranks.get(b.id)?.score ?? 0) - (ranks.get(a.id)?.score ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
    }

    return compareText(a.title, b.title) || compareText(a.id, b.id);
  });
}
