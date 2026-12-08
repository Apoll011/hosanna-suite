// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { HosanaCollection } from "../src/engine/collection.js";
import { replicateCollection } from "../src/replication/cycle.js";
import { pullCollection } from "../src/replication/pull.js";
import { PULL_BATCH } from "../src/replication/pull.js";
import { pushWithConflictRetry } from "../src/replication/push.js";
import {
  clearServerCacheModule,
  rememberPushBaseline,
  type ServerCache,
} from "../src/replication/serverCache.js";
import type {
  PendingChange,
  ReplicationHttpClient,
  ReplicationStorage,
  SyncableDoc,
} from "../src/replication/types.js";

type Doc = SyncableDoc & {
  title: string;
  localDraft?: string;
  score?: number;
  _deleted?: boolean;
};

function storage(): ReplicationStorage {
  return {
    checkpointDbName: () => "test-db",
    checkpointLsPrefix: () => "test-cp",
    epochLsKey: () => "test-epoch",
  };
}

type CollectionFakes = {
  localFields: ReadonlySet<string>;
  purged: string[][];
  merged: Doc[][];
};

function collectionFakes(): {
  collection: HosanaCollection<Doc>;
  state: CollectionFakes;
} {
  const state: CollectionFakes = {
    localFields: new Set(["localDraft"]),
    purged: [],
    merged: [],
  };
  const collection = {
    getLocalFieldNames: () => state.localFields,
    _purgeIds: async (ids: string[]) => {
      state.purged.push(ids);
    },
    _mergeBatchFromServer: async (docs: Doc[]) => {
      state.merged.push(docs);
    },
  } as unknown as HosanaCollection<Doc>;
  return { collection, state };
}

function httpWithResponses(responses: unknown[]): {
  http: ReplicationHttpClient;
  calls: Array<{ path: string; body: string | undefined }>;
} {
  const calls: Array<{ path: string; body: string | undefined }> = [];
  const http: ReplicationHttpClient = {
    request: async <T>(path: string, init?: RequestInit & { body?: string }) => {
      calls.push({ path, body: init?.body });
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response as T;
    },
  };
  return { http, calls };
}

function doc(id: string, overrides: Partial<Doc> = {}): Doc {
  return {
    id,
    updatedAt: "2026-12-01T10:00:00.000Z",
    title: id,
    ...overrides,
  };
}

beforeEach(() => clearServerCacheModule());

