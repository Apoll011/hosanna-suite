// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  createReplicationManager,
  resetReplicationManager,
} from "../src/replication/createManager.js";
import { createConnectionClosedError } from "../src/engine/idb.js";
import type { ReplicationSyncState } from "../src/replication/types.js";

function installBrowserShims() {
  const g = globalThis as Record<string, unknown>;
  const prevWindow = g.window;
  const prevNavigator = g.navigator;
  const prevLocalStorage = g.localStorage;
  const store = new Map<string, string>();

  g.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  Object.defineProperty(g, "navigator", {
    value: { onLine: true },
    configurable: true,
  });
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };

  return () => {
    g.window = prevWindow;
    if (prevNavigator === undefined) {
      delete g.navigator;
    } else {
      Object.defineProperty(g, "navigator", {
        value: prevNavigator,
        configurable: true,
      });
    }
    g.localStorage = prevLocalStorage;
  };
}

function makeMockCollection(
  options: {
    docs?: Array<Record<string, unknown>>;
    durableCount?: number;
  } = {},
) {
  let docs = [...(options.docs ?? [])];
  return {
    name: "songs",
    getAllRaw: () => docs,
    getLocalFieldNames: () => new Set<string>(),
    _countStored: async () => options.durableCount ?? docs.length,
    _mergeBatchFromServer: async (incoming: Array<Record<string, unknown>>) => {
      docs = [...docs, ...incoming];
    },
    _purgeIds: async (ids: string[]) => {
      docs = docs.filter((doc) => !ids.includes(String(doc.id)));
    },
    setDocs: (next: Array<Record<string, unknown>>) => {
      docs = next;
    },
  };
}

function makeMockDb(options: Parameters<typeof makeMockCollection>[0] = {}) {
  return { songs: makeMockCollection(options) };
}

