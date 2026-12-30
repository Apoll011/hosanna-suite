import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findSongDuplicates } from "../../../src/mcp/lib/songDuplicates.js";

describe("findSongDuplicates", () => {
  it("does not flag songs sharing only a generic prefix and different content", () => {
    const songs = [
      {
        id: "alpha",
        title: "MCP Audit Song Alpha",
        artist: "Unknown Artist",
        content: "{title: MCP Audit Song Alpha}\n[G]Walking in the [D]morning light of [Em]grace",
      },
      {
        id: "beta",
        title: "MCP Audit Song Beta",
        artist: "Unknown Artist",
        content: "{title: MCP Audit Song Beta}\n[C]Singing through the [F]valley of the [Am]night",
      },
    ];

    const defaultScan = findSongDuplicates(songs);
    assert.equal(defaultScan.pairs.length, 0);

    const lowThreshold = findSongDuplicates(songs, { minScore: 0 });
    if (lowThreshold.pairs.length > 0) {
      const pair = lowThreshold.pairs[0]!;
      assert.equal(pair.confidence, "weak");
      assert.ok(pair.score < 0.5);
      assert.match(pair.breakdown.title.detail, /prefix/i);
    }
  });

  it("ranks genuinely identical content as likely with full signal breakdown", () => {
    const content =
      "{title: Santo Espírito}\n[C]Santo Espírito, és [F]bem-vindo aqui\n[Am]Vem inundar e [G]encher este lugar";
    const { pairs } = findSongDuplicates([
      {
        id: "1",
        title: "Santo Espírito",
        artist: "Laura Souguellis",
        song_number: 42,
        ccliSongNumber: "6087919",
        content,
      },
      {
        id: "2",
        title: "Santo Espírito",
        artist: "Laura Souguellis",
        song_number: 42,
        ccliSongNumber: "6087919",
        content,
      },
    ]);

    assert.equal(pairs.length, 1);
    const pair = pairs[0]!;
    assert.equal(pair.confidence, "likely");
    assert.ok(pair.score >= 0.95);
    assert.deepEqual(pair.reasons, ["title", "lyrics", "chords", "artist", "song_number"]);
    assert.equal(pair.breakdown.title.matched, true);
    assert.equal(pair.breakdown.lyrics.matched, true);
    assert.equal(pair.breakdown.chords.matched, true);
    assert.equal(pair.breakdown.artist.matched, true);
    assert.equal(pair.breakdown.songNumber.matched, true);
  });

  it("detects duplicates when one song has a subtitle or hymnal suffix", () => {
    const { pairs } = findSongDuplicates([
      {
        id: "1",
        title: "Amazing Grace",
        artist: "John Newton",
        content:
          "{title: Amazing Grace}\n[G]Amazing grace how [C]sweet the [G]sound\nThat saved a wretch like [D]me",
      },
      {
        id: "2",
        title: "Amazing Grace (My Chains Are Gone)",
        artist: "Chris Tomlin",
        content:
          "{title: Amazing Grace (My Chains Are Gone)}\n[G]Amazing grace how [C]sweet the [G]sound\nThat saved a wretch like [D]me\nMy chains are gone I've been set free",
      },
    ]);

    assert.equal(pairs.length, 1);
    const pair = pairs[0]!;
    assert.equal(pair.confidence, "likely");
    assert.equal(pair.breakdown.title.matched, true);
    assert.equal(pair.breakdown.lyrics.matched, true);
    assert.ok(pair.reasons.includes("title"));
    assert.ok(pair.reasons.includes("lyrics"));
  });

  it("detects alternate arrangements even when transposed to another key", () => {
    const { pairs } = findSongDuplicates([
      {
        id: "1",
        title: "Oceans (Where Feet May Fail)",
        artist: "Hillsong United",
        content:
          "{title: Oceans}\n[Bm]You call me [A]out upon the [D]waters\nThe great un[G]known where feet may fail",
      },
      {
        id: "2",
        title: "Oceans (Acoustic)",
        artist: "Hillsong United",
        content:
          "{title: Oceans (Acoustic)}\n[Am]You call me [G]out upon the [C]waters\nThe great un[F]known where feet may fail",
      },
    ]);

    assert.equal(pairs.length, 1);
    const pair = pairs[0]!;
    assert.equal(pair.confidence, "likely");
    assert.equal(pair.breakdown.title.matched, true);
    assert.equal(pair.breakdown.lyrics.matched, true);
    assert.equal(pair.breakdown.chords.matched, true);
    assert.equal(pair.breakdown.artist.matched, true);
  });

  it("detects translations via CCLI or song number and transposed chord progression", () => {
    const { pairs } = findSongDuplicates([
      {
        id: "en",
        title: "How Great Is Our God",
        artist: "Chris Tomlin",
        ccliSongNumber: "4348399",
        content:
          "{title: How Great Is Our God}\n[C]The splendor of the King [Am]clothed in majesty\n[F]Let all the earth rejoice [G]all the earth rejoice",
      },
      {
        id: "pt",
        title: "Quão Grande É o Meu Deus",
        artist: "Soraya Moraes",
        ccliSongNumber: "4348399",
        content:
          "{title: Quão Grande É o Meu Deus}\n[D]Com esplendor de um Rei [Bm]em majestade e luz\n[G]Faz a terra se alegrar [A]faz a terra se alegrar",
      },
    ]);

    assert.equal(pairs.length, 1);
    const pair = pairs[0]!;
    assert.equal(pair.confidence, "likely");
    assert.equal(pair.breakdown.songNumber.matched, true);
    assert.equal(pair.breakdown.chords.matched, true);
    assert.ok(pair.reasons.includes("song_number"));
    assert.ok(pair.reasons.includes("chords"));
  });

  it("downgrades same title with different artist and different lyrics to weak", () => {
    const songs = [
      {
        id: "1",
        title: "Holy",
        artist: "Matt Redman",
        content:
          "{title: Holy}\n[G]We bow our hearts before the [D]throne of heaven\n[Em]Singing holy is the [C]Lord Almighty",
      },
      {
        id: "2",
        title: "Holy",
        artist: "Justin Bieber",
        content:
          "{title: Holy}\n[F]I hear a lot about sinners [C]don't think that I'll be a saint\n[Dm]Running to the altar like a [Bb]track star",
      },
    ];

    const defaultScan = findSongDuplicates(songs);
    assert.equal(defaultScan.pairs.length, 0);

    const lowScan = findSongDuplicates(songs, { minScore: 0.3 });
    assert.equal(lowScan.pairs.length, 1);
    const pair = lowScan.pairs[0]!;
    assert.equal(pair.confidence, "weak");
    assert.ok(pair.score < 0.5);
    assert.equal(pair.breakdown.artist.matched, false);
    assert.match(pair.breakdown.artist.detail, /different artists/i);
  });

  it("still detects same title with different artist when lyrics are genuinely identical", () => {
    const { pairs } = findSongDuplicates([
      {
        id: "1",
        title: "Grande É o Senhor",
        artist: "Adhemar de Campos",
        content:
          "{title: Grande É o Senhor}\n[G]Grande é o Senhor e mui [C]digno de louvor\nNa cidade do nosso [D]Deus seu santo monte",
      },
      {
        id: "2",
        title: "Grande É o Senhor",
        artist: "Ministério Apascentar",
        content:
          "{title: Grande É o Senhor}\n[G]Grande é o Senhor e mui [C]digno de louvor\nNa cidade do nosso [D]Deus seu santo monte",
      },
    ]);

    assert.equal(pairs.length, 1);
    const pair = pairs[0]!;
    assert.equal(pair.confidence, "likely");
    assert.equal(pair.breakdown.lyrics.matched, true);
    assert.equal(pair.breakdown.artist.matched, false);
  });

  it("sorts candidates by score descending before applying limit", () => {
    const { pairs } = findSongDuplicates(
      [
        {
          id: "a1",
          title: "Alpha Stub",
          artist: "",
          content: "",
        },
        {
          id: "a2",
          title: "Alpha Stub",
          artist: "",
          content: "",
        },
        {
          id: "z1",
          title: "Zeta Exact",
          artist: "Same Artist",
          content: "[G]Line one of the song\n[C]Line two of the song\n[D]Line three of the song",
        },
        {
          id: "z2",
          title: "Zeta Exact",
          artist: "Same Artist",
          content: "[G]Line one of the song\n[C]Line two of the song\n[D]Line three of the song",
        },
      ],
      { limit: 1 },
    );

    assert.equal(pairs.length, 1);
    assert.equal(pairs[0]!.a.id, "z1");
    assert.equal(pairs[0]!.b.id, "z2");
  });
});