describe("pushWithConflictRetry", () => {
  it("sends full creates, uses delta updates, and accepts both response formats", async () => {
    const newDoc = doc("new", { localDraft: "local", score: 5 });
    const update = doc("existing", { title: "after" });
    const assumed = doc("existing", { title: "before" });
    const changes: PendingChange<Doc>[] = [
      { fullNew: { ...newDoc, _deleted: false }, fullAssumed: null },
      { fullNew: { ...update, _deleted: false }, fullAssumed: { ...assumed, _deleted: false } },
    ];
    const { http, calls } = httpWithResponses([{ conflicts: [] }]);

    assert.deepEqual(await pushWithConflictRetry(http, "songs", changes), []);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.path, "/replication/songs/push");
    const body = JSON.parse(calls[0]?.body ?? "{}") as {
      changeRows: Array<{ newDocumentState: Record<string, unknown>; assumedMasterState: unknown }>;
    };
    assert.deepEqual(body.changeRows[0], {
      newDocumentState: {
        id: "new",
        title: "new",
        localDraft: "local",
        score: 5,
        _deleted: false,
      },
      assumedMasterState: null,
    });
    assert.deepEqual(body.changeRows[1], {
      newDocumentState: { id: "existing", updatedAt: update.updatedAt, title: "after" },
      assumedMasterState: { id: "existing", updatedAt: assumed.updatedAt },
    });

    const arrayResponse = httpWithResponses([[]]);
    assert.deepEqual(await pushWithConflictRetry(arrayResponse.http, "songs", [changes[0]!]), []);
  });

  it("retries a cold-cache conflict using the returned server snapshot", async () => {
    const local = { ...doc("song"), _deleted: false };
    const server = { ...doc("song", { title: "current" }), _deleted: false };
    const { http, calls } = httpWithResponses([[server], { conflicts: [] }]);
    assert.deepEqual(
      await pushWithConflictRetry(http, "songs", [{ fullNew: local, fullAssumed: null }]),
      [],
    );
    assert.equal(calls.length, 2);
    const retryBody = JSON.parse(calls[1]?.body ?? "{}") as {
      changeRows: Array<{ assumedMasterState: unknown }>;
    };
    assert.deepEqual(retryBody.changeRows[0]?.assumedMasterState, {
      id: "song",
      updatedAt: server.updatedAt,
    });
  });

  it("returns real conflicts without retrying when server content differs from the assumed snapshot", async () => {
    const assumed = { ...doc("song", { title: "old" }), _deleted: false };
    const server = { ...doc("song", { title: "remote" }), _deleted: false };
    const { http, calls } = httpWithResponses([{ conflicts: [server] }]);
    assert.deepEqual(
      await pushWithConflictRetry(http, "songs", [
        { fullNew: { ...doc("song", { title: "local" }), _deleted: false }, fullAssumed: assumed },
      ]),
      [server],
    );
    assert.equal(calls.length, 1);
  });

  it("returns a conflict after reaching the retry limit", async () => {
    const local = { ...doc("song"), _deleted: false };
    const same = { ...doc("song"), _deleted: false };
    const { http, calls } = httpWithResponses([[same], [same], [same], [same]]);
    assert.deepEqual(
      await pushWithConflictRetry(http, "songs", [{ fullNew: local, fullAssumed: null }]),
      [same],
    );
    assert.equal(calls.length, 4);
  });
});

describe("pullCollection", () => {
  it("pulls pages, advances checkpoints, merges live docs, purges tombstones, and persists cache", async () => {
    const { collection, state } = collectionFakes();
    const live = doc("live", { localDraft: "keep local", score: 99 });
    const deleted = doc("gone", { _deleted: true });
    const firstPage = [
      live,
      deleted,
      ...Array.from({ length: PULL_BATCH - 2 }, (_, index) => doc(`filler-${index}`)),
    ];
    const firstCheckpoint = { updatedAt: 100, id: "live" };
    const secondCheckpoint = { updatedAt: 200, id: "gone" };
    const { http, calls } = httpWithResponses([
      { documents: firstPage, checkpoint: firstCheckpoint },
      { documents: [], checkpoint: secondCheckpoint },
    ]);
    const cache: ServerCache = new Map();

    const dirty = await pullCollection(collection, "songs", http, storage(), cache, {
      initialCheckpoint: null,
    });

    assert.equal(dirty, true);
    assert.equal(calls.length, 2);
    assert.deepEqual(JSON.parse(calls[0]?.body ?? "{}"), { checkpoint: null, limit: 100 });
    assert.deepEqual(JSON.parse(calls[1]?.body ?? "{}"), {
      checkpoint: firstCheckpoint,
      limit: 100,
    });
    assert.equal(state.merged[0]?.length, PULL_BATCH - 1);
    assert.deepEqual(state.merged[0]?.[0], { ...live, _deleted: false });
    assert.deepEqual(state.purged, [["gone"]]);
    assert.deepEqual(cache.get("live"), {
      id: live.id,
      updatedAt: live.updatedAt,
      title: live.title,
      _deleted: false,
    });
    assert.equal(cache.has("gone"), false);
  });

  it("uses a full pull checkpoint when requested and honors an abort before requesting", async () => {
    const { collection } = collectionFakes();
    const checkpoint = { updatedAt: 1, id: "prior" };
    const { http, calls } = httpWithResponses([{ documents: [], checkpoint: null }]);
    await pullCollection(collection, "songs", http, storage(), new Map(), {
      initialCheckpoint: checkpoint,
      forceFullPull: true,
    });
    assert.deepEqual(JSON.parse(calls[0]?.body ?? "{}"), { checkpoint: null, limit: 100 });

    let requests = 0;
    const abortedHttp: ReplicationHttpClient = {
      request: async <T>() => {
        requests += 1;
        return {} as T;
      },
    };
    const result = await pullCollection(collection, "songs", abortedHttp, storage(), new Map(), {
      initialCheckpoint: null,
      shouldAbort: () => true,
    });
    assert.equal(result, false);
    assert.equal(requests, 0);
  });

  it("purges deleted rows without merging and returns false for an empty response", async () => {
    const { collection, state } = collectionFakes();
    const { http } = httpWithResponses([
      { documents: [{ ...doc("gone"), _deleted: true }], checkpoint: null },
      { documents: [], checkpoint: null },
    ]);
    const cache: ServerCache = new Map([["gone", { ...doc("gone"), _deleted: false }]]);
    assert.equal(
      await pullCollection(collection, "songs", http, storage(), cache, {
        initialCheckpoint: null,
      }),
      true,
    );
    assert.deepEqual(state.purged, [["gone"]]);
    assert.deepEqual(state.merged, []);
    assert.equal(cache.has("gone"), false);

    const empty = httpWithResponses([{ documents: [], checkpoint: null }]);
    assert.equal(
      await pullCollection(collection, "songs", empty.http, storage(), new Map(), {
        initialCheckpoint: null,
      }),
      false,
    );
    assert.equal(empty.calls.length, 1);
  });
});

