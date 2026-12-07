import type { Song } from "@hosanna/workspace-data/types";

export interface SongConflict {
  local: Song;
  server: Song;
}

type Listener = (conflicts: SongConflict[]) => void;

const pending = new Map<string, SongConflict>();
const listeners = new Set<Listener>();

export function publishSongConflict(conflict: SongConflict): void {
  pending.set(conflict.server.id, conflict);
  for (const listener of listeners) listener([...pending.values()]);
}

export function subscribeSongConflict(listener: Listener): () => void {
  listeners.add(listener);
  listener([...pending.values()]);
  return () => listeners.delete(listener);
}

export function clearSongConflict(id: string): void {
  if (!pending.delete(id)) return;
  for (const listener of listeners) listener([...pending.values()]);
}
