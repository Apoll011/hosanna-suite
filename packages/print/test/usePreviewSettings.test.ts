import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

const SETTINGS_KEY = "chordpro-preview-settings";
const OVERLAYS_KEY = "chordpro-preview-overlays";

type Store = Map<string, string>;
let store: Store;
let failReads = false;
let failWrites = false;
let storageHandler: ((event: { key: string | null; newValue: string | null }) => void) | null =
  null;
let mod: typeof import("../src/usePreviewSettings");

before(async () => {
  store = new Map<string, string>();
  store.set(SETTINGS_KEY, JSON.stringify({ fontSize: 18, showChords: false }));

  const localStorageStub = {
    getItem(key: string) {
      if (failReads) throw new Error("denied");
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (failWrites) throw new Error("quota");
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: localStorageStub,
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      addEventListener: (type: string, handler: typeof storageHandler) => {
        if (type === "storage") storageHandler = handler;
      },
    },
  });

  mod = await import("../src/usePreviewSettings");
});

describe("song pitch overlays", () => {
  it("starts empty and persists overlays per song", () => {
    assert.deepEqual(mod.loadAllSongPitchOverlays(), {});
    assert.equal(mod.loadSongPitchOverlay("missing"), null);

    mod.saveSongPitchOverlay("song-1", { transposeVal: 2, capoVal: 1 });
    assert.deepEqual(mod.loadSongPitchOverlay("song-1"), { transposeVal: 2, capoVal: 1 });

    mod.saveSongPitchOverlay("song-2", { transposeVal: -1, capoVal: 0 });
    assert.deepEqual(mod.loadAllSongPitchOverlays(), {
      "song-1": { transposeVal: 2, capoVal: 1 },
      "song-2": { transposeVal: -1, capoVal: 0 },
    });

    mod.clearSongPitchOverlay("song-1");
    assert.equal(mod.loadSongPitchOverlay("song-1"), null);
    assert.deepEqual(mod.loadAllSongPitchOverlays(), {
      "song-2": { transposeVal: -1, capoVal: 0 },
    });
  });

  it("keeps pitch, font size, and instrument overlays scoped to one song", () => {
    mod.saveSongPreviewOverlay("song-3", {
      transposeVal: 3,
      capoVal: 2,
      fontSize: 22,
      instrument: "piano",
    });

    assert.deepEqual(mod.loadSongPreviewOverlay("song-3"), {
      transposeVal: 3,
      capoVal: 2,
      fontSize: 22,
      instrument: "piano",
    });
    assert.deepEqual(mod.loadSongPitchOverlay("song-3"), {
      transposeVal: 3,
      capoVal: 2,
    });

    mod.saveSongPitchOverlay("song-3", { transposeVal: 4, capoVal: 1 });
    assert.deepEqual(mod.loadSongPreviewOverlay("song-3"), {
      transposeVal: 4,
      capoVal: 1,
      fontSize: 22,
      instrument: "piano",
    });
  });

  it("persists a selected version without overriding ChordPro pitch defaults", () => {
    mod.saveSongVariantOverlay("song-version", "acoustic");

    assert.equal(mod.loadSongPreviewOverlay("song-version")?.variantId, "acoustic");
    assert.equal(mod.loadSongPitchOverlay("song-version"), null);

    mod.saveSongPreviewOverlay("song-version", {
      transposeVal: 3,
      capoVal: 1,
      fontSize: 20,
      instrument: "piano",
    });
    mod.clearSongPitchOverlay("song-version");
    assert.deepEqual(mod.loadSongPreviewOverlay("song-version"), { variantId: "acoustic" });
  });

  it("survives unreadable, malformed, and unwritable storage", () => {
    store.set(OVERLAYS_KEY, "{not json");
    assert.deepEqual(mod.loadAllSongPitchOverlays(), {});

    failReads = true;
    assert.deepEqual(mod.loadAllSongPitchOverlays(), {});
    assert.equal(mod.loadSongPitchOverlay("song-2"), null);
    mod.saveSongPitchOverlay("song-3", { transposeVal: 0, capoVal: 0 });
    mod.clearSongPitchOverlay("song-2");
    failReads = false;

    failWrites = true;
    assert.doesNotThrow(() => mod.saveSongPitchOverlay("song-4", { transposeVal: 1, capoVal: 1 }));
    assert.doesNotThrow(() => mod.clearSongPitchOverlay("song-2"));
    failWrites = false;
  });
});

describe("cross-tab settings", () => {
  it("registers a storage listener that ignores unrelated keys", () => {
    assert.equal(typeof storageHandler, "function");
    assert.doesNotThrow(() =>
      storageHandler!({ key: "something-else", newValue: JSON.stringify({ fontSize: 9 }) }),
    );
    assert.doesNotThrow(() => storageHandler!({ key: SETTINGS_KEY, newValue: null }));
  });

  it("accepts valid updates and ignores malformed payloads", () => {
    assert.doesNotThrow(() =>
      storageHandler!({ key: SETTINGS_KEY, newValue: JSON.stringify({ fontSize: 22 }) }),
    );
    assert.doesNotThrow(() => storageHandler!({ key: SETTINGS_KEY, newValue: "{bad" }));
  });
});
