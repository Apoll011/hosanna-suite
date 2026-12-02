/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { asDeferredOffer, parseToolActions, unwrapToolJson } from "../src/actions/parse.ts";
import type { LogosAction } from "../src/actions/types.ts";

function proposalOf(actions: LogosAction[]) {
  const action = actions.find((a) => a.type === "propose");
  return action && action.type === "propose" ? action.proposal : null;
}

function navigateOf(actions: LogosAction[]) {
  const action = actions.find((a) => a.type === "navigate");
  return action && action.type === "navigate" ? action.navigate : null;
}

function printOf(actions: LogosAction[]) {
  const action = actions.find((a) => a.type === "print");
  return action && action.type === "print" ? action.print : null;
}

function confirmOf(actions: LogosAction[]) {
  const action = actions.find((a) => a.type === "confirm");
  return action && action.type === "confirm" ? action.confirmation : null;
}

describe("unwrapToolJson", () => {
  it("returns null for values that cannot be a JSON object", () => {
    assert.equal(unwrapToolJson(null), null);
    assert.equal(unwrapToolJson(undefined), null);
    assert.equal(unwrapToolJson(7), null);
    assert.equal(unwrapToolJson(["a"]), null);
    assert.equal(unwrapToolJson("not json"), null);
    assert.equal(unwrapToolJson("[1,2]"), null);
    assert.equal(unwrapToolJson('"text"'), null);
  });

  it("accepts objects and JSON object strings", () => {
    assert.deepEqual(unwrapToolJson({ a: 1 }), { a: 1 });
    assert.deepEqual(unwrapToolJson('{"a":1}'), { a: 1 });
  });

  it("unwraps nested text envelopes and falls back to the envelope itself", () => {
    assert.deepEqual(unwrapToolJson({ text: '{"a":1}' }), { a: 1 });
    assert.deepEqual(unwrapToolJson({ text: { a: 1 } }), { text: { a: 1 } });
    assert.deepEqual(unwrapToolJson({ text: '{"inner":{"deep":true}}' }), {
      inner: { deep: true },
    });
    assert.deepEqual(unwrapToolJson({ text: "plain words" }), { text: "plain words" });
  });

  it("joins text content parts before parsing", () => {
    assert.deepEqual(
      unwrapToolJson({
        content: [
          { type: "text", text: '{"a":' },
          { type: "image", text: "ignored" },
          { type: "text", text: "1}" },
        ],
      }),
      { a: 1 },
    );
  });

  it("falls back to the raw object when content has no usable text", () => {
    const empty = { content: [] };
    assert.deepEqual(unwrapToolJson(empty), empty);
    const nonText = { content: [{ type: "image", text: "x" }] };
    assert.deepEqual(unwrapToolJson(nonText), nonText);
  });

  it("unwraps a text envelope that itself contains a content envelope", () => {
    const inner = JSON.stringify({ content: [{ type: "text", text: '{"ok":true}' }] });
    assert.deepEqual(unwrapToolJson({ text: JSON.stringify({ text: inner }) }), { ok: true });
  });
});

