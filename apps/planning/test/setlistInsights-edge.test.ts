// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeSetlistInsights,
  daysBetween,
  type SetlistServiceInput,
  type SetlistSongInput,
} from "../src/utils/setlistInsights";

describe("computeSetlistInsights edges", () => {
  it("returns zeroed summaries for empty input", () => {
    const summary = computeSetlistInsights([], []);
    assert.equal(summary.serviceCount, 0);
    assert.equal(summary.songsTracked, 0);
    assert.equal(summary.averagePlaysPerSong, 0);
    assert.deepEqual(summary.songs, []);
    assert.deepEqual(summary.mostPlayed, []);
    assert.deepEqual(summary.overdue, []);
  });

  it("normalizes blank titles and artists and ignores unknown songs", () => {
    const songs: SetlistSongInput[] = [
      { id: "a", title: "   ", artist: "  " },
      { id: "b", title: null, artist: null },
      { id: "c", title: "Known", artist: "Artist" },
    ];
    const services: SetlistServiceInput[] = [
      {
        id: "s1",
        name: "   ",
        date: "2026-01-01",
        elements: [
          { type: "song", songId: "a" },
          { type: "song", songId: "missing" },
          { type: null, songId: "c" },
          { type: "song", songId: null },
        ],
      },
    ];

    const summary = computeSetlistInsights(songs, services, { today: "2026-01-10" });
    const a = summary.songs.find((song) => song.songId === "a")!;
    assert.equal(a.title, "Untitled");
    assert.equal(a.artist, "");
    assert.equal(a.playCount, 1);
    assert.equal(a.lastServiceName, null);
    assert.equal(summary.songs.find((song) => song.songId === "c")!.playCount, 0);
    assert.equal(summary.songsPlayed, 1);
    assert.equal(summary.songsNeverPlayed, 2);
  });

  it("counts appearances separately from distinct services and dedupes a service", () => {
    const songs: SetlistSongInput[] = [{ id: "a", title: "A" }];
    const services: SetlistServiceInput[] = [
      {
        id: "s1",
        name: "One",
        date: "2026-01-01",
        elements: [
          { type: "song", songId: "a" },
          { type: "song", songId: "a" },
          { type: "song", songId: "a" },
        ],
      },
      {
        id: "s2",
        name: "Two",
        date: "2026-01-05",
        elements: [{ type: "song", songId: "a" }],
      },
      {
        id: "s3",
        name: "Three",
        date: "2026-01-10",
        elements: [{ type: "song", songId: "a" }],
      },
    ];

    const summary = computeSetlistInsights(songs, services, { today: "2026-01-10" });
    assert.equal(summary.pastServiceCount, 3);
    assert.equal(summary.upcomingServiceCount, 0);
    assert.equal(summary.totalPlays, 3);
    assert.equal(summary.songs[0]!.appearanceCount, 5);
    assert.equal(summary.songs[0]!.lastPlayed, "2026-01-10");
    assert.equal(summary.songs[0]!.lastServiceName, "Three");
    assert.equal(summary.songs[0]!.daysSinceLastPlayed, 0);
  });

  it("handles upcoming services, null element lists, and archived rows", () => {
    const songs: SetlistSongInput[] = [{ id: "a", title: "A" }];
    const services: SetlistServiceInput[] = [
      { id: "future", name: "Later", date: "2026-05-01", elements: null },
      {
        id: "future-2",
        name: "Later 2",
        date: "2026-06-01",
        elements: [{ type: "song", songId: "a" }],
      },
    ];

    const summary = computeSetlistInsights(songs, services, { today: "2026-01-01" });
    assert.equal(summary.upcomingServiceCount, 2);
    assert.equal(summary.songs[0]!.upcomingCount, 1);
    assert.equal(summary.songs[0]!.playCount, 0);
    assert.equal(summary.songs[0]!.lastPlayed, null);
    assert.equal(summary.songs[0]!.daysSinceLastPlayed, null);
  });

  it("sorts highlight lists by play count, recency, and title", () => {
    const songs: SetlistSongInput[] = [
      { id: "a", title: "Alpha" },
      { id: "b", title: "Beta" },
      { id: "c", title: "Charlie" },
      { id: "d", title: "Delta" },
    ];
    const services: SetlistServiceInput[] = [
      { id: "s1", date: "2026-01-01", elements: [{ type: "song", songId: "a" }] },
      {
        id: "s2",
        date: "2026-01-02",
        elements: [
          { type: "song", songId: "a" },
          { type: "song", songId: "b" },
        ],
      },
      {
        id: "s3",
        date: "2026-01-03",
        elements: [
          { type: "song", songId: "a" },
          { type: "song", songId: "b" },
        ],
      },
    ];

    const summary = computeSetlistInsights(songs, services, {
      today: "2026-03-01",
      staleAfterDays: 30,
      recentDays: 100,
      highlightLimit: 2,
    });
    assert.deepEqual(
      summary.mostPlayed.map((song) => song.songId),
      ["a", "b"],
    );
    assert.deepEqual(
      summary.rarelyPlayed.map((song) => song.songId),
      ["b", "a"],
    );
    assert.equal(summary.overdue.length, 2);
    assert.equal(summary.recentlyPlayed.length, 2);
    assert.equal(summary.neverPlayed.length, 2);
    assert.deepEqual(
      summary.neverPlayed.map((song) => song.title),
      ["Charlie", "Delta"],
    );
    assert.equal(summary.averagePlaysPerSong, 1.3);
  });

  it("defaults today to the local calendar date", () => {
    const services: SetlistServiceInput[] = [
      {
        id: "s1",
        name: "Past",
        date: "2000-01-01",
        elements: [],
      },
    ];
    const summary = computeSetlistInsights([], services);
    assert.equal(summary.pastServiceCount, 1);
    assert.equal(summary.upcomingServiceCount, 0);
    assert.ok(daysBetween("2000-01-01", "2026-01-01") > 0);
  });
});
