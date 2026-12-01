// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, it } from "node:test";
import {
  createMemoryStorage,
  StorageAccessDeniedError,
  StorageError,
  StorageNotFoundError,
} from "../src/index.js";

const bytesOf = async (stream: ReadableStream<Uint8Array>) =>
  new Uint8Array(await new Response(stream).arrayBuffer());

async function nodeBytes(stream: Readable): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) {
    chunks.push(
      typeof chunk === "string" ? new TextEncoder().encode(chunk) : new Uint8Array(chunk),
    );
  }
  return new Uint8Array(Buffer.concat(chunks));
}

describe("memory storage body handling", () => {
  it("accepts Uint8Array, Blob, Node Readable, and web ReadableStream bodies", async () => {
    const tenant = createMemoryStorage().forTenant(`bodies-${crypto.randomUUID()}`);
    const cases: Array<[string, Parameters<typeof tenant.upload>[0]["body"], number[]]> = [
      ["bytes", new Uint8Array([1, 2, 3]), [1, 2, 3]],
      ["blob", new Blob(["hello"]), [104, 101, 108, 108, 111]],
      ["node", Readable.from([new Uint8Array([4, 5]), "ab"]), [4, 5, 97, 98]],
      [
        "web",
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array([6]));
            controller.enqueue(new Uint8Array([7, 8]));
            controller.close();
          },
        }),
        [6, 7, 8],
      ],
    ];
    for (const [key, body, expected] of cases) {
      const stored = await tenant.upload({ key, body });
      assert.equal(stored.size, expected.length);
      assert.deepEqual([...(await bytesOf(await tenant.download(key)))], expected);
    }
  });

  it("snapshots bytes and metadata instead of aliasing caller buffers", async () => {
    const tenant = createMemoryStorage().forTenant(`aliasing-${crypto.randomUUID()}`);
    const body = new Uint8Array([1, 2]);
    const metadata = { owner: "first" };
    const stored = await tenant.upload({ key: "file", body, metadata });
    body[0] = 99;
    metadata.owner = "mutated";
    stored.metadata.owner = "mutated-again";
    const head = await tenant.head("file");
    assert.deepEqual([...(await bytesOf(await tenant.download("file")))], [1, 2]);
    assert.equal(head?.metadata.owner, "first");
    head!.metadata.owner = "mutated-head";
    assert.equal((await tenant.head("file"))?.metadata.owner, "first");
  });

  it("stores Readable content type and metadata without sharing references", async () => {
    const tenant = createMemoryStorage().forTenant(`meta-${crypto.randomUUID()}`);
    const source = { origin: "import", batch: "1" };
    await tenant.upload({
      key: "songs/hymn.txt",
      body: new TextEncoder().encode("verse"),
      contentType: "text/plain; charset=utf-8",
      metadata: source,
    });
    source.origin = "changed";
    const head = await tenant.head("songs/hymn.txt");
    assert.equal(head?.contentType, "text/plain; charset=utf-8");
    assert.deepEqual(head?.metadata, { origin: "import", batch: "1" });
    assert.ok(head?.lastModified instanceof Date);
  });

  it("serves Node readable streams that match the downloaded bytes", async () => {
    const tenant = createMemoryStorage().forTenant(`node-${crypto.randomUUID()}`);
    await tenant.upload({ key: "doc.txt", body: new TextEncoder().encode("line one\nline two") });
    const stream = await tenant.downloadNode("doc.txt");
    assert.deepEqual(
      [...(await nodeBytes(stream))],
      [...new TextEncoder().encode("line one\nline two")],
    );
  });
});