describe("parseToolActions proposals", () => {
  it("returns no actions for unusable output", () => {
    assert.deepEqual(parseToolActions("songs_get", null), []);
    assert.deepEqual(parseToolActions("songs_get", "not-json"), []);
    assert.deepEqual(parseToolActions("songs_get", [1, 2]), []);
  });

  it("parses a song proposal from an envelope and fills defaults", () => {
    const actions = parseToolActions(
      "songs_propose_edit",
      {
        content: [{ type: "text", text: JSON.stringify({ proposal: { content: "{title: A}" } }) }],
      },
      { songId: "page-song", title: "Page Title" },
    );
    assert.deepEqual(proposalOf(actions), {
      kind: "song",
      entityId: "page-song",
      payload: { content: "{title: A}", artist: undefined },
      title: "Page Title",
      subtitle: undefined,
      source: "songs_propose_edit",
    });
  });

  it("prefers the proposal id and carries title plus artist", () => {
    const actions = parseToolActions("songs_propose_fix", {
      proposal: { id: "s1", content: "c", artist: "Ada", title: "Song" },
    });
    const proposal = proposalOf(actions);
    assert.equal(proposal?.entityId, "s1");
    assert.equal(proposal?.title, "Song");
    assert.equal(proposal?.subtitle, "Ada");
    assert.deepEqual(proposal?.payload, { content: "c", artist: "Ada" });
  });

  it("skips a song proposal with no id anywhere", () => {
    assert.deepEqual(parseToolActions("songs_propose", { proposal: { content: "c" } }), []);
  });

  it("parses a service proposal with page fallback", () => {
    const actions = parseToolActions(
      "services_propose_edit",
      { proposal: { name: "Sunday", notes: "n", elements: [{ id: "e1" }] } },
      { serviceId: "svc-page" },
    );
    assert.deepEqual(proposalOf(actions), {
      kind: "service",
      entityId: "svc-page",
      payload: { elements: [{ id: "e1" }], name: "Sunday", notes: "n" },
      title: "Sunday",
      subtitle: undefined,
      source: "services_propose_edit",
    });
  });

  it("stages only the first matching resource when output has both", () => {
    const actions = parseToolActions(
      "weird_tool",
      {
        proposal: { content: "song content", elements: [{ id: "e1" }] },
      },
      { songId: "song-page", serviceId: "svc-page" },
    );
    assert.equal(actions.filter((a) => a.type === "propose").length, 1);
    assert.equal(proposalOf(actions)?.kind, "song");
  });

  it("ignores proposals whose content is the wrong type", () => {
    assert.deepEqual(parseToolActions("songs_propose", { proposal: { content: 5 } }), []);
    assert.deepEqual(parseToolActions("services_propose", { proposal: { elements: "x" } }), []);
  });
});

describe("parseToolActions confirmations", () => {
  it("accepts every destructive action and keeps details", () => {
    for (const action of [
      "delete_song",
      "delete_service",
      "delete_folder",
      "delete_collection",
      "delete_agenda",
    ]) {
      const confirm = confirmOf(
        parseToolActions("x", { confirmation: { action, id: "1", title: "T", detail: "d" } }),
      );
      assert.deepEqual(confirm, {
        action,
        id: "1",
        title: "T",
        detail: "d",
        folderAction: undefined,
      });
    }
  });

  it("falls back to the id for a blank title and normalizes folderAction", () => {
    const confirm = confirmOf(
      parseToolActions("x", {
        confirmation: {
          action: "delete_folder",
          id: "f1",
          title: "   ",
          folderAction: "delete_songs",
        },
      }),
    );
    assert.equal(confirm?.title, "f1");
    assert.equal(confirm?.folderAction, "delete_songs");

    const invalid = confirmOf(
      parseToolActions("x", {
        confirmation: { action: "delete_folder", id: "f1", folderAction: "archive" },
      }),
    );
    assert.equal(invalid?.folderAction, undefined);
  });

  it("rejects malformed confirmations", () => {
    assert.equal(confirmOf(parseToolActions("x", { confirmation: null })), null);
    assert.equal(confirmOf(parseToolActions("x", { confirmation: { id: "1" } })), null);
    assert.equal(
      confirmOf(parseToolActions("x", { confirmation: { action: "delete_song" } })),
      null,
    );
    assert.equal(confirmOf(parseToolActions("x", {})), null);
  });
});

