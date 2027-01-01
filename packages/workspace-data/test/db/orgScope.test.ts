// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  ensureOrgScopedData,
  getLocalOrgSlug,
  getOrgScopeReadiness,
  META_ORG_SLUG_KEY,
  META_PENDING_BACKUP_PREFIX,
  META_PRINCIPAL_ID_KEY,
  META_STORE,
  type MetaRow,
} from "@hosanna/workspace-data/db/orgScope";
import { getWorkspaceSyncReadiness } from "@hosanna/workspace-data/db/replicationConfig";
import { PROD_CHECKPOINT_LS_PREFIX, PROD_EPOCH_LS_KEY } from "@hosanna/workspace-data/db/dbNames";
import type { HosanaDatabase } from "@hosanna/workspace-data/db/database";

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mock = {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: mock,
    configurable: true,
    writable: true,
  });
  return mock;
}

function makeMetaIdb(rows: Map<string, MetaRow>, closed = false): IDBDatabase {
  return {
    transaction() {
      if (closed) {
        const err = new Error("The database connection is closing.");
        err.name = "InvalidStateError";
        throw err;
      }
      const tx: Record<string, unknown> = {
        error: null,
        oncomplete: null,
        onerror: null,
        onabort: null,
      };
      tx.objectStore = () => ({
        get(key: string) {
          const req: Record<string, unknown> = {
            result: undefined,
            error: null,
            onsuccess: null,
            onerror: null,
          };
          queueMicrotask(() => {
            req.result = rows.get(key);
            (req.onsuccess as (() => void) | null)?.();
          });
          return req;
        },
        put(row: MetaRow) {
          rows.set(row.key, row);
          return {};
        },
        delete(key: string) {
          rows.delete(key);
          return {};
        },
      });
      queueMicrotask(() => {
        (tx.oncomplete as (() => void) | null)?.();
      });
      return tx;
    },
  } as unknown as IDBDatabase;
}

const COLLECTION_NAMES = [
  "songs",
  "folders",
  "collections",
  "services",
  "agendaEvents",
  "responsibilityDefinitions",
  "availabilityBlockouts",
] as const;

function makeMockDatabase(
  options: { slug?: string | null; docs?: Record<string, number>; closed?: boolean } = {},
) {
  const meta = new Map<string, MetaRow>();
  if (options.slug) meta.set(META_ORG_SLUG_KEY, { key: META_ORG_SLUG_KEY, value: options.slug });
  const idb = makeMetaIdb(meta, options.closed);
  const removed: Record<string, number> = {};
  const collections: Record<string, { getAllRaw: () => unknown[]; remove: () => Promise<void> }> =
    {};
  for (const name of COLLECTION_NAMES) {
    let docs = Array.from({ length: options.docs?.[name] ?? 0 }, (_, index) => ({
      id: `${name}-${index}`,
    }));
    collections[name] = {
      getAllRaw: () => docs,
      remove: async () => {
        removed[name] = (removed[name] ?? 0) + 1;
        docs = [];
      },
    };
  }
  const db = {
    ...collections,
    _idb: idb,
    _connection: { resolve: async () => idb },
  } as unknown as HosanaDatabase;
  return {
    db,
    meta,
    removed,
    totalRemoved: () => Object.values(removed).reduce((a, b) => a + b, 0),
  };
}

