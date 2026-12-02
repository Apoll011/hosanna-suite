// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SongImportRegistry } from "../../../src/lib/import/registry.js";
import type { ImportSink } from "../../../src/lib/import/sink.js";
import type { SongImportProvider } from "../../../src/lib/import/types.js";

function provider(id: string, overrides: Partial<SongImportProvider> = {}): SongImportProvider {
  return {
    id,
    name: `Provider ${id}`,
    fileTypeName: id.toUpperCase(),
    description: `Description ${id}`,
    supportedExtensions: [`.${id}`],
    interactive: false,
    isActive: () => true,
    import: async () => ({ providerId: id, fileTypeName: id, created: 0, failed: 0, ignored: 0 }),
    ...overrides,
  };
}

const fakeSink: ImportSink = {
  ensureFolders: async () => new Map(),
  ensureCollections: async () => new Map(),
  createSongsBatch: async () => ({ created: [], failed: 0 }),
};

describe("SongImportRegistry active maps and lookup", () => {
  it("rebuilds active IDs and normalized extensions when activation changes", async () => {
    let active = true;
    const registry = new SongImportRegistry();
    const source = provider("SBP", {
      supportedExtensions: [".SBP", ".txt"],
      isActive: () => active,
    });
    registry.register(source);
    await registry.refresh();
    assert.equal(registry.getProvider(".sbp"), source);
    assert.equal(registry.getProviderById("SBP"), source);
    assert.deepEqual(registry.getProviders(), [
      {
        id: "SBP",
        name: "Provider SBP",
        description: "Description SBP",
        supportedExtensions: [".SBP", ".txt"],
        interactive: false,
      },
    ]);
    active = false;
    await registry.refresh();
    assert.equal(registry.getProvider(".sbp"), undefined);
    assert.equal(registry.getProviderById("SBP"), undefined);
    assert.deepEqual(registry.getProviders(), []);
  });

  it("lets a later active provider own an overlapping extension", async () => {
    const registry = new SongImportRegistry();
    const first = provider("first", { supportedExtensions: [".txt"] });
    const second = provider("second", { supportedExtensions: [".TXT"] });
    registry.register(first);
    registry.register(second);
    await registry.refresh();
    assert.equal(registry.getProvider(".txt"), second);
    assert.equal(registry.getProviderById("first"), first);
    assert.equal(registry.getProviderById("second"), second);
  });
});

describe("interactive import matching and partitioning", () => {
  it("matches by custom predicate or extension and returns null for noninteractive files", async () => {
    const registry = new SongImportRegistry();
    const byExtension = provider("sheet", {
      interactive: true,
      supportedExtensions: [".sheet"],
      prepare: async () => ({}) as never,
      commit: async () => ({
        providerId: "sheet",
        fileTypeName: "sheet",
        created: 0,
        failed: 0,
        ignored: 0,
      }),
      Modal: () => null,
    });
    const byContent = provider("custom", {
      interactive: true,
      supportedExtensions: [".bin"],
      prepare: async () => ({}) as never,
      commit: async () => ({
        providerId: "custom",
        fileTypeName: "custom",
        created: 0,
        failed: 0,
        ignored: 0,
      }),
      Modal: () => null,
      matchesFile: async (file) => file.name.startsWith("recognize-"),
    });
    registry.register(byExtension);
    registry.register(byContent);

    assert.equal(await registry.matchInteractiveProvider(new File([], "song.SHEET")), byExtension);
    assert.equal(
      await registry.matchInteractiveProvider(new File([], "recognize-song.bin")),
      byContent,
    );
    assert.equal(await registry.matchInteractiveProvider(new File([], "ordinary.bin")), null);
  });

  it("partitions files into grouped interactive providers and direct imports", async () => {
    const registry = new SongImportRegistry();
    const interactive = provider("sheets", {
      interactive: true,
      supportedExtensions: [".sheet"],
      prepare: async () => ({}) as never,
      commit: async () => ({
        providerId: "sheets",
        fileTypeName: "Sheets",
        created: 0,
        failed: 0,
        ignored: 0,
      }),
      Modal: () => null,
    });
    const direct = provider("txt", { supportedExtensions: [".txt"] });
    registry.register(interactive);
    registry.register(direct);
    const files = [
      new File([], "first.sheet"),
      new File([], "direct.txt"),
      new File([], "second.SHEET"),
      new File([], "unknown.pdf"),
    ];
    const partition = await registry.partitionFiles(files);
    assert.equal(partition.interactive.length, 1);
    assert.equal(partition.interactive[0]?.provider, interactive);
    assert.deepEqual(partition.interactive[0]?.files, [files[0], files[2]]);
    assert.deepEqual(partition.direct, [files[1], files[3]]);
  });
});

