// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  HOSANNA_EXPORT_CURRENT_VERSION,
  HOSANNA_EXPORT_FORMAT,
  HOSANNA_EXPORT_MAX_BYTES,
  HosannaExportV1Schema,
  parseHosannaExport,
  parseHosannaExportJson,
} from "../src/index";

const base = {
  format: HOSANNA_EXPORT_FORMAT,
  version: HOSANNA_EXPORT_CURRENT_VERSION,
  exportedAt: "2026-11-25T00:00:00.000Z",
};

describe("export schema defaults", () => {
  it("fills optional collections, folders, songs, and tags with empty defaults", () => {
    const result = parseHosannaExport({
      ...base,
      songs: [{ id: "s1", title: "Song", content: "" }],
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.data, {
      ...base,
      folders: [],
      collections: [],
      songs: [
        {
          id: "s1",
          title: "Song",
          artist: "",
          folderId: null,
          tags: [],
          content: "",
        },
      ],
    });
  });

  it("trims folder, collection, and song labels", () => {
    const result = parseHosannaExport({
      ...base,
      folders: [{ id: "f1", name: "  Sunday  " }],
      collections: [{ id: "c1", name: "  Advent  " }],
      songs: [{ id: "s1", title: "  Hark  ", content: "" }],
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.data.folders[0]?.name, "Sunday");
    assert.equal(result.data.collections[0]?.name, "Advent");
    assert.equal(result.data.songs[0]?.title, "Hark");
  });

  it("accepts nullable and optional descriptive fields", () => {
    const result = parseHosannaExport({
      ...base,
      source: { orgId: "org_1", app: "studio" },
      folders: [{ id: "f1", name: "F", parentId: "p1", color: "red", icon: "star" }],
      collections: [
        {
          id: "c1",
          name: "C",
          description: null,
          color: "blue",
          icon: "book",
          songIds: ["s1"],
        },
      ],
      songs: [
        {
          id: "s1",
          title: "S",
          content: "[C]hi",
          song_number: null,
          folderId: null,
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.data.source, { orgId: "org_1", app: "studio" });
    assert.equal(result.data.collections[0]?.description, null);
    assert.deepEqual(result.data.collections[0]?.songIds, ["s1"]);
    assert.equal(result.data.songs[0]?.song_number, null);
  });
});

describe("export schema rejection situations", () => {
  it("rejects whitespace-only names after trimming", () => {
    for (const payload of [
      { ...base, folders: [{ id: "f1", name: "   " }] },
      { ...base, collections: [{ id: "c1", name: "\t\n" }] },
      { ...base, songs: [{ id: "s1", title: "  ", content: "" }] },
    ]) {
      const result = parseHosannaExport(payload);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "invalid_schema");
    }
  });

  it("rejects whitespace-only source identifiers after trimming", () => {
    for (const payload of [
      { ...base, source: { app: "" } },
      { ...base, source: { app: "  " } },
      { ...base, source: { orgId: " ", app: "studio" } },
      { ...base, source: { orgId: "\t", app: "studio" } },
    ]) {
      const result = parseHosannaExport(payload);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "invalid_schema");
    }
    const spaced = parseHosannaExport({ ...base, source: { orgId: " org_1 ", app: " studio " } });
    assert.equal(spaced.ok, true);
    if (spaced.ok) assert.deepEqual(spaced.data.source, { orgId: "org_1", app: "studio" });
  });

  it("rejects non-integer or empty identifiers", () => {
    for (const payload of [
      { ...base, songs: [{ id: "", title: "S", content: "" }] },
      { ...base, songs: [{ id: "s", title: "S", content: "", song_number: 1.5 }] },
      { ...base, folders: [{ id: "", name: "F" }] },
      { ...base, collections: [{ id: "", name: "C" }] },
    ]) {
      const result = parseHosannaExport(payload);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "invalid_schema");
    }
  });

  it("rejects wrong primitive types without throwing", () => {
    for (const payload of [
      { ...base, songs: "nope" },
      { ...base, folders: {} },
      { ...base, exportedAt: 12 },
      { ...base, songs: [{ id: "s", title: "S", content: 1 }] },
      { ...base, songs: [{ id: "s", title: "S", content: "", tags: [1] }] },
      { ...base, collections: [{ id: "c", name: "C", songIds: "s1" }] },
    ]) {
      const result = parseHosannaExport(payload);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "invalid_schema");
    }
  });

  it("reports the first invalid field path in the message", () => {
    const result = parseHosannaExport({
      ...base,
      songs: [{ id: "s1", title: "", content: "" }],
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.message, /^songs\.0\.title: /);
    }
  });

  it("reports the found version verbatim for unsupported numbers and strings", () => {
    for (const version of [0, 2, "1", null, undefined]) {
      const result = parseHosannaExport({ ...base, version });
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "unsupported_version");
      if (!result.ok) assert.equal(result.foundVersion, version);
    }
  });

  it("rejects arrays and functions but accepts structural class instances", () => {
    class Document {
      format = HOSANNA_EXPORT_FORMAT;
      version = HOSANNA_EXPORT_CURRENT_VERSION;
      exportedAt = base.exportedAt;
      songs: never[] = [];
    }
    for (const input of [[], () => base]) {
      const result = parseHosannaExport(input);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "invalid_format");
    }
    const instance = parseHosannaExport(new Document());
    assert.equal(instance.ok, true);
  });
});

describe("export JSON parsing boundaries", () => {
  it("accepts a payload exactly at the byte limit", () => {
    const result = parseHosannaExportJson(JSON.stringify(base), HOSANNA_EXPORT_MAX_BYTES);
    assert.equal(result.ok, true);
  });

  it("rejects an explicit byte length above the limit before parsing", () => {
    const result = parseHosannaExportJson("{not json", HOSANNA_EXPORT_MAX_BYTES + 1);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "file_too_large");
  });

  it("measures UTF-8 bytes rather than string length", () => {
    const text = JSON.stringify({ ...base, songs: [{ id: "s", title: "🎵", content: "𝄞" }] });
    const encoded = new TextEncoder().encode(text).byteLength;
    assert.ok(encoded > text.length);
    assert.equal(parseHosannaExportJson(text, encoded).ok, true);
    assert.equal(parseHosannaExportJson(text, text.length).ok, true);
  });

  it("rejects JSON primitives and arrays as invalid format", () => {
    for (const text of ["null", "[]", "42", '"hosanna-export"', "true"]) {
      const result = parseHosannaExportJson(text);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "invalid_format");
    }
  });

  it("rejects trailing garbage and BOM-prefixed JSON", () => {
    const text = JSON.stringify(base);
    for (const candidate of [`${text}x`, `\uFEFF${text}`, `${text}\n${text}`]) {
      const result = parseHosannaExportJson(candidate);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.code, "malformed_json");
    }
  });

  it("returns a stable error shape for empty input", () => {
    const result = parseHosannaExportJson("");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, "malformed_json");
      assert.equal(typeof result.message, "string");
      assert.equal(result.foundVersion, undefined);
    }
  });
});

describe("zod schema surface", () => {
  it("can be used directly and exposes structured issues", () => {
    const parsed = HosannaExportV1Schema.safeParse({
      ...base,
      songs: [{ id: "s", title: "S", content: "", extra: true }],
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal("extra" in parsed.data.songs[0]!, false);
    }
    const invalid = HosannaExportV1Schema.safeParse({ format: "x" });
    assert.equal(invalid.success, false);
    if (!invalid.success) assert.ok(invalid.error.issues.length > 0);
  });
});
