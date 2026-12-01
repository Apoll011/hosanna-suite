/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  dispatchLogosActions,
  parseToolActions,
  stageProposalActions,
} from "../src/actions/index.ts";
import { runDeferredOffer } from "../src/actions/dispatch.ts";
import type { LogosAction } from "../src/actions/types.ts";
import { createCatalog } from "../src/catalog/create.ts";
import {
  AI_NAVIGATE_EVENT,
  AI_PRINT_EVENT,
} from "../src/core/bridge/contextBridge.ts";
import { maybeDispatchHostActions } from "../src/core/bridge/hostActions.ts";
import { AI_OPEN_APP_EVENT } from "../src/core/bridge/openApp.ts";
import { AUTH_HOST_PROFILE, STUDIO_HOST_PROFILE, thinHostProfile } from "../src/kernel/capabilities.ts";
import { createLogosHost, type LogosHost } from "../src/kernel/host.ts";
import { aiProposals } from "../src/proposals/store.ts";

function stubHost(profile: LogosHost["profile"], slugPrefix = "/acme"): LogosHost {
  return createLogosHost({
    profile,
    catalog: createCatalog({ handlers: {} }),
    chat: {
      getSettings: async () => {
        throw new Error("unused");
      },
      streamChat: async () => {
        throw new Error("unused");
      },
      confirmAction: async () => ({ confirmed: true }),
    },
    t: (k) => k,
    tc: (k) => k,
    language: "en",
    locale: "en-US",
    scope: null,
    slugPrefix,
    canUseAi: true,
    deriveView: () => "general",
  });
}

function installWindowCapture() {
  const events: Array<{ type: string; detail: unknown }> = [];
  Object.defineProperty(globalThis, "window", {
    value: {
      dispatchEvent(ev: Event) {
        events.push({ type: ev.type, detail: (ev as CustomEvent).detail });
        return true;
      },
      addEventListener() {},
      removeEventListener() {},
    },
    writable: true,
    configurable: true,
  });
  return events;
}

const songAction = (artist?: string, subtitle?: string): LogosAction => ({
  type: "propose",
  proposal: {
    kind: "song",
    entityId: "s1",
    payload: { content: "{title: A}", artist },
    title: "Song",
    subtitle,
    source: "songs_propose",
  },
});

const serviceAction = (): LogosAction => ({
  type: "propose",
  proposal: {
    kind: "service",
    entityId: "svc1",
    payload: { elements: [{ id: "e1", type: "song" }], notes: "n" },
    title: "Sunday",
    source: "services_propose",
  },
});

beforeEach(() => aiProposals.resolveAll());

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("stageProposalActions", () => {
  it("stages songs, falling back to the proposal subtitle for artist", () => {
    stageProposalActions([songAction(undefined, "Subtitle Artist")]);
    const [staged] = aiProposals.getAll();
    assert.equal(staged?.kind, "song");
    if (staged?.kind !== "song") return;
    assert.equal(staged.entityId, "s1");
    assert.equal(staged.content, "{title: A}");
    assert.equal(staged.title, "Song");
    assert.equal(staged.artist, "Subtitle Artist");
    assert.equal(staged.source, "songs_propose");
  });

  it("keeps an explicit payload artist over the subtitle", () => {
    stageProposalActions([songAction("Ada", "Other")]);
    const [staged] = aiProposals.getAll();
    assert.equal(staged?.kind === "song" && staged.artist, "Ada");
  });

  it("stages services with name fallback and notes", () => {
    stageProposalActions([
      {
        type: "propose",
        proposal: {
          kind: "service",
          entityId: "svc2",
          payload: { elements: [] },
          title: "From Title",
        },
      },
    ]);
    const [staged] = aiProposals.getAll();
    assert.equal(staged?.kind, "service");
    if (staged?.kind !== "service") return;
    assert.equal(staged.name, "From Title");
    assert.equal(staged.notes, undefined);
    assert.deepEqual(staged.elements, []);
  });

  it("stages an explicit service name and notes", () => {
    stageProposalActions([serviceAction()]);
    const [staged] = aiProposals.getAll();
    assert.equal(staged?.kind === "service" && staged.name, "Sunday");
    assert.equal(staged?.kind === "service" && staged.notes, "n");
  });

  it("ignores non-propose actions", () => {
    stageProposalActions([
      { type: "sync" },
      { type: "navigate", navigate: { kind: "song", id: "s1" } },
      { type: "confirm", confirmation: { action: "delete_song", id: "s1", title: "x" } },
    ]);
    assert.equal(aiProposals.getAll().length, 0);
  });
});

