// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  createReplicationManager,
  resetReplicationManager,
} from "../src/replication/createManager.js";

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

function makeMockDb() {
  return {
    songs: {
      name: "songs",
      getAllRaw: () => [],
      getLocalFieldNames: () => new Set<string>(),
      applyRemoteDocs: async () => {},
    },
  };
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
