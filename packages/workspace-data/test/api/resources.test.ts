// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { configureApiClient } from "@hosanna/workspace-data/api/http";
import { foldersApi } from "@hosanna/workspace-data/api/folders";
import { servicesApi } from "@hosanna/workspace-data/api/services";
import type { Folder, Service, ServiceElement } from "@hosanna/workspace-data/types";

const responses: Response[] = [];
const requests: Request[] = [];

afterEach(() => {
  mock.restoreAll();
  responses.length = 0;
  requests.length = 0;
});

function installApi(responsesForCalls: Response[]) {
  responses.push(...responsesForCalls);
  mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    requests.push(input instanceof Request ? input : new Request(input));
    return responses.shift() ?? Response.json({});
  });
  configureApiClient("https://api.example.test");
}

describe("folder API adapters", () => {
  it("normalizes both legacy array and object list response shapes", async () => {
    const folder: Folder = {
      id: "folder-1",
      name: "Worship",
      parentId: null,
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
    };
    installApi([
      Response.json([folder]),
      Response.json({ folders: [folder], rootSongsCount: 7 }),
      Response.json({ folders: null, rootSongsCount: null }),
    ]);
    assert.deepEqual(await foldersApi.getFolders(), { folders: [folder], rootSongsCount: 0 });
    assert.deepEqual(await foldersApi.getFolders(), { folders: [folder], rootSongsCount: 7 });
    assert.deepEqual(await foldersApi.getFolders(), { folders: [], rootSongsCount: 0 });
  });

  it("sends creates, updates, renames, moves, and delete actions with their proper params", async () => {
    installApi([
      Response.json({ id: "new", name: "Choir" }),
      Response.json({ id: "new", name: "Songs" }),
      Response.json({ id: "new", name: "Songs", parentId: "parent" }),
      new Response(null, { status: 204 }),
      Response.json({ deletedSongs: 3 }),
      Response.json({ movedSongs: 2 }),
    ]);
    await foldersApi.createFolder("Choir", null);
    await foldersApi.renameFolder("new", "Songs", "2026-01-01");
    await foldersApi.moveFolder("new", "parent", "2026-01-02");
    await foldersApi.deleteFolder("new", "delete_songs");
    assert.deepEqual(await foldersApi.deleteFolderAndSongs("new"), { deletedSongs: 3 });
    assert.deepEqual(await foldersApi.deleteFolderAndMoveSongsToRoot("new"), { movedSongs: 2 });

    const create = requests[0]!;
    assert.equal(new URL(create.url).pathname, "/folders");
    assert.deepEqual(await create.clone().json(), { name: "Choir", parentId: null });
    assert.deepEqual(await requests[1]?.clone().json(), { name: "Songs", updatedAt: "2026-01-01" });
    assert.deepEqual(await requests[2]?.clone().json(), {
      parentId: "parent",
      updatedAt: "2026-01-02",
    });
    assert.equal(new URL(requests[3]!.url).searchParams.get("action"), "delete_songs");
    assert.equal(new URL(requests[4]!.url).pathname, "/folders/new/with-content");
    assert.equal(new URL(requests[5]!.url).pathname, "/folders/new/move-content-to-root");
  });
});

describe("service API adapters", () => {
  it("serializes archived state and returns service results", async () => {
    const service = {
      id: "service-1",
      name: "Sunday",
      date: "2026-12-06",
      archived: false,
      elements: [],
    } as Service;
    installApi([Response.json([service]), Response.json([service])]);
    assert.deepEqual(await servicesApi.getServices(), [service]);
    assert.deepEqual(await servicesApi.getServices(true), [service]);
    assert.equal(new URL(requests[0]!.url).searchParams.get("archived"), "false");
    assert.equal(new URL(requests[1]!.url).searchParams.get("archived"), "true");
  });

  it("sends service create, update, elements, and delete operations", async () => {
    const service = {
      id: "service-1",
      name: "Sunday",
      date: "2026-12-06",
      archived: false,
      elements: [],
    };
    installApi([
      Response.json(service),
      Response.json({ ...service, archived: true }),
      Response.json({ ...service, elements: [{ id: "e1", type: "song" }] }),
      new Response(null, { status: 204 }),
    ]);
    assert.equal((await servicesApi.createService({ name: "Sunday" })).id, "service-1");
    assert.equal((await servicesApi.updateService("service-1", { archived: true })).archived, true);
    const elements: ServiceElement[] = [{ id: "e1", type: "song", title: "Song", position: 0 }];
    assert.deepEqual(
      await servicesApi.updateServiceElements("service-1", {
        elements,
        updatedAt: "2026-01-01",
      }),
      { ...service, elements: [{ id: "e1", type: "song" }] },
    );
    await servicesApi.deleteService("service-1");
    assert.deepEqual(await requests[0]?.clone().json(), { name: "Sunday" });
    assert.deepEqual(await requests[1]?.clone().json(), { archived: true });
    assert.deepEqual(await requests[2]?.clone().json(), {
      updatedAt: "2026-01-01",
      elements,
    });
    assert.equal(new URL(requests[3]!.url).pathname, "/services/service-1");
    assert.equal(requests[3]?.method, "DELETE");
  });
});