describe("memory storage keys and tenants", () => {
  it("normalizes leading and trailing slashes", async () => {
    const tenant = createMemoryStorage().forTenant(`keys-${crypto.randomUUID()}`);
    await tenant.upload({ key: "/songs/one.txt/", body: new Uint8Array([1]) });
    assert.equal(await tenant.exists("songs/one.txt"), true);
    assert.equal(await tenant.exists("/songs/one.txt/"), true);
    await tenant.delete("/songs/one.txt/");
    assert.equal(await tenant.exists("songs/one.txt"), false);
  });

  it("rejects empty, dot, parent, and NUL keys", async () => {
    const tenant = createMemoryStorage().forTenant(`bad-keys-${crypto.randomUUID()}`);
    for (const key of ["", "/", "///", ".", "..", "../escape", "a/../b", "a/./b", "a\0b"]) {
      await assert.rejects(
        tenant.upload({ key, body: new Uint8Array([1]) }),
        { code: "INVALID_INPUT" },
        key || "<empty>",
      );
    }
  });

  it("rejects blank, slash-containing, dot, and parent tenant ids", () => {
    const storage = createMemoryStorage();
    for (const tenant of ["", " ", "\t", "/", "a/b", ".", ".."]) {
      assert.throws(
        () => storage.forTenant(tenant),
        { code: "INVALID_INPUT" },
        tenant || "<empty>",
      );
    }
  });

  it("keeps equal keys isolated per tenant", async () => {
    const storage = createMemoryStorage();
    const a = storage.forTenant(`a-${crypto.randomUUID()}`);
    const b = storage.forTenant(`b-${crypto.randomUUID()}`);
    await a.upload({ key: "shared", body: new Uint8Array([1]) });
    await b.upload({ key: "shared", body: new Uint8Array([2]) });
    assert.deepEqual([...(await bytesOf(await a.download("shared")))], [1]);
    assert.deepEqual([...(await bytesOf(await b.download("shared")))], [2]);
    await a.delete("shared");
    assert.equal(await a.exists("shared"), false);
    assert.equal(await b.exists("shared"), true);
  });
});

describe("memory storage listing", () => {
  it("lists a tenant in stable key order and isolates prefixes", async () => {
    const tenant = createMemoryStorage().forTenant(`list-${crypto.randomUUID()}`);
    await tenant.upload({ key: "songs/b", body: new Uint8Array([2]) });
    await tenant.upload({ key: "songs/a", body: new Uint8Array([1]) });
    await tenant.upload({ key: "songstress/c", body: new Uint8Array([3]) });
    await tenant.upload({ key: "other", body: new Uint8Array([4]) });

    assert.deepEqual(
      (await tenant.list()).objects.map((item) => item.key),
      ["other", "songs/a", "songs/b", "songstress/c"],
    );
    assert.deepEqual(
      (await tenant.list({ prefix: "songs" })).objects.map((item) => item.key),
      ["songs/a", "songs/b"],
    );
    assert.deepEqual(
      (await tenant.list({ prefix: "songs/" })).objects.map((item) => item.key),
      ["songs/a", "songs/b"],
    );
    assert.deepEqual((await tenant.list({ prefix: "song" })).objects, []);
  });

  it("paginates with cursor values that are safe to feed back", async () => {
    const tenant = createMemoryStorage().forTenant(`page-${crypto.randomUUID()}`);
    for (const key of ["page/a", "page/b", "page/c", "page/d"]) {
      await tenant.upload({ key, body: new Uint8Array([key.charCodeAt(5)]) });
    }
    const first = await tenant.list({ prefix: "page", limit: 2 });
    assert.deepEqual(
      first.objects.map((item) => item.key),
      ["page/a", "page/b"],
    );
    assert.ok(first.nextCursor);
    const second = await tenant.list({ cursor: first.nextCursor, limit: 2 });
    assert.deepEqual(
      second.objects.map((item) => item.key),
      ["page/c", "page/d"],
    );
    assert.equal(second.nextCursor, undefined);
    const empty = await tenant.list({ prefix: "missing" });
    assert.deepEqual(empty, { objects: [] });
  });

  it("copies metadata and bytes without aliasing the source", async () => {
    const tenant = createMemoryStorage().forTenant(`copy-${crypto.randomUUID()}`);
    await tenant.upload({
      key: "source",
      body: new Uint8Array([9]),
      contentType: "application/x-test",
      metadata: { tag: "one" },
    });
    const copied = await tenant.copy("source", "destination");
    assert.equal(copied.key, "destination");
    assert.equal(copied.contentType, "application/x-test");
    copied.metadata.tag = "two";
    assert.equal((await tenant.head("destination"))?.metadata.tag, "one");
    assert.equal((await tenant.head("source"))?.metadata.tag, "one");
    await assert.rejects(tenant.copy("missing", "target"), { code: "NOT_FOUND" });
  });
});

