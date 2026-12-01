/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractDestructiveConfirmation,
  extractHostUiOffer,
  extractServiceProposal,
  extractSongProposal,
} from "../src/proposals/parse.ts";

describe("extractSongProposal edge cases", () => {
  it("unwraps text envelopes and leaves optional fields undefined", () => {
    assert.deepEqual(
      extractSongProposal({
        text: JSON.stringify({ proposal: { content: "{title: A}" } }),
      }),
      {
        id: undefined,
        content: "{title: A}",
        title: undefined,
        artist: undefined,
        diffPreview: undefined,
      },
    );
  });

  it("drops non-string metadata and diff previews", () => {
    assert.deepEqual(
      extractSongProposal({
        proposal: { id: 5, content: "c", title: 7, artist: false },
        diff: { preview: 3 },
      }),
      {
        id: undefined,
        content: "c",
        title: undefined,
        artist: undefined,
        diffPreview: undefined,
      },
    );
  });

  it("rejects unusable content", () => {
    assert.equal(extractSongProposal(null), null);
    assert.equal(extractSongProposal(undefined), null);
    assert.equal(extractSongProposal([1]), null);
    assert.equal(extractSongProposal({ proposal: { content: "" } }), null);
    assert.equal(extractSongProposal({ proposal: { content: null } }), null);
  });
});

describe("extractServiceProposal edge cases", () => {
  it("unwraps text envelopes", () => {
    assert.deepEqual(
      extractServiceProposal({
        text: JSON.stringify({ proposal: { elements: [{ id: "e1" }] } }),
      }),
      {
        serviceId: undefined,
        name: undefined,
        notes: undefined,
        elements: [{ id: "e1" }],
      },
    );
  });

  it("drops non-string metadata and non-string ids", () => {
    assert.deepEqual(
      extractServiceProposal({
        proposal: { id: 1, name: 2, notes: 3, elements: [] },
      }),
      {
        serviceId: undefined,
        name: undefined,
        notes: undefined,
        elements: [],
      },
    );
  });

  it("rejects invalid payloads", () => {
    assert.equal(extractServiceProposal(null), null);
    assert.equal(extractServiceProposal("bad"), null);
    assert.equal(extractServiceProposal({ proposal: { elements: "x" } }), null);
  });
});

describe("extractHostUiOffer edge cases", () => {
  it("prefers a navigate offer when both are present", () => {
    assert.deepEqual(
      extractHostUiOffer({
        studioPrint: true,
        kind: "song",
        ids: ["a"],
        studioNavigate: true,
        id: "a",
      }),
      {
        type: "navigate",
        kind: "song",
        id: "a",
        route: undefined,
        reason: undefined,
      },
    );
  });

  it("returns print offers with a title and reason", () => {
    assert.deepEqual(
      extractHostUiOffer({
        hostPrint: true,
        kind: "service",
        ids: ["svc"],
        title: "Set",
        reason: "print",
      }),
      {
        type: "print",
        kind: "service",
        ids: ["svc"],
        title: "Set",
        reason: "print",
      },
    );
  });

  it("returns null without a navigate or print directive", () => {
    assert.equal(extractHostUiOffer({}), null);
    assert.equal(extractHostUiOffer(null), null);
    assert.equal(extractHostUiOffer({ studioPrint: true, kind: "song", ids: [] }), null);
  });
});

describe("extractDestructiveConfirmation edge cases", () => {
  it("parses delete_songs folder actions", () => {
    assert.deepEqual(
      extractDestructiveConfirmation({
        confirmation: {
          action: "delete_folder",
          id: "f1",
          title: "Folder",
          folderAction: "delete_songs",
        },
      }),
      {
        action: "delete_folder",
        id: "f1",
        title: "Folder",
        detail: undefined,
        folderAction: "delete_songs",
      },
    );
  });

  it("ignores unknown folder actions and non-string details", () => {
    assert.deepEqual(
      extractDestructiveConfirmation({
        confirmation: {
          action: "delete_collection",
          id: "c1",
          title: 5,
          detail: 6,
          folderAction: "trash",
        },
      }),
      {
        action: "delete_collection",
        id: "c1",
        title: "c1",
        detail: undefined,
        folderAction: undefined,
      },
    );
  });

  it("unwraps text envelopes", () => {
    const body = JSON.stringify({
      confirmation: { action: "delete_agenda", id: "a1", title: "Agenda" },
    });
    assert.equal(extractDestructiveConfirmation({ text: body })?.id, "a1");
  });
});
