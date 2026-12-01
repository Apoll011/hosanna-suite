/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCatalog } from "../src/catalog/create.ts";
import type { CatalogService, CatalogSong } from "../src/catalog/types.ts";
import { thinHostProfile } from "../src/kernel/capabilities.ts";
import { createLogosHost, type CreateLogosHostInput } from "../src/kernel/host.ts";
import type { AiSettingsPublic, NewSongInput, SongImportJob } from "../src/types/api.ts";

const settings: AiSettingsPublic = {
  provider: "openai",
  model: "gpt",
  enabled: true,
  configured: true,
  baseUrl: null,
  encryptionReady: true,
  maxToolCalls: 8,
  temperature: null,
  maxOutputTokens: null,
  instructions: "",
  memoryEnabled: false,
  limits: {
    maxToolCalls: { min: 1, max: 16, default: 8 },
    temperature: { min: 0, max: 2 },
    maxOutputTokens: { min: 256, max: 8192 },
    instructionsMaxChars: 2000,
    memoryMaxEntries: 50,
    memoryEntryMaxChars: 500,
  },
  providers: ["openai"],
  modelPresets: { openai: [], anthropic: [], google: [], deepseek: [], openai_compatible: [] },
};

const song: CatalogSong = { id: "s1", title: "Song", content: "c", updatedAt: "v1" };
const service: CatalogService = { id: "svc1", name: "Sunday", elements: [] };

function input(overrides: Partial<CreateLogosHostInput> = {}): CreateLogosHostInput {
  return {
    profile: thinHostProfile("auth"),
    catalog: createCatalog({
      handlers: {
        song: { get: async (id) => (id === "s1" ? song : null), update: async () => undefined },
        service: {
          get: async (id) => (id === "svc1" ? service : null),
          update: async () => undefined,
        },
      },
      canUpdate: { song: true, service: false },
    }),
    chat: {
      getSettings: async () => settings,
      streamChat: async () => new Response("ok"),
      confirmAction: async () => ({ confirmed: true }),
    },
    t: (k) => k,
    tc: (k) => k,
    language: "en",
    locale: "en-US",
    scope: "org:user",
    slugPrefix: "/acme",
    canUseAi: true,
    deriveView: () => "general",
    ...overrides,
  };
}

describe("createLogosHost", () => {
  it("copies identity and host metadata", () => {
    const host = createLogosHost(input({ userName: "Ada" }));
    assert.equal(host.language, "en");
    assert.equal(host.locale, "en-US");
    assert.equal(host.scope, "org:user");
    assert.equal(host.slugPrefix, "/acme");
    assert.equal(host.canUseAi, true);
    assert.equal(host.userName, "Ada");
    assert.equal(host.profile.appId, "auth");
    assert.equal(host.t("k"), "k");
    assert.equal(host.deriveView("/x", "/x"), "general");
  });

  it("exposes chat methods by reference", async () => {
    const chat: CreateLogosHostInput["chat"] = {
      getSettings: async () => settings,
      streamChat: async () => new Response("body"),
      confirmAction: async () => ({ confirmed: false }),
    };
    const host = createLogosHost(input({ chat }));
    assert.equal(host.api.getSettings, chat.getSettings);
    assert.equal(host.api.streamChat, chat.streamChat);
    assert.equal(host.api.confirmAction, chat.confirmAction);
  });

  it("routes catalog reads through the api helpers", async () => {
    const host = createLogosHost(input());
    assert.deepEqual(await host.api.getSong?.("s1"), song);
    assert.equal(await host.api.getSong?.("missing"), null);
    assert.deepEqual(await host.api.getService?.("svc1"), service);
    assert.equal(await host.api.getService?.("missing"), null);
  });

  it("routes api writes through the catalog", async () => {
    const updates: Array<{ kind: string; id: string; patch: unknown }> = [];
    const host = createLogosHost(
      input({
        catalog: createCatalog({
          handlers: {
            song: {
              get: async () => song,
              update: async (id, patch) => {
                updates.push({ kind: "song", id, patch });
              },
            },
            service: {
              get: async () => service,
              update: async (id, patch) => {
                updates.push({ kind: "service", id, patch });
              },
            },
          },
        }),
      }),
    );
    await host.api.updateSong?.("s1", { updatedAt: "v1", content: "new" });
    await host.api.updateService?.("svc1", { updatedAt: "v1", name: "New" });
    assert.deepEqual(updates, [
      { kind: "song", id: "s1", patch: { updatedAt: "v1", content: "new" } },
      { kind: "service", id: "svc1", patch: { updatedAt: "v1", name: "New" } },
    ]);
  });

  it("reflects catalog permissions on the deprecated flags", () => {
    const host = createLogosHost(input());
    assert.equal(host.canUpdateSong, true);
    assert.equal(host.canUpdateService, false);
  });

  it("keeps optional import and PDF hooks", async () => {
    const createSong = async (data: NewSongInput) => ({ ...song, ...data });
    const getImportJob = async (): Promise<SongImportJob> => ({
      id: "j1",
      status: "queued",
      steps: [],
    });
    const cancelImportJob = async (): Promise<SongImportJob> => ({
      id: "j1",
      status: "cancelled",
      steps: [],
      cancelledBy: "user",
    });
    const renderPdf = async () => ({
      imageBase64: "a",
      imagesBase64: [],
      mimeTypes: [],
      pageCount: 1,
    });
    const host = createLogosHost(input({ createSong, getImportJob, cancelImportJob, renderPdf }));
    assert.equal(host.api.createSong, createSong);
    assert.equal(host.api.getImportJob, getImportJob);
    assert.equal(host.api.cancelImportJob, cancelImportJob);
    assert.equal(host.renderPdf, renderPdf);
    assert.deepEqual(await host.api.createSong?.({ title: "T", content: "c" }), {
      ...song,
      title: "T",
      content: "c",
    });
  });

  it("leaves optional hooks undefined when not provided", () => {
    const host = createLogosHost(input());
    assert.equal(host.api.createSong, undefined);
    assert.equal(host.api.getImportJob, undefined);
    assert.equal(host.api.cancelImportJob, undefined);
    assert.equal(host.renderPdf, undefined);
  });

  it("propagates catalog write failures", async () => {
    const host = createLogosHost(
      input({
        catalog: createCatalog({
          handlers: {
            song: {
              get: async () => song,
              update: async () => {
                throw new Error("conflict");
              },
            },
          },
        }),
      }),
    );
    await assert.rejects(
      host.api.updateSong?.("s1", { updatedAt: "v1" }) ?? Promise.resolve(),
      /conflict/,
    );
  });
});
