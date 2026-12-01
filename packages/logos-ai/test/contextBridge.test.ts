/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  AI_LIBRARY_CHANGED_EVENT,
  AI_NAVIGATE_EVENT,
  AI_PRINT_EVENT,
  AI_SETTINGS_CHANGED_EVENT,
  aiContextBridge,
  dispatchAiNavigate,
  dispatchAiPrint,
  dispatchAiSettingsChanged,
  dispatchLibraryChanged,
} from "../src/core/bridge/contextBridge.ts";

function installWindowCapture() {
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
  return events;
}

afterEach(() => {
  aiContextBridge.setSong(null);
  aiContextBridge.setService(null);
  aiContextBridge.setExplorer(null);
  Reflect.deleteProperty(globalThis, "window");
});

describe("aiContextBridge", () => {
  it("stores and clears each editor snapshot", () => {
    const song = {
      songId: "s1",
      title: "T",
      content: "c",
      folderId: null,
      artist: "A",
    };
    const service = {
      serviceId: "svc1",
      title: "Sunday",
      elements: [{ id: "e1", type: "song" }],
    };
    const explorer = { folderId: "f1", selectedSongIds: ["s1"] };

    aiContextBridge.setSong(song);
    aiContextBridge.setService(service);
    aiContextBridge.setExplorer(explorer);
    assert.equal(aiContextBridge.getSong(), song);
    assert.equal(aiContextBridge.getService(), service);
    assert.equal(aiContextBridge.getExplorer(), explorer);

    aiContextBridge.setSong(null);
    aiContextBridge.setService(null);
    aiContextBridge.setExplorer(null);
    assert.equal(aiContextBridge.getSong(), null);
    assert.equal(aiContextBridge.getService(), null);
    assert.equal(aiContextBridge.getExplorer(), null);
  });

  it("notifies every subscriber on any change and stops after unsubscribe", () => {
    let first = 0;
    let second = 0;
    const offFirst = aiContextBridge.subscribe(() => first++);
    const offSecond = aiContextBridge.subscribe(() => second++);

    aiContextBridge.setSong(null);
    aiContextBridge.setService(null);
    aiContextBridge.setExplorer(null);
    assert.equal(first, 3);
    assert.equal(second, 3);

    offFirst();
    offFirst();
    aiContextBridge.setSong(null);
    assert.equal(first, 3);
    assert.equal(second, 4);
    offSecond();
  });
});

describe("bridge event dispatchers", () => {
  it("dispatch settings and library events", () => {
    const events = installWindowCapture();
    dispatchAiSettingsChanged();
    dispatchLibraryChanged();
    dispatchLibraryChanged({ action: "songs_save", id: "s1" });
    assert.deepEqual(events, [
      { type: AI_SETTINGS_CHANGED_EVENT, detail: null },
      { type: AI_LIBRARY_CHANGED_EVENT, detail: {} },
      { type: AI_LIBRARY_CHANGED_EVENT, detail: { action: "songs_save", id: "s1" } },
    ]);
  });

  it("dispatch navigate and print details verbatim", () => {
    const events = installWindowCapture();
    dispatchAiNavigate({ kind: "song", id: null, route: "/songs", reason: "go" });
    dispatchAiPrint({ kind: "service", ids: ["a"], title: "Set", options: { copies: 2 } });
    assert.deepEqual(events, [
      {
        type: AI_NAVIGATE_EVENT,
        detail: { kind: "song", id: null, route: "/songs", reason: "go" },
      },
      {
        type: AI_PRINT_EVENT,
        detail: { kind: "service", ids: ["a"], title: "Set", options: { copies: 2 } },
      },
    ]);
  });
});