describe("organization scope durability", () => {
  beforeEach(() => {
    installMemoryLocalStorage();
  });

  it("binds a missing slug on first init without deleting usable local docs", async () => {
    const { db, meta, totalRemoved } = makeMockDatabase({
      slug: null,
      docs: { songs: 2, folders: 1 },
    });

    const readinessBefore = await getWorkspaceSyncReadiness(db, "grace-church");
    assert.deepEqual(readinessBefore, {
      ready: false,
      reason: "org_unbound",
      orgSlug: "grace-church",
    });

    const result = await ensureOrgScopedData(db, "grace-church");
    assert.deepEqual(result, { matched: true, cleared: false, state: "adopted" });
    assert.equal(await getLocalOrgSlug(db), "grace-church");
    assert.equal(totalRemoved(), 0);
    assert.equal(db.songs.getAllRaw().length, 2);
    assert.equal(db.folders.getAllRaw().length, 1);
    assert.deepEqual(meta.get(META_ORG_SLUG_KEY), {
      key: META_ORG_SLUG_KEY,
      value: "grace-church",
    });

    assert.deepEqual(await ensureOrgScopedData(db, "grace-church"), {
      matched: true,
      cleared: false,
      state: "matched",
    });
    assert.deepEqual(await getWorkspaceSyncReadiness(db, "grace-church"), { ready: true });
  });

  it("clears every collection and replication state on a genuine org switch", async () => {
    const { db, totalRemoved } = makeMockDatabase({
      slug: "org-a",
      docs: {
        songs: 1,
        folders: 1,
        collections: 1,
        services: 1,
        agendaEvents: 1,
        responsibilityDefinitions: 1,
        availabilityBlockouts: 1,
      },
    });
    localStorage.setItem(PROD_EPOCH_LS_KEY, "1");
    localStorage.setItem(`${PROD_CHECKPOINT_LS_PREFIX}_songs`, "{}");
    localStorage.setItem("unrelated_key", "keep");

    const readinessBefore = await getWorkspaceSyncReadiness(db, "org-b");
    assert.deepEqual(readinessBefore, {
      ready: false,
      reason: "org_mismatch",
      orgSlug: "org-b",
    });

    const result = await ensureOrgScopedData(db, "org-b");
    assert.deepEqual(result, { matched: true, cleared: true, state: "switched" });
    assert.equal(totalRemoved(), 7);
    assert.equal(await getLocalOrgSlug(db), "org-b");
    assert.equal(localStorage.getItem(PROD_EPOCH_LS_KEY), null);
    assert.equal(localStorage.getItem(`${PROD_CHECKPOINT_LS_PREFIX}_songs`), null);
    assert.equal(localStorage.getItem("unrelated_key"), "keep");
    assert.deepEqual(await getWorkspaceSyncReadiness(db, "org-a"), {
      ready: false,
      reason: "org_mismatch",
      orgSlug: "org-a",
    });
  });

  it("clears leftovers and removes the slug when no active organization is present", async () => {
    const { db, meta, totalRemoved } = makeMockDatabase({
      slug: "org-a",
      docs: { songs: 1 },
    });

    const result = await ensureOrgScopedData(db, null);
    assert.deepEqual(result, { matched: false, cleared: true, state: "unbound" });
    assert.equal(totalRemoved(), 7);
    assert.equal(meta.has(META_ORG_SLUG_KEY), false);
    assert.equal(await getLocalOrgSlug(db), null);
    assert.deepEqual(await getOrgScopeReadiness(db, "  "), { state: "org_missing" });
  });

  it("reports database unavailability and propagates errors instead of clearing data", async () => {
    const { db, totalRemoved } = makeMockDatabase({
      slug: null,
      docs: { songs: 3 },
      closed: true,
    });

    const readiness = await getWorkspaceSyncReadiness(db, "grace-church");
    assert.equal(readiness.ready, false);
    if (!readiness.ready) {
      assert.equal(readiness.reason, "db_unavailable");
      assert.equal(readiness.orgSlug, "grace-church");
      assert.ok(readiness.error);
    }

    const scopeReadiness = await getOrgScopeReadiness(db, "grace-church");
    assert.equal(scopeReadiness.state, "db_unavailable");

    await assert.rejects(() => ensureOrgScopedData(db, "grace-church"), {
      name: "ConnectionClosedError",
    });
    assert.equal(totalRemoved(), 0);
    assert.equal(db.songs.getAllRaw().length, 3);
  });

  it("keeps a fresh workspace unbound until ensure stamps it", async () => {
    const { db, totalRemoved } = makeMockDatabase({ slug: null });
    assert.deepEqual(await getOrgScopeReadiness(db, "grace-church"), {
      state: "org_unbound",
      orgSlug: "grace-church",
    });
    assert.equal(totalRemoved(), 0);
  });

  it("maps readiness for a matching workspace and demo mode", async () => {
    const { db } = makeMockDatabase({ slug: "grace-church" });
    assert.deepEqual(await getOrgScopeReadiness(db, "grace-church"), {
      state: "ready",
      orgSlug: "grace-church",
    });
    assert.deepEqual(await getWorkspaceSyncReadiness(db, null), {
      ready: false,
      reason: "org_missing",
    });
  });

  it("quarantines pending local docs into a meta backup on same-org principal switch", async () => {
    const { db, meta, totalRemoved } = makeMockDatabase({
      slug: "grace-church",
      docs: { songs: 2, folders: 1 },
    });
    meta.set(META_PRINCIPAL_ID_KEY, {
      key: META_PRINCIPAL_ID_KEY,
      value: "user-a",
    });
    localStorage.setItem(PROD_EPOCH_LS_KEY, "1");

    const result = await ensureOrgScopedData(db, "grace-church", {
      principalId: "user-b",
    });

    assert.equal(result.matched, true);
    assert.equal(result.cleared, true);
    assert.equal(result.state, "principal_switched");
    assert.equal(result.backedUpDocs, 3);
    assert.ok(result.backupKey?.startsWith(`${META_PENDING_BACKUP_PREFIX}grace-church:user-a:`));
    assert.equal(totalRemoved(), 7);
    assert.equal(db.songs.getAllRaw().length, 0);
    assert.equal(localStorage.getItem(PROD_EPOCH_LS_KEY), null);
    assert.deepEqual(meta.get(META_PRINCIPAL_ID_KEY), {
      key: META_PRINCIPAL_ID_KEY,
      value: "user-b",
    });

    const backupRow = meta.get(result.backupKey!);
    assert.ok(backupRow);
    const backup = JSON.parse(backupRow.value) as {
      orgSlug: string;
      previousPrincipalId: string;
      nextPrincipalId: string;
      collections: Record<string, unknown[]>;
    };
    assert.equal(backup.orgSlug, "grace-church");
    assert.equal(backup.previousPrincipalId, "user-a");
    assert.equal(backup.nextPrincipalId, "user-b");
    assert.equal(backup.collections.songs?.length, 2);
    assert.equal(backup.collections.folders?.length, 1);
  });

  it("aborts a principal switch before clearing when a newer transition starts", async () => {
    const { db, meta, totalRemoved } = makeMockDatabase({
      slug: "grace-church",
      docs: { songs: 2 },
    });
    meta.set(META_PRINCIPAL_ID_KEY, {
      key: META_PRINCIPAL_ID_KEY,
      value: "user-a",
    });

    await assert.rejects(
      () =>
        ensureOrgScopedData(db, "grace-church", {
          principalId: "user-b",
          shouldAbort: () => true,
        }),
      { name: "LocalScopeAbortedError" },
    );

    assert.equal(totalRemoved(), 0);
    assert.equal(db.songs.getAllRaw().length, 2);
    assert.deepEqual(meta.get(META_PRINCIPAL_ID_KEY), {
      key: META_PRINCIPAL_ID_KEY,
      value: "user-a",
    });
  });

  it("exposes the meta store and slug key used by the main database", () => {
    assert.equal(META_STORE, "meta");
    assert.equal(META_ORG_SLUG_KEY, "orgSlug");
  });
});
