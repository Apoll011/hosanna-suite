/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type SongSaveState = "saved" | "dirty" | "saving" | "failed";

export interface SongSaveResult {
  updatedAt?: string;
}

export interface SongSaveQueueOptions {
  persist: (songId: string, content: string) => Promise<SongSaveResult | void>;
  onStateChange?: (state: SongSaveState) => void;
  onSaved?: (songId: string, updatedAt?: string) => void;
  onFailed?: (songId: string, error: unknown) => void;
}

export class SongSaveQueue {
  private songId: string | null = null;
  private content = "";
  private version = 0;
  private dirty = false;
  private state: SongSaveState = "saved";
  private appliedUpdatedAt: string | null = null;
  private readonly activeSaves = new Map<string, Promise<boolean>>();

  constructor(private readonly options: SongSaveQueueOptions) {}

  getSongId(): string | null {
    return this.songId;
  }

  getContent(): string {
    return this.content;
  }

  getState(): SongSaveState {
    return this.state;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  private setState(next: SongSaveState): void {
    if (this.state === next) return;
    this.state = next;
    this.options.onStateChange?.(next);
  }

  bindSong(songId: string | null, content: string, updatedAt?: string): void {
    this.songId = songId;
    this.content = content;
    this.version += 1;
    this.dirty = false;
    this.appliedUpdatedAt = updatedAt ?? null;
    this.setState("saved");
  }

  edit(content: string): void {
    if (content === this.content) return;
    this.content = content;
    this.version += 1;
    this.dirty = true;
    this.setState("dirty");
  }

  applyRemote(songId: string, content: string, updatedAt?: string): boolean {
    if (songId !== this.songId) return false;
    if (this.dirty || this.state === "saving" || this.activeSaves.has(songId)) return false;
    if (!updatedAt || updatedAt === this.appliedUpdatedAt) return false;
    this.appliedUpdatedAt = updatedAt;
    this.content = content;
    this.version += 1;
    this.setState("saved");
    return true;
  }

  waitForSong(songId: string): Promise<void> {
    const active = this.activeSaves.get(songId);
    if (!active) return Promise.resolve();
    return active.then(
      () => undefined,
      () => undefined,
    );
  }

  save(): Promise<boolean> {
    const songId = this.songId;
    if (!songId) return Promise.resolve(false);

    const existing = this.activeSaves.get(songId);
    if (existing) return existing;

    this.setState("saving");

    const run = this.runSave(songId);
    this.activeSaves.set(songId, run);
    const cleanup = () => {
      if (this.activeSaves.get(songId) === run) this.activeSaves.delete(songId);
    };
    void run.then(cleanup, cleanup);
    return run;
  }

  private async runSave(songId: string): Promise<boolean> {
    for (;;) {
      this.setState("saving");
      const snapshot = this.content;
      const version = this.version;

      let result: SongSaveResult | void;
      try {
        result = await this.options.persist(songId, snapshot);
      } catch (error) {
        if (this.songId === songId) {
          this.dirty = true;
          this.setState("failed");
          this.options.onFailed?.(songId, error);
        }
        return false;
      }

      if (this.songId !== songId) return true;

      if (this.version === version) {
        this.dirty = false;
        if (result?.updatedAt) this.appliedUpdatedAt = result.updatedAt;
        this.setState("saved");
        this.options.onSaved?.(songId, result?.updatedAt);
        return true;
      }

      this.dirty = true;
      this.setState("dirty");
    }
  }

  flush(): Promise<boolean> {
    if (!this.dirty) return Promise.resolve(false);
    return this.save();
  }
}