function waitFor(predicate: () => boolean, timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      if (predicate()) {
        resolve();
        return;
      }
      if (Date.now() - started > timeoutMs) {
        reject(new Error("Timed out waiting for condition"));
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

const storage = {
  checkpointDbName: () => "test-cp-db",
  checkpointLsPrefix: () => "test-cp:",
  epochLsKey: () => "test-epoch",
};

describe("createReplicationManager onSyncError", () => {
  let restoreShims: (() => void) | null = null;
  let originalConsoleError: typeof console.error;

  beforeEach(() => {
    resetReplicationManager();
    restoreShims = installBrowserShims();
    originalConsoleError = console.error;
  });

  afterEach(() => {
    resetReplicationManager();
    restoreShims?.();
    console.error = originalConsoleError;
  });

  it("retries immediately without logging when onSyncError returns retry", async () => {
    let calls = 0;
    let errorLogs = 0;
    console.error = () => {
      errorLogs++;
    };

    const manager = createReplicationManager({
      db: makeMockDb(),
      collections: [{ name: "songs", wave: 0 }],
      orgSlug: "test-org",
      canSync: () => true,
      storage,
      http: {
        request: async <T>() => {
          calls++;
          if (calls === 1) {
            throw Object.assign(new Error("Workspace required"), {
              status: 403,
              code: "WORKSPACE_REQUIRED",
            });
          }
          return { documents: [], checkpoint: null } as T;
        },
      },
      onSyncError: async (_err, { canRetry }) => (canRetry ? "retry" : "handled"),
    });

    const synced = new Promise<void>((resolve) => {
      const sub = manager.status$.subscribe((status) => {
        if (status === "synced") {
          sub.unsubscribe();
          resolve();
        }
      });
    });

    manager.start();
    await synced;

    assert.equal(calls, 2);
    assert.equal(errorLogs, 0);
    assert.equal(manager.getStatus(), "synced");
  });

  it("suppresses console.error and error status when onSyncError returns handled", async () => {
    let errorLogs = 0;
    console.error = () => {
      errorLogs++;
    };
    const seenCanRetry: boolean[] = [];
    let settled!: () => void;
    const done = new Promise<void>((resolve) => {
      settled = resolve;
    });

    const manager = createReplicationManager({
      db: makeMockDb(),
      collections: [{ name: "songs", wave: 0 }],
      orgSlug: "test-org",
      canSync: () => true,
      storage,
      http: {
        request: async () => {
          throw Object.assign(new Error("Workspace required"), {
            status: 403,
            code: "WORKSPACE_REQUIRED",
          });
        },
      },
      onSyncError: async (_err, { canRetry }) => {
        seenCanRetry.push(canRetry);
        if (canRetry) return "retry";
        manager.stop();
        settled();
        return "handled";
      },
    });

    manager.start();
    await done;

    assert.deepEqual(seenCanRetry, [true, false]);
    assert.equal(errorLogs, 0);
    assert.notEqual(manager.getStatus(), "error");
  });
});

describe("createReplicationManager lifecycle readiness", () => {
  let restoreShims: (() => void) | null = null;

  beforeEach(() => {
    resetReplicationManager();
    restoreShims = installBrowserShims();
  });

  afterEach(() => {
    resetReplicationManager();
    restoreShims?.();
    restoreShims = null;
  });

  function makeManager(
    overrides: Partial<Parameters<typeof createReplicationManager>[0]> & {
      requests?: Array<{ path: string; body: unknown }>;
    } = {},
  ) {
    const requests: Array<{ path: string; body: unknown }> = [];
    const collection = makeMockCollection();
    const manager = createReplicationManager({
      db: { songs: collection } as never,
      collections: [{ name: "songs", wave: 0, push: false }],
      orgSlug: "test-org",
      canSync: () => ({ ready: true }),
      storage,
      http: {
        request: async <T>(path: string, init?: RequestInit) => {
          const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
          requests.push({ path, body });
          return { documents: [], checkpoint: null } as T;
        },
      },
      ...overrides,
    });
    return { manager, requests, collection };
  }

  it("blocks sync with an explicit readiness reason and never calls HTTP", async () => {
    let checks = 0;
    const { manager, requests } = makeManager({
      canSync: async () => {
        checks += 1;
        return { ready: false, reason: "org_mismatch", orgSlug: "test-org" };
      },
    });

    await manager.replicateNow();

    assert.equal(checks, 1);
    assert.equal(requests.length, 0);
    assert.equal(manager.getStatus(), "error");
  });

  it("keeps boolean canSync refusal as an explicit blocked state", async () => {
    const statuses: ReplicationSyncState[] = [];
    let checks = 0;
    const { manager, requests } = makeManager({
      canSync: () => {
        checks += 1;
        return false;
      },
    });
    const sub = manager.status$.subscribe((status) => statuses.push(status));

    await manager.replicateNow();
    sub.unsubscribe();

    assert.equal(checks, 1);
    assert.equal(requests.length, 0);
    assert.equal(statuses.at(-1), "error");
  });

  it("recovers from a db_unavailable readiness after backend recovery", async () => {
    let checks = 0;
    let errorEvents = 0;
    const { manager, requests } = makeManager({
      canSync: async () => {
        checks += 1;
        if (checks === 1) {
          return {
            ready: false,
            reason: "db_unavailable",
            orgSlug: "test-org",
            error: createConnectionClosedError("canSync"),
          };
        }
        return { ready: true };
      },
    });
    const synced = new Promise<void>((resolve) => {
      const sub = manager.status$.subscribe((status) => {
        if (status === "error") errorEvents += 1;
        if (status === "synced" && requests.length > 0) {
          sub.unsubscribe();
          resolve();
        }
      });
    });

    manager.start();
    await synced;

    assert.equal(checks, 2);
    assert.equal(requests.length, 1);
    assert.equal(errorEvents, 1);
    assert.equal(manager.getStatus(), "synced");
  });

  it("pauses on a connection-closed sync error and retries after backoff without a loop", async () => {
    let requestCount = 0;
    const { manager } = makeManager({
      http: {
        request: async <T>() => {
          requestCount += 1;
          if (requestCount === 1) throw createConnectionClosedError("pull");
          return { documents: [], checkpoint: null } as T;
        },
      },
    });
    const synced = new Promise<void>((resolve) => {
      const sub = manager.status$.subscribe((status) => {
        if (status === "synced" && requestCount >= 2) {
          sub.unsubscribe();
          resolve();
        }
      });
    });

    manager.start();
    await waitFor(() => manager.getStatus() === "error");
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(requestCount, 1);

    await synced;
    assert.equal(requestCount, 2);
  });

  it("detects a durable wipe when memory is empty and stored counts are zero", async () => {
    localStorage.setItem(storage.epochLsKey(), "1");
    let forceSeen: boolean | null = null;
    let allowed = false;
    const { manager, requests, collection } = makeManager({
      canSync: () => {
        allowed = true;
        return { ready: true };
      },
      onAfterSync: ({ forceFullPull }) => {
        forceSeen = forceFullPull;
      },
    });
    collection.setDocs([]);

    await manager.replicateNow();

    assert.equal(allowed, true);
    assert.equal(forceSeen, true);
    assert.equal(requests[0]?.body != null, true);
  });

  it("does not false-wipe when memory is empty but durable IDB still has documents", async () => {
    localStorage.setItem(storage.epochLsKey(), "1");
    let forceSeen: boolean | null = null;
    const collection = makeMockCollection({ docs: [], durableCount: 4 });
    const manager = createReplicationManager({
      db: { songs: collection } as never,
      collections: [{ name: "songs", wave: 0, push: false }],
      orgSlug: "test-org",
      canSync: () => ({ ready: true }),
      storage,
      http: {
        request: async <T>() => ({ documents: [], checkpoint: null }) as T,
      },
      onAfterSync: ({ forceFullPull }) => {
        forceSeen = forceFullPull;
      },
    });

    await manager.replicateNow();

    assert.equal(forceSeen, false);
  });

  it("stops and drains an in-flight sync cycle before resetting local data", async () => {
    let release: (() => void) | null = null;
    let calls = 0;
    const { manager } = makeManager({
      http: {
        request: async <T>() => {
          calls += 1;
          return new Promise<T>((resolve) => {
            release = () => resolve({ documents: [], checkpoint: null } as T);
          });
        },
      },
    });

    const sync = manager.replicateNow();
    await waitFor(() => calls === 1);

    manager.stop();
    let drained = false;
    const drain = manager.drain().then(() => {
      drained = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(drained, false);

    release!();
    await Promise.all([sync, drain]);
    assert.equal(drained, true);
    assert.equal(calls, 1);
  });

  it("blocks a permission-denied pull collection and continues syncing the rest", async () => {
    const requested: string[] = [];
    let settle!: () => void;
    const done = new Promise<void>((resolve) => {
      settle = resolve;
    });
    const songs = makeMockCollection();
    const folders = makeMockCollection();
    const manager = createReplicationManager({
      db: { songs, folders } as never,
      collections: [
        { name: "songs", wave: 0, push: false },
        { name: "folders", wave: 0, push: false },
      ],
      orgSlug: "test-org",
      canSync: () => ({ ready: true }),
      storage,
      http: {
        request: async <T>(path: string) => {
          requested.push(path);
          if (path.endsWith("/songs/pull")) {
            throw Object.assign(new Error("Forbidden"), {
              status: 403,
              code: "forbidden",
            });
          }
          return { documents: [], checkpoint: null } as T;
        },
      },
    });

    const sub = manager.status$.subscribe((status) => {
      if (status === "synced") {
        sub.unsubscribe();
        settle();
      }
    });
    manager.start();
    await done;
    manager.stop();

    const songRequests = requested.filter((p) => p.endsWith("/songs/pull"));
    const folderRequests = requested.filter((p) => p.endsWith("/folders/pull"));
    assert.equal(songRequests.length, 1);
    assert.ok(folderRequests.length >= 1);
  });

  it("single-flights concurrent sync callers and coalesces a follow-up cycle", async () => {
    let active = 0;
    let maxActive = 0;
    let starts = 0;
    let release: (() => void) | null = null;
    const { manager } = makeManager({
      http: {
        request: async <T>() => {
          starts += 1;
          active += 1;
          maxActive = Math.max(maxActive, active);
          return new Promise<T>((resolve) => {
            release = () => {
              active -= 1;
              resolve({ documents: [], checkpoint: null } as T);
            };
          });
        },
      },
    });

    const first = manager.replicateNow();
    await waitFor(() => starts === 1);
    const second = manager.replicateNow();
    assert.equal(starts, 1);

    release!();
    await waitFor(() => starts === 2);
    release!();
    await Promise.all([first, second]);

    assert.equal(maxActive, 1);
    assert.equal(starts, 2);
  });
});