describe("replicateCollection resource selection", () => {
  it("reports a real conflict and leaves the local document intact for explicit resolution", async () => {
    const local = doc("song", { title: "local", updatedAt: "2026-12-01T11:00:00.000Z" });
    const assumed = doc("song", { title: "before" });
    const server = doc("song", { title: "server", updatedAt: "2026-12-01T12:00:00.000Z" });
    const localDocs = [local];
    const { collection, state } = collectionFakes();
    Object.assign(collection, {
      getAllRaw: () => localDocs,
      _mergeBatchFromServer: async (docs: Doc[]) => {
        state.merged.push(docs);
      },
    });
    rememberPushBaseline("songs", assumed, new Set());
    const { http } = httpWithResponses([
      { conflicts: [server] },
      { documents: [], checkpoint: { updatedAt: 0, id: "" } },
    ]);
    const conflicts: Array<{ collection: string; local: SyncableDoc; server: SyncableDoc }> = [];

    await replicateCollection(
      collection,
      { name: "songs", wave: 0 },
      http,
      storage(),
      false,
      () => false,
      (conflict) => {
        conflicts.push(conflict);
      },
    );

    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0]?.local.id, local.id);
    assert.equal(conflicts[0]?.server.updatedAt, server.updatedAt);
    assert.deepEqual(state.merged, []);
    assert.equal(localDocs[0]?.title, "local");
  });

  it("keeps configured read-only resources pull-only", async () => {
    const localDocs = [doc("selected"), doc("stale")];
    const collection = {
      getAllRaw: () => localDocs,
      getLocalFieldNames: () => new Set<string>(),
      _mergeBatchFromServer: async (docs: Doc[]) => {
        for (const incoming of docs) {
          const index = localDocs.findIndex(({ id }) => id === incoming.id);
          if (index >= 0) localDocs[index] = incoming;
          else localDocs.push(incoming);
        }
      },
    } as unknown as HosanaCollection<Doc>;
    const { http, calls } = httpWithResponses([
      {
        documents: [doc("selected")],
        checkpoint: { updatedAt: 100, id: "selected" },
      },
    ]);

    await replicateCollection(
      collection,
      {
        name: "songs",
        wave: 1,
        push: false,
      },
      http,
      storage(),
    );

    assert.deepEqual(
      calls.map(({ path }) => path),
      ["/replication/songs/pull"],
    );
    assert.deepEqual(JSON.parse(calls[0]?.body ?? "{}"), {
      checkpoint: null,
      limit: PULL_BATCH,
    });
    assert.deepEqual(
      localDocs.map(({ id }) => id),
      ["selected", "stale"],
    );
  });
});
