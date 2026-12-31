// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildSongPath,
  parseSongModeOverride,
  resolveInitialSongLayout,
} from "../../src/lib/songOpenMode";

test("parses explicit edit and view mode query overrides", () => {
  assert.equal(parseSongModeOverride("?mode=edit"), "edit");
  assert.equal(parseSongModeOverride("?mode=view"), "view");
  assert.equal(parseSongModeOverride("?foo=1&mode=view"), "view");
  assert.equal(parseSongModeOverride("?mode=present"), null);
  assert.equal(parseSongModeOverride(""), null);
});

test("builds song paths with an optional mode override", () => {
  assert.equal(buildSongPath("/demo", "song-1"), "/demo/songs/song-1");
  assert.equal(buildSongPath("/demo", "song-1", "edit"), "/demo/songs/song-1?mode=edit");
});

test("view preference opens the read-only preview on top of any editor layout", () => {
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "split",
      openMode: "view",
      override: null,
      narrowViewport: false,
    }),
    "preview",
  );
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "editor",
      openMode: "view",
      override: null,
      narrowViewport: false,
    }),
    "preview",
  );
});

test("edit preference preserves the existing editor layout behavior", () => {
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "split",
      openMode: "edit",
      override: null,
      narrowViewport: false,
    }),
    "split",
  );
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "split",
      openMode: "edit",
      override: null,
      narrowViewport: true,
    }),
    "editor",
  );
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "editor",
      openMode: "edit",
      override: null,
      narrowViewport: false,
    }),
    "editor",
  );
});

test("explicit mode overrides beat the saved preference", () => {
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "split",
      openMode: "view",
      override: "edit",
      narrowViewport: false,
    }),
    "split",
  );
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: true,
      preferredLayout: "preview",
      openMode: "edit",
      override: "view",
      narrowViewport: false,
    }),
    "preview",
  );
});

test("read-only users always resolve to preview", () => {
  assert.equal(
    resolveInitialSongLayout({
      canUpdate: false,
      preferredLayout: "editor",
      openMode: "edit",
      override: "edit",
      narrowViewport: false,
    }),
    "preview",
  );
});
