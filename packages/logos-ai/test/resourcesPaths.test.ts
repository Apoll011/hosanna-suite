/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  libraryPathForNavigate,
  libraryPathForPrint,
  servicePath,
  songPath,
} from "../src/resources/paths.ts";
import { studioPathForNavigate, studioPathForPrint } from "../src/core/bridge/studioPaths.ts";

describe("songPath and servicePath", () => {
  it("handles missing and falsy ids", () => {
    assert.equal(songPath(null), "/songs");
    assert.equal(songPath(""), "/songs");
    assert.equal(songPath(null, "/acme"), "/acme/songs");
    assert.equal(servicePath(null), "/services");
    assert.equal(servicePath(undefined), "/services");
  });

  it("normalizes the slug prefix", () => {
    assert.equal(songPath("s1", "/acme/"), "/acme/songs/s1");
    assert.equal(songPath("s1", "/acme///"), "/acme/songs/s1");
    assert.equal(songPath("s1", "/"), "/songs/s1");
    assert.equal(songPath("s1"), "/songs/s1");
  });

  it("does not encode ids and keeps a slug without a leading slash as-is", () => {
    assert.equal(songPath("a b/c", "/acme"), "/acme/songs/a b/c");
    assert.equal(songPath("s1", "acme"), "acme/songs/s1");
  });
});

describe("libraryPathForNavigate edge cases", () => {
  it("trims ids and treats blank ids as list paths", () => {
    assert.equal(libraryPathForNavigate({ kind: "song", id: "  s1  " }, "/acme"), "/acme/songs/s1");
    assert.equal(libraryPathForNavigate({ kind: "song", id: "   " }, "/acme"), "/acme/songs");
    assert.equal(libraryPathForNavigate({ kind: "service", id: null }, "/acme"), "/acme/services");
  });

  it("maps folder, collection, agenda and settings kinds", () => {
    assert.equal(libraryPathForNavigate({ kind: "folder", id: "f1" }, "/acme"), "/acme/folders/f1");
    assert.equal(
      libraryPathForNavigate({ kind: "collection", id: "c1" }, "/acme"),
      "/acme/collections/c1",
    );
    assert.equal(libraryPathForNavigate({ kind: "agenda", id: "a1" }, "/acme"), "/acme/agenda/a1");
    assert.equal(libraryPathForNavigate({ kind: "folders" }, "/acme"), "/acme/folders");
    assert.equal(libraryPathForNavigate({ kind: "collections" }, "/acme"), "/acme/collections");
    assert.equal(libraryPathForNavigate({ kind: "teams" }, "/acme"), "/acme/teams");
    assert.equal(libraryPathForNavigate({ kind: "settings" }, "/acme"), "/acme/settings");
  });

  it("handles route kinds with and without values", () => {
    assert.equal(
      libraryPathForNavigate({ kind: "route", route: "custom/path" }, "/acme"),
      "/acme/custom/path",
    );
    assert.equal(
      libraryPathForNavigate({ kind: "route", route: "/custom" }, "/acme"),
      "/acme/custom",
    );
    assert.equal(libraryPathForNavigate({ kind: "route", route: "" }, "/acme"), "/acme/");
    assert.equal(libraryPathForNavigate({ kind: "route" }, "/acme"), "/acme/");
  });

  it("does not double-prefix a path that already starts with the slug", () => {
    assert.equal(
      libraryPathForNavigate({ kind: "route", route: "/acme/folders/f1" }, "/acme"),
      "/acme/folders/f1",
    );
  });

  it("falls back to the org root for unknown kinds", () => {
    assert.equal(libraryPathForNavigate({ kind: "mystery" }, "/acme"), "/acme/");
    assert.equal(libraryPathForNavigate({ kind: "" }, ""), "/");
  });
});

describe("libraryPathForPrint edge cases", () => {
  it("uses the first id and falls back to list paths", () => {
    assert.equal(libraryPathForPrint({ kind: "song" }, "/acme"), "/acme/songs");
    assert.equal(libraryPathForPrint({ kind: "song", ids: [] }, "/acme"), "/acme/songs");
    assert.equal(libraryPathForPrint({ kind: "song", ids: ["a", "b"] }, "/acme"), "/acme/songs/a");
    assert.equal(
      libraryPathForPrint({ kind: "service", ids: ["svc"] }, "/acme"),
      "/acme/services/svc",
    );
    assert.equal(libraryPathForPrint({ kind: "service", ids: [] }, "/acme"), "/acme/services");
  });

  it("maps folder, collection and event kinds", () => {
    assert.equal(libraryPathForPrint({ kind: "folder", ids: ["f1"] }, "/acme"), "/acme/folders/f1");
    assert.equal(
      libraryPathForPrint({ kind: "collection", ids: ["c1"] }, "/acme"),
      "/acme/collections/c1",
    );
    assert.equal(libraryPathForPrint({ kind: "event", ids: ["a1"] }, "/acme"), "/acme/agenda/a1");
    assert.equal(libraryPathForPrint({ kind: "event" }, "/acme"), "/acme/agenda");
  });

  it("falls back to songs for unknown kinds and empty first ids", () => {
    assert.equal(libraryPathForPrint({ kind: "mystery", ids: ["x"] }, "/acme"), "/acme/songs");
    assert.equal(libraryPathForPrint({ kind: "song", ids: [""] }, "/acme"), "/acme/songs");
  });
});

describe("deprecated studio path aliases", () => {
  it("re-exports the shared path helpers", () => {
    assert.equal(studioPathForNavigate, libraryPathForNavigate);
    assert.equal(studioPathForPrint, libraryPathForPrint);
  });
});
