/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { AI_LIBRARY_CHANGED_EVENT } from "../src/core/bridge/contextBridge.ts";
import {
  maybeSyncLibrary,
  shouldSyncLibraryAfterTool,
} from "../src/core/bridge/librarySync.ts";

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("shouldSyncLibraryAfterTool", () => {
  it("knows mutating tools by name, including dotted MCP names", () => {
    for (const name of [
      "folders_create",
      "folders_update",
      "folders_create_many",
      "collections_add_songs",
      "songs_save",
      "songs_move",
      "services_save",
      "agenda_update",
      "trash_restore",
      "studio_sync",
      "songs.save",
      "folders.update",
    ]) {
      assert.equal(shouldSyncLibraryAfterTool(name), true, name);
    }
  });

  it("ignores read-only and unknown tools", () => {
    for (const name of ["songs_get", "songs_list", "unknown_tool", ""]) {
      assert.equal(shouldSyncLibraryAfterTool(name), false, name);
      assert.equal(shouldSyncLibraryAfterTool(name, { studioSync: false }), false, name);
    }
  });

  it("honors an explicit studioSync flag in objects and JSON strings", () => {
    assert.equal(shouldSyncLibraryAfterTool("other", { studioSync: true }), true);
    assert.equal(shouldSyncLibraryAfterTool("other", { studioSync: "true" }), false);
    assert.equal(shouldSyncLibraryAfterTool("other", '{"studioSync":true}'), true);
    assert.equal(shouldSyncLibraryAfterTool("other", '{"studioSync": false}'), false);
  });

  it("recognizes studioSync in malformed JSON strings", () => {
    assert.equal(shouldSyncLibraryAfterTool("other", '{"studioSync":true'), true);
    assert.equal(shouldSyncLibraryAfterTool("other", '{"studioSync": true'), true);
    assert.equal(shouldSyncLibraryAfterTool("other", "studioSync: true"), false);
  });

  it("follows text and content envelopes", () => {
    assert.equal(shouldSyncLibraryAfterTool("other", { text: '{"studioSync":true}' }), true);
    assert.equal(
      shouldSyncLibraryAfterTool("other", {
        content: [{ type: "text", text: '{"studioSync":true}' }],
      }),
      true,
    );
    assert.equal(
      shouldSyncLibraryAfterTool("other", { content: [{ type: "image", text: "x" }] }),
      false,
    );
    assert.equal(shouldSyncLibraryAfterTool("other", { content: [] }), false);
    assert.equal(shouldSyncLibraryAfterTool("other", { text: 5 }), false);
  });

  it("ignores empty and primitive outputs", () => {
    assert.equal(shouldSyncLibraryAfterTool("other", null), false);
    assert.equal(shouldSyncLibraryAfterTool("other", undefined), false);
    assert.equal(shouldSyncLibraryAfterTool("other", 0), false);
    assert.equal(shouldSyncLibraryAfterTool("other", true), false);
  });
});

describe("maybeSyncLibrary", () => {
  it("dispatches a library-changed event with the tool name", () => {
    const events: Array<{ type: string; detail: unknown }> = [];
    Object.defineProperty(globalThis, "window", {
      value: {
        dispatchEvent(ev: Event) {
          events.push({ type: ev.type, detail: (ev as CustomEvent).detail });
          return true;
        },
      },
      writable: true,
      configurable: true,
    });
    maybeSyncLibrary("songs_save", { ok: true });
    assert.deepEqual(events, [
      { type: AI_LIBRARY_CHANGED_EVENT, detail: { action: "songs_save" } },
    ]);
  });

  it("stays quiet for read-only tools", () => {
    const events: unknown[] = [];
    Object.defineProperty(globalThis, "window", {
      value: {
        dispatchEvent(ev: Event) {
          events.push(ev.type);
          return true;
        },
      },
      writable: true,
      configurable: true,
    });
    maybeSyncLibrary("songs_get", undefined);
    assert.deepEqual(events, []);
  });
});