describe("parseToolActions host directives", () => {
  it("parses studio and host navigate directives", () => {
    for (const flag of ["studioNavigate", "hostNavigate"] as const) {
      assert.deepEqual(
        navigateOf(parseToolActions("studio_navigate", { [flag]: true, kind: "song", id: "s1" })),
        { kind: "song", id: "s1", route: undefined, reason: undefined },
      );
    }
  });

  it("defaults a missing navigate id to null and drops non-string fields", () => {
    assert.deepEqual(
      navigateOf(
        parseToolActions("studio_navigate", {
          studioNavigate: true,
          kind: "songs",
          id: 42,
          route: 5,
          reason: { why: "x" },
        }),
      ),
      { kind: "songs", id: 42, route: undefined, reason: undefined },
    );
  });

  it("requires a string kind for navigate", () => {
    assert.equal(navigateOf(parseToolActions("x", { studioNavigate: true })), null);
    assert.equal(navigateOf(parseToolActions("x", { studioNavigate: true, kind: 1 })), null);
    assert.equal(navigateOf(parseToolActions("x", { studioNavigate: false, kind: "song" })), null);
  });

  it("parses print directives and filters non-string ids", () => {
    assert.deepEqual(
      printOf(
        parseToolActions("studio_generate_pdf", {
          studioPrint: true,
          kind: "song",
          ids: ["a", 2, null, "b"],
          title: "Set",
          reason: "print it",
          options: { copies: 2 },
        }),
      ),
      {
        kind: "song",
        ids: ["a", "b"],
        title: "Set",
        reason: "print it",
        options: { copies: 2 },
      },
    );
  });

  it("skips print when ids are missing, empty or all invalid", () => {
    assert.equal(printOf(parseToolActions("x", { studioPrint: true, kind: "song" })), null);
    assert.equal(printOf(parseToolActions("x", { hostPrint: true, kind: "song", ids: [] })), null);
    assert.equal(
      printOf(parseToolActions("x", { studioPrint: true, kind: "song", ids: [1, 2] })),
      null,
    );
  });

  it("accepts only object options and string kinds", () => {
    const print = printOf(
      parseToolActions("x", {
        hostPrint: true,
        kind: "service",
        ids: ["s"],
        options: ["oops"],
      }),
    );
    assert.deepEqual(print?.options, ["oops"]);

    assert.equal(printOf(parseToolActions("x", { studioPrint: true, kind: 3, ids: ["a"] })), null);
    assert.equal(
      printOf(parseToolActions("x", { studioPrint: true, kind: "song", ids: ["a"], options: "x" }))
        ?.options,
      undefined,
    );
  });

  it("parses sync and openApp directives", () => {
    assert.deepEqual(
      parseToolActions("x", { studioSync: true, reason: "changed" }).filter(
        (a) => a.type === "sync",
      ),
      [{ type: "sync", reason: "changed" }],
    );

    const open = parseToolActions("x", {
      openApp: true,
      app: "studio",
      path: "/songs",
      openIn: "new",
      reason: "review",
    }).find((a) => a.type === "openApp");
    assert.deepEqual(open, {
      type: "openApp",
      openApp: { app: "studio", path: "/songs", openIn: "new", reason: "review" },
    });
  });

  it("defaults openApp path and openIn", () => {
    const open = parseToolActions("x", { openApp: true, app: "auth" }).find(
      (a) => a.type === "openApp",
    );
    assert.deepEqual(open, {
      type: "openApp",
      openApp: { app: "auth", path: "/", openIn: "same", reason: undefined },
    });
    assert.equal(
      parseToolActions("x", { openApp: true }).some((a) => a.type === "openApp"),
      false,
    );
    assert.equal(
      parseToolActions("x", { openApp: true, app: 7 }).some((a) => a.type === "openApp"),
      false,
    );
  });

  it("keeps directives in a stable order", () => {
    const actions = parseToolActions(
      "everything",
      {
        proposal: { id: "s1", content: "c" },
        confirmation: { action: "delete_song", id: "s1" },
        studioNavigate: true,
        kind: "song",
        id: "s1",
        studioPrint: true,
        ids: ["s1"],
        studioSync: true,
        openApp: true,
        app: "studio",
      },
      {},
    );
    assert.deepEqual(
      actions.map((a) => a.type),
      ["propose", "confirm", "navigate", "print", "sync", "openApp"],
    );
  });
});

describe("asDeferredOffer", () => {
  it("only exposes navigate and print actions", () => {
    const actions = parseToolActions("everything", {
      proposal: { id: "s1", content: "c" },
      confirmation: { action: "delete_song", id: "s1" },
      studioNavigate: true,
      kind: "song",
      id: "s1",
      studioPrint: true,
      ids: ["s1"],
      studioSync: true,
      openApp: true,
      app: "studio",
    });
    const offers = actions.map(asDeferredOffer).filter((o) => o !== null);
    assert.deepEqual(
      offers.map((o) => o.type),
      ["navigate", "print"],
    );
  });
});