describe("dispatchLogosActions", () => {
  it("stages proposals and skips local navigation on thin hosts", () => {
    const events = installWindowCapture();
    const actions = parseToolActions("songs_propose_edit", {
      proposal: { id: "s1", content: "{title: A}" },
      studioNavigate: true,
      kind: "song",
      id: "s1",
    });
    dispatchLogosActions(actions, stubHost(AUTH_HOST_PROFILE));
    assert.equal(aiProposals.getAll().length, 1);
    assert.deepEqual(events, []);
  });

  it("navigates and prints locally on Studio", () => {
    const events = installWindowCapture();
    const actions = parseToolActions("studio_navigate", {
      studioNavigate: true,
      kind: "song",
      id: "s1",
    });
    actions.push({
      type: "print",
      print: { kind: "song", ids: ["s1"] },
    });
    dispatchLogosActions(actions, stubHost(STUDIO_HOST_PROFILE));
    assert.deepEqual(
      events.map((e) => e.type),
      [AI_NAVIGATE_EVENT, AI_PRINT_EVENT],
    );
    assert.deepEqual(events[0].detail, {
      kind: "song",
      id: "s1",
      route: undefined,
      reason: undefined,
    });
  });

  it("always dispatches explicit openApp, even on thin hosts", () => {
    const events = installWindowCapture();
    dispatchLogosActions(
      [{ type: "openApp", openApp: { app: "studio", path: "/songs", openIn: "same" } }],
      stubHost(AUTH_HOST_PROFILE),
    );
    assert.deepEqual(events, [
      {
        type: AI_OPEN_APP_EVENT,
        detail: { app: "studio", path: "/songs", openIn: "same" },
      },
    ]);
  });

  it("treats sync and unknown action types as no-ops", () => {
    const events = installWindowCapture();
    dispatchLogosActions(
      [
        { type: "sync", reason: "changed" },
        { type: "mystery" } as unknown as LogosAction,
      ],
      stubHost(STUDIO_HOST_PROFILE),
    );
    assert.deepEqual(events, []);
  });
});