describe("memory storage multipart uploads", () => {
  it("sorts, overwrites duplicate parts, and preserves multipart metadata", async () => {
    const tenant = createMemoryStorage().forTenant(`mp-${crypto.randomUUID()}`);
    const upload = await tenant.createMultipartUpload({
      key: "large.bin",
      contentType: "application/octet-stream",
      metadata: { origin: "multipart" },
    });
    const partTwo = await tenant.uploadMultipartPart(upload, 2, new Uint8Array([2]));
    const firstTwo = await tenant.uploadMultipartPart(upload, 1, new Uint8Array([1]));
    await tenant.uploadMultipartPart(upload, 2, new Uint8Array([9]));
    const first = await tenant.uploadMultipartPart(upload, 1, new Uint8Array([7]));
    const stored = await tenant.completeMultipartUpload(upload, [partTwo, first]);
    assert.equal(stored.contentType, "application/octet-stream");
    assert.deepEqual(stored.metadata, { origin: "multipart" });
    assert.notEqual(partTwo.etag, firstTwo.etag);
    const merged = await bytesOf(await tenant.download("large.bin"));
    assert.deepEqual([...merged], [7, 9]);
  });

  it("rounds trip part etags as sha256 digests", async () => {
    const tenant = createMemoryStorage().forTenant(`etag-${crypto.randomUUID()}`);
    const upload = await tenant.createMultipartUpload({ key: "part.bin" });
    const part = await tenant.uploadMultipartPart(upload, 1, new TextEncoder().encode("hello"));
    assert.equal(part.etag, "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  });

  it("rejects unknown uploads, wrong keys, and invalid part numbers", async () => {
    const storage = createMemoryStorage();
    const owner = storage.forTenant(`mp-owner-${crypto.randomUUID()}`);
    const other = storage.forTenant(`mp-other-${crypto.randomUUID()}`);
    const upload = await owner.createMultipartUpload({ key: "file.bin" });
    for (const part of [0, -1, 1.5, 10_001, Number.NaN]) {
      await assert.rejects(owner.uploadMultipartPart(upload, part, new Uint8Array([1])), {
        code: "INVALID_INPUT",
      });
      await assert.rejects(owner.createMultipartPartUrl(upload, part), { code: "INVALID_INPUT" });
    }
    await assert.rejects(other.uploadMultipartPart(upload, 1, new Uint8Array([1])), {
      code: "UPLOAD_NOT_FOUND",
    });
    await assert.rejects(
      owner.uploadMultipartPart({ ...upload, key: "other.bin" }, 1, new Uint8Array()),
      {
        code: "UPLOAD_NOT_FOUND",
      },
    );
    await assert.rejects(owner.completeMultipartUpload({ ...upload, key: "other.bin" }, []), {
      code: "UPLOAD_NOT_FOUND",
    });
  });

  it("refuses to complete with a missing part and can still finish afterwards", async () => {
    const tenant = createMemoryStorage().forTenant(`mp-missing-${crypto.randomUUID()}`);
    const upload = await tenant.createMultipartUpload({ key: "assembly.bin" });
    const first = await tenant.uploadMultipartPart(upload, 1, new Uint8Array([1]));
    const second = await tenant.uploadMultipartPart(upload, 2, new Uint8Array([2]));
    await assert.rejects(
      tenant.completeMultipartUpload(upload, [first, { partNumber: 3, etag: "missing" }]),
      { code: "INVALID_INPUT" },
    );
    await tenant.completeMultipartUpload(upload, [first, second]);
    assert.equal(await tenant.exists("assembly.bin"), true);
  });

  it("provides expiring part URLs and forgets aborted uploads", async () => {
    const tenant = createMemoryStorage().forTenant(`mp-url-${crypto.randomUUID()}`);
    const upload = await tenant.createMultipartUpload({ key: "file.bin" });
    const url = await tenant.createMultipartPartUrl(upload, 1, { expiresInSeconds: 60 });
    assert.equal(url.method, "PUT");
    assert.equal(url.url, `memory://multipart/${upload.uploadId}/1`);
    assert.ok(url.expiresAt.getTime() > Date.now());
    await tenant.abortMultipartUpload(upload);
    await tenant.abortMultipartUpload(upload);
    await assert.rejects(tenant.uploadMultipartPart(upload, 1, new Uint8Array([1])), {
      code: "UPLOAD_NOT_FOUND",
    });
  });

  it("accepts an empty part list and stores an empty object", async () => {
    const tenant = createMemoryStorage().forTenant(`mp-empty-${crypto.randomUUID()}`);
    const upload = await tenant.createMultipartUpload({ key: "empty.bin" });
    const stored = await tenant.completeMultipartUpload(upload, []);
    assert.equal(stored.size, 0);
    assert.equal((await bytesOf(await tenant.download("empty.bin"))).byteLength, 0);
  });
});

describe("memory storage presigned URLs", () => {
  it("returns stable PUT upload URLs with branding headers and default expiry", async () => {
    const tenantId = `url-${crypto.randomUUID()}`;
    const tenant = createMemoryStorage().forTenant(tenantId);
    const url = await tenant.createUploadUrl("songs/one song.txt", {
      contentType: "text/plain",
      contentDisposition: "attachment",
    });
    assert.equal(url.method, "PUT");
    assert.equal(
      url.url,
      `memory://upload/${encodeURIComponent(`${tenantId}/songs/one song.txt`)}?expires=900`,
    );
    assert.deepEqual(url.headers, {
      "content-type": "text/plain",
      "content-disposition": "attachment",
    });
    assert.ok(url.expiresAt.getTime() > Date.now());
  });

  it("requires existing objects for download URLs and honours custom expiry", async () => {
    const tenant = createMemoryStorage().forTenant(`dl-${crypto.randomUUID()}`);
    await assert.rejects(tenant.createDownloadUrl("missing"), { code: "NOT_FOUND" });
    await tenant.upload({ key: "file", body: new Uint8Array([1]) });
    const url = await tenant.createDownloadUrl("file", {
      expiresInSeconds: 5,
      contentType: "image/png",
    });
    assert.equal(url.method, "GET");
    assert.match(url.url, /expires=5$/);
    assert.deepEqual(url.headers, { "content-type": "image/png" });
    assert.ok(url.expiresAt.getTime() <= Date.now() + 6_000);
  });
});

describe("memory storage deletion and errors", () => {
  it("treats missing deletes and empty deleteMany calls as no-ops", async () => {
    const tenant = createMemoryStorage().forTenant(`delete-${crypto.randomUUID()}`);
    await tenant.delete("never-existed");
    await tenant.deleteMany([]);
    assert.equal(await tenant.exists("never-existed"), false);
    assert.equal(await tenant.head("never-existed"), null);
  });

  it("exposes typed error classes with causes", () => {
    const cause = new Error("root");
    const notFound = new StorageNotFoundError("songs/1", cause);
    assert.equal(notFound.name, "StorageNotFoundError");
    assert.equal(notFound.code, "NOT_FOUND");
    assert.equal(notFound.cause, cause);
    assert.match(notFound.message, /songs\/1/);

    const denied = new StorageAccessDeniedError("nope", cause);
    assert.equal(denied.code, "ACCESS_DENIED");
    assert.equal(denied.message, "nope");
    assert.equal(new StorageAccessDeniedError().message, "Storage access denied");

    const provider = new StorageError("PROVIDER_ERROR", "boom", cause);
    assert.equal(provider.name, "StorageError");
    assert.equal(provider.cause, cause);
  });

  it("throws typed errors when reading or describing missing objects", async () => {
    const tenant = createMemoryStorage().forTenant(`missing-${crypto.randomUUID()}`);
    await assert.rejects(tenant.download("missing"), { code: "NOT_FOUND" });
    await assert.rejects(tenant.downloadNode("missing"), { code: "NOT_FOUND" });
    await assert.rejects(tenant.copy("missing", "copy"), { code: "NOT_FOUND" });
  });
});