describe("direct provider imports", () => {
  it("groups files by provider, ignores unknown and interactive files, and passes options", async () => {
    const calls: Array<{ files: readonly File[]; ctx: unknown }> = [];
    const registry = new SongImportRegistry();
    registry.register(
      provider("txt", {
        supportedExtensions: [".txt"],
        import: async (files, ctx) => {
          calls.push({ files, ctx });
          return {
            providerId: "txt",
            fileTypeName: "Text",
            created: files.length,
            failed: 0,
            ignored: 0,
          };
        },
      }),
    );
    registry.register(
      provider("csv", {
        supportedExtensions: [".csv"],
        import: async (files, ctx) => {
          calls.push({ files, ctx });
          return { providerId: "csv", fileTypeName: "CSV", created: 0, failed: 1, ignored: 0 };
        },
      }),
    );
    registry.register(
      provider("interactive", {
        supportedExtensions: [".special"],
        interactive: true,
        prepare: async () => ({}) as never,
        commit: async () => ({
          providerId: "interactive",
          fileTypeName: "Interactive",
          created: 0,
          failed: 0,
          ignored: 0,
        }),
        Modal: () => null,
      }),
    );

    const files = [
      new File(["a"], "one.txt"),
      new File(["b"], "two.TXT"),
      new File(["c"], "one.csv"),
      new File(["d"], "one.special"),
      new File(["e"], "unknown.json"),
    ];
    const db = {} as never;
    const permissions = {
      canCreateSong: true,
      canCreateFolder: false,
      canCreateCollection: true,
      canWrite: true,
    };
    const onProgress = () => {};
    const result = await registry.importFiles(files, {
      songData: { artist: "Ada" },
      db,
      sink: fakeSink,
      permissions,
      onProgress,
    });

    assert.equal(result.success, false);
    assert.deepEqual(result.results, [
      { providerId: "interactive", fileTypeName: "INTERACTIVE", created: 0, failed: 0, ignored: 1 },
      { providerId: "unknown", fileTypeName: ".json", created: 0, failed: 0, ignored: 1 },
      { providerId: "txt", fileTypeName: "TXT", created: 2, failed: 0, ignored: 0 },
      { providerId: "csv", fileTypeName: "CSV", created: 0, failed: 1, ignored: 0 },
    ]);
    assert.deepEqual(
      calls.map(({ files: group }) => group.length),
      [2, 1],
    );
    assert.deepEqual(calls[0]?.ctx, {
      songData: { artist: "Ada" },
      db,
      sink: fakeSink,
      permissions,
      onProgress,
    });
  });

  it("returns success for no input and refreshes providers before classifying", async () => {
    const registry = new SongImportRegistry();
    let activeCalls = 0;
    registry.register(provider("txt", { isActive: () => (activeCalls += 1) > 1 }));
    const result = await registry.importFiles([], {
      db: {} as never,
      sink: fakeSink,
    });
    assert.equal(result.success, true);
    assert.deepEqual(result.results, []);
    assert.equal(activeCalls, 1);
  });
});