describe("runDeferredOffer", () => {
  it("navigates locally on Studio", () => {
    const events = installWindowCapture();
    runDeferredOffer(
      { type: "navigate", navigate: { kind: "song", id: "s1", reason: "pick" } },
      stubHost(STUDIO_HOST_PROFILE),
    );
    assert.deepEqual(events, [
      {
        type: AI_NAVIGATE_EVENT,
        detail: { kind: "song", id: "s1", route: undefined, reason: "pick" },
      },
    ]);
  });

  it("opens planning for services and agenda on thin hosts", () => {
    const events = installWindowCapture();
    const host = stubHost(AUTH_HOST_PROFILE);
    runDeferredOffer({ type: "navigate", navigate: { kind: "service", id: "svc" } }, host);
    runDeferredOffer({ type: "navigate", navigate: { kind: "agenda", id: "a1" } }, host);
    runDeferredOffer({ type: "navigate", navigate: { kind: "services" } }, host);
    assert.deepEqual(
      events.map((e) => e.detail),
      [
        { app: "studio", path: "/acme/services/svc", openIn: "same", reason: "open" },
        { app: "studio", path: "/acme/agenda/a1", openIn: "same", reason: "open" },
        { app: "studio", path: "/acme/services", openIn: "same", reason: "open" },
      ],
    );
    assert.ok(events.every((e) => e.type === AI_OPEN_APP_EVENT));
  });

  it("opens music for songs, routes and unknown kinds", () => {
    const events = installWindowCapture();
    const host = stubHost(AUTH_HOST_PROFILE);
    runDeferredOffer(
      { type: "navigate", navigate: { kind: "song", id: "s1", reason: "go" } },
      host,
    );
    runDeferredOffer({ type: "navigate", navigate: { kind: "route", route: "/folders/f" } }, host);
    runDeferredOffer({ type: "navigate", navigate: { kind: "mystery" } }, host);
    assert.deepEqual(
      events.map((e) => e.detail),
      [
        { app: "studio", path: "/acme/songs/s1", openIn: "same", reason: "go" },
        { app: "studio", path: "/acme/folders/f", openIn: "same", reason: "open" },
        { app: "studio", path: "/acme/", openIn: "same", reason: "open" },
      ],
    );
  });

  it("uses custom owner apps and an empty slug prefix", () => {
    const events = installWindowCapture();
    const host = stubHost(
      thinHostProfile("presenter", {
        capabilities: ["catalog.songs"],
        musicAppId: "music",
        planningAppId: "planner",
      }),
      "",
    );
    runDeferredOffer({ type: "navigate", navigate: { kind: "song", id: "s1" } }, host);
    runDeferredOffer({ type: "navigate", navigate: { kind: "service", id: "svc" } }, host);
    assert.deepEqual(
      events.map((e) => (e.detail as { app: string }).app),
      ["music", "planner"],
    );
    assert.deepEqual(
      events.map((e) => (e.detail as { path: string }).path),
      ["/songs/s1", "/services/svc"],
    );
  });

  it("prints locally on Studio", () => {
    const events = installWindowCapture();
    runDeferredOffer(
      { type: "print", print: { kind: "song", ids: ["s1"], title: "Set" } },
      stubHost(STUDIO_HOST_PROFILE),
    );
    assert.deepEqual(events, [
      {
        type: AI_PRINT_EVENT,
        detail: {
          kind: "song",
          ids: ["s1"],
          title: "Set",
          options: undefined,
          reason: undefined,
        },
      },
    ]);
  });

  it("opens music to print on thin hosts", () => {
    const events = installWindowCapture();
    const host = stubHost(AUTH_HOST_PROFILE);
    runDeferredOffer({ type: "print", print: { kind: "song", ids: ["s1"] } }, host);
    runDeferredOffer(
      { type: "print", print: { kind: "folder", ids: ["f1"], reason: "pdf" } },
      host,
    );
    runDeferredOffer({ type: "print", print: { kind: "mystery", ids: [] } }, host);
    assert.deepEqual(
      events.map((e) => e.detail),
      [
        { app: "studio", path: "/acme/songs/s1", openIn: "same", reason: "print" },
        { app: "studio", path: "/acme/folders/f1", openIn: "same", reason: "pdf" },
        { app: "studio", path: "/acme/songs", openIn: "same", reason: "print" },
      ],
    );
  });
});

describe("maybeDispatchHostActions", () => {
  it("does nothing without a host", () => {
    const events = installWindowCapture();
    maybeDispatchHostActions("studio_navigate", { studioNavigate: true, kind: "song" }, null);
    maybeDispatchHostActions("songs_propose", { proposal: { id: "s1", content: "c" } });
    assert.deepEqual(events, []);
    assert.equal(aiProposals.getAll().length, 0);
  });

  it("dispatches host actions but never stages proposals", () => {
    const events = installWindowCapture();
    maybeDispatchHostActions(
      "songs_propose_edit",
      {
        proposal: { id: "s1", content: "c" },
        studioNavigate: true,
        kind: "song",
        id: "s1",
      },
      stubHost(STUDIO_HOST_PROFILE),
    );
    assert.equal(aiProposals.getAll().length, 0);
    assert.deepEqual(
      events.map((e) => e.type),
      [AI_NAVIGATE_EVENT],
    );
  });

  it("ignores confirmations", () => {
    const events = installWindowCapture();
    maybeDispatchHostActions(
      "songs_delete",
      { confirmation: { action: "delete_song", id: "s1" } },
      stubHost(STUDIO_HOST_PROFILE),
    );
    assert.deepEqual(events, []);
  });
});
