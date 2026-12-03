/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import test from "node:test";

import {
  computeLibraryActivity,
  computeRepertoireInsights,
} from "../../../src/lib/studioInsights/compute";
import type { Song } from "@hosanna/workspace-data/types";

const song = (partial: Partial<Song> & Pick<Song, "id" | "title">): Song => ({
  artist: partial.artist ?? "",
  content: partial.content ?? "",
  path: partial.path ?? `${partial.title}.chopro`,
  tags: partial.tags ?? [],
  createdAt: partial.createdAt ?? "",
  updatedAt: partial.updatedAt ?? "",
  ...partial,
});

const fullSongContent = [
  "{title: Grace}",
  "{artist: Hymn Writer}",
  "{key: G}",
  "{tempo: 120}",
  "{capo: 2}",
  "{youtube: https://www.youtube.com/watch?v=abc123}",
  "{duration: 4:00}",
  "{song_number: 42}",
  "",
  "[G]Amazing [C]grace [D]how [G]sweet",
].join("\n");

test("repertoire of an empty library is empty but valid", () => {
  const insights = computeRepertoireInsights([]);

  assert.equal(insights.songCount, 0);
  assert.deepEqual(insights.keys, []);
  assert.deepEqual(insights.artists, []);
  assert.deepEqual(insights.tags, []);
  assert.equal(insights.averageTempo, null);
  assert.equal(insights.averageChordCount, 0);
  assert.equal(insights.keylessCount, 0);
  for (const row of insights.coverage) {
    assert.equal(row.count, 0);
  }
  for (const bucket of insights.tempoBuckets) {
    assert.equal(bucket.count, 0);
  }
});

test("repertoire parses keys, tempo, artists, tags and coverage", () => {
  const insights = computeRepertoireInsights([
    song({
      id: "full",
      title: "Grace",
      artist: "Hymn Writer",
      tags: ["Adoração", "grace"],
      content: fullSongContent,
    }),
    song({
      id: "detected",
      title: "Detected",
      artist: "Hymn Writer",
      content: "[G]Amazing [C]grace [D]sound",
    }),
    song({ id: "bare", title: "Bare", content: "Only lyrics, no chords" }),
  ]);

  assert.equal(insights.songCount, 3);
  assert.equal(insights.keys.length, 1);
  assert.equal(insights.keys[0].label, "G");
  assert.equal(insights.keys[0].count, 2);

  assert.equal(insights.keylessCount, 1);

  assert.deepEqual(insights.artists, [{ label: "Hymn Writer", count: 2 }]);
  assert.equal(insights.unknownArtistCount, 1);

  assert.deepEqual(insights.tags, [
    { label: "adoração", count: 1 },
    { label: "grace", count: 1 },
  ]);

  assert.equal(insights.averageTempo, 120);
  const upbeat = insights.tempoBuckets.find((bucket) => bucket.id === "upbeat");
  const unknown = insights.tempoBuckets.find((bucket) => bucket.id === "unknown");
  assert.equal(upbeat?.count, 1);
  assert.equal(unknown?.count, 2);

  const coverage = new Map(insights.coverage.map((row) => [row.id, row.count]));
  assert.equal(coverage.get("key"), 2);
  assert.equal(coverage.get("tempo"), 1);
  assert.equal(coverage.get("capo"), 1);
  assert.equal(coverage.get("youtube"), 1);
  assert.equal(coverage.get("duration"), 1);
  assert.equal(coverage.get("songNumber"), 1);
});

test("library activity buckets additions and updates by month", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const insights = computeLibraryActivity(
    [
      song({
        id: "new",
        title: "New",
        createdAt: "2026-06-10T12:00:00Z",
        updatedAt: "2026-06-12T12:00:00Z",
      }),
      song({
        id: "updated",
        title: "Updated",
        createdAt: "2026-01-02T12:00:00Z",
        updatedAt: "2026-02-02T12:00:00Z",
      }),
      song({
        id: "stale",
        title: "Stale",
        createdAt: "2026-01-03T12:00:00Z",
        updatedAt: "2026-01-04T12:00:00Z",
      }),
    ],
    now,
  );

  assert.equal(insights.months.length, 6);
  assert.equal(insights.months[insights.months.length - 1].key, "2026-06");

  const june = insights.months[insights.months.length - 1];
  assert.equal(june.added, 1);
  assert.equal(june.updated, 1);

  const january = insights.months[0];
  assert.equal(january.added, 2);
  assert.equal(january.updated, 1);

  assert.equal(insights.addedLast30, 1);
  assert.equal(insights.updatedLast30, 1);
  assert.equal(insights.staleCount, 2);
  assert.equal(insights.averageAgeDays, 99);

  assert.deepEqual(
    insights.recentlyUpdated.map((entry) => entry.id),
    ["new", "updated", "stale"],
  );
  assert.deepEqual(
    insights.recentlyAdded.map((entry) => entry.id),
    ["new", "stale", "updated"],
  );
});

test("library activity tolerates missing and invalid timestamps", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const insights = computeLibraryActivity(
    [
      song({ id: "blank", title: "Blank" }),
      song({ id: "invalid", title: "Invalid", createdAt: "nope", updatedAt: "nope" }),
    ],
    now,
  );

  assert.equal(insights.addedLast30, 0);
  assert.equal(insights.updatedLast30, 0);
  assert.equal(insights.staleCount, 0);
  assert.equal(insights.averageAgeDays, null);
  assert.deepEqual(insights.recentlyUpdated, []);
  assert.deepEqual(insights.recentlyAdded, []);
});
