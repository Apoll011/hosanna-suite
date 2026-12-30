// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mirroredMetadataWarnings } from "../../../src/mcp/lib/chordproGate.js";
import { buildSongEditProposal } from "../../../src/mcp/lib/songProposal.js";

function makeSong(overrides: Partial<Parameters<typeof buildSongEditProposal>[0]> = {}) {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Amazing Grace",
    artist: "John Newton",
    content: "{title: Amazing Grace}\n{artist: John Newton}\n{key: G}\n\n[G]Amazing grace",
    tags: ["hymn"],
    folderId: null,
    song_number: null,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("buildSongEditProposal", () => {
  it("synchronises {title:} directive on title-only edit and passes save validation", () => {
    const result = buildSongEditProposal(makeSong(), {
      title: "MCP Audit Workflow Song — Edited",
    });
    assert.equal(result.ok, true);
    assert.equal(result.proposal.title, "MCP Audit Workflow Song — Edited");
    assert.match(result.proposal.content, /^\{title: MCP Audit Workflow Song — Edited\}/m);
    assert.equal(result.validation.ok, true);
    assert.deepEqual(result.validation.metadataWarnings, []);
    assert.deepEqual(
      mirroredMetadataWarnings({
        title: result.proposal.title,
        artist: result.proposal.artist,
        song_number: result.proposal.song_number,
        content: result.proposal.content,
      }),
      [],
    );
    assert.equal(result.diff.unchanged, false);
    assert.equal(result.diff.metadata.unchanged, false);
    assert.equal(result.diff.content.unchanged, false);
  });

  it("inserts {title:} when missing on title-only edit and preserves short aliases when present", () => {
    const withoutTitle = makeSong({
      content: "{artist: John Newton}\n[G]Amazing grace",
    });
    const inserted = buildSongEditProposal(withoutTitle, { title: "New Title" });
    assert.equal(inserted.ok, true);
    assert.match(inserted.proposal.content, /\{title: New Title\}/);
    assert.equal(inserted.validation.ok, true);

    const shortAlias = makeSong({
      content: "{t: Amazing Grace}\n{a: John Newton}\n[G]Amazing grace",
    });
    const updated = buildSongEditProposal(shortAlias, { title: "Updated Alias Title" });
    assert.equal(updated.ok, true);
    assert.match(updated.proposal.content, /\{t: Updated Alias Title\}/);
    assert.equal(updated.validation.ok, true);
  });

  it("synchronises {artist:} directive on artist-only edit", () => {
    const result = buildSongEditProposal(makeSong(), { artist: "Chris Tomlin" });
    assert.equal(result.ok, true);
    assert.equal(result.proposal.artist, "Chris Tomlin");
    assert.match(result.proposal.content, /\{artist: Chris Tomlin\}/);
    assert.equal(result.validation.ok, true);
    assert.deepEqual(result.validation.metadataWarnings, []);
    assert.equal(result.diff.unchanged, false);
    assert.deepEqual(result.diff.metadata.changes, [
      { field: "artist", before: "John Newton", after: "Chris Tomlin" },
    ]);
  });

  it("handles tags-only and folder-only edits without altering content and reports non-empty diff", () => {
    const tagsResult = buildSongEditProposal(makeSong(), {
      tags: ["hymn", "worship"],
    });
    assert.equal(tagsResult.ok, true);
    assert.equal(tagsResult.proposal.content, makeSong().content);
    assert.equal(tagsResult.diff.unchanged, false);
    assert.equal(tagsResult.diff.content.unchanged, true);
    assert.equal(tagsResult.diff.metadata.unchanged, false);
    assert.deepEqual(tagsResult.diff.metadata.changes, [
      { field: "tags", before: ["hymn"], after: ["hymn", "worship"] },
    ]);
    assert.doesNotMatch(tagsResult.diff.preview, /\(no changes\)/);

    const folderId = "22222222-2222-4222-8222-222222222222";
    const folderResult = buildSongEditProposal(makeSong(), { folderId });
    assert.equal(folderResult.ok, true);
    assert.equal(folderResult.proposal.folderId, folderId);
    assert.equal(folderResult.diff.unchanged, false);
    assert.equal(folderResult.diff.content.unchanged, true);
    assert.deepEqual(folderResult.diff.metadata.changes, [
      { field: "folderId", before: null, after: folderId },
    ]);
  });

  it("synchronises combined metadata edits including song_number", () => {
    const folderId = "33333333-3333-4333-8333-333333333333";
    const result = buildSongEditProposal(makeSong(), {
      title: "Grace Reimagined",
      artist: "New Artist",
      tags: ["modern"],
      folderId,
      song_number: 105,
    });
    assert.equal(result.ok, true);
    assert.equal(result.proposal.title, "Grace Reimagined");
    assert.equal(result.proposal.artist, "New Artist");
    assert.equal(result.proposal.song_number, 105);
    assert.equal(result.proposal.folderId, folderId);
    assert.match(result.proposal.content, /\{title: Grace Reimagined\}/);
    assert.match(result.proposal.content, /\{artist: New Artist\}/);
    assert.match(result.proposal.content, /\{song_number: 105\}/);
    assert.equal(result.validation.ok, true);
    assert.deepEqual(result.validation.metadataWarnings, []);
    assert.equal(result.diff.unchanged, false);
    assert.equal(result.diff.metadata.changes.length, 5);

    const cleared = buildSongEditProposal(
      makeSong({
        song_number: 105,
        content: "{title: Amazing Grace}\n{song_number: 105}\n[G]Hi",
      }),
      { song_number: null },
    );
    assert.equal(cleared.ok, true);
    assert.equal(cleared.proposal.song_number, null);
    assert.doesNotMatch(cleared.proposal.content, /song_number/);
    assert.equal(cleared.validation.ok, true);
  });

  it("synchronises content-plus-metadata edits when incoming content keeps baseline directives or omits them", () => {
    const withBaselineDirective = buildSongEditProposal(makeSong(), {
      title: "Amazing Grace (2026)",
      content: "{title: Amazing Grace}\n{artist: John Newton}\n{key: G}\n\n[G]How sweet the sound",
    });
    assert.equal(withBaselineDirective.ok, true);
    assert.match(withBaselineDirective.proposal.content, /\{title: Amazing Grace \(2026\)\}/);
    assert.match(withBaselineDirective.proposal.content, /\[G\]How sweet the sound/);
    assert.equal(withBaselineDirective.validation.ok, true);
    assert.equal(withBaselineDirective.diff.metadata.unchanged, false);
    assert.equal(withBaselineDirective.diff.content.unchanged, false);

    const withoutDirective = buildSongEditProposal(makeSong(), {
      title: "Amazing Grace (2026)",
      content: "{artist: John Newton}\n{key: G}\n\n[G]How sweet the sound",
    });
    assert.equal(withoutDirective.ok, true);
    assert.match(withoutDirective.proposal.content, /\{title: Amazing Grace \(2026\)\}/);
    assert.equal(withoutDirective.validation.ok, true);
  });

  it("rejects conflicting user-edited directives instead of silently overwriting them", () => {
    const titleConflict = buildSongEditProposal(makeSong(), {
      title: "Beta Title",
      content: "{title: Alpha Title}\n{artist: John Newton}\n[G]Amazing grace",
    });
    assert.equal(titleConflict.ok, false);
    assert.equal(titleConflict.conflicts.length, 1);
    assert.equal(titleConflict.conflicts[0]?.field, "title");
    assert.match(titleConflict.message, /Alpha Title/);
    assert.match(titleConflict.message, /Beta Title/);

    const artistConflict = buildSongEditProposal(makeSong(), {
      artist: "Beta Artist",
      content: "{title: Amazing Grace}\n{artist: Alpha Artist}\n[G]Amazing grace",
    });
    assert.equal(artistConflict.ok, false);
    assert.equal(artistConflict.conflicts[0]?.field, "artist");

    const numberConflict = buildSongEditProposal(makeSong({ song_number: 10 }), {
      song_number: 20,
      content: "{title: Amazing Grace}\n{song_number: 30}\n[G]Amazing grace",
    });
    assert.equal(numberConflict.ok, false);
    assert.equal(numberConflict.conflicts[0]?.field, "song_number");
  });

  it("does not overwrite variant directives inside {start_of_version} blocks", () => {
    const songWithVariant = makeSong({
      content: [
        "{title: Amazing Grace}",
        "{artist: John Newton}",
        "[G]Main verse",
        "{start_of_version: Acoustic}",
        "{title: Amazing Grace (Acoustic)}",
        "[C]Acoustic verse",
        "{end_of_version}",
      ].join("\n"),
    });
    const result = buildSongEditProposal(songWithVariant, {
      title: "Amazing Grace (Updated)",
    });
    assert.equal(result.ok, true);
    assert.match(result.proposal.content, /^\{title: Amazing Grace \(Updated\)\}/m);
    assert.match(result.proposal.content, /\{title: Amazing Grace \(Acoustic\)\}/);
    assert.equal(result.validation.ok, true);
  });

  it("reports unchanged true for a true no-op edit", () => {
    const result = buildSongEditProposal(makeSong(), {});
    assert.equal(result.ok, true);
    assert.equal(result.diff.unchanged, true);
    assert.equal(result.diff.metadata.unchanged, true);
    assert.equal(result.diff.content.unchanged, true);
    assert.equal(result.diff.preview, "(no changes)");
  });
});
