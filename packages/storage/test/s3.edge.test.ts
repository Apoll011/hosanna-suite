// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import { after, before, describe, it } from "node:test";
import { createS3Storage, createStorage } from "../src/index.js";

function withEnv<T>(vars: Record<string, string | undefined>, run: () => T): T {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(vars)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const LIST_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Name>bucket</Name><Prefix>tenant/</Prefix><KeyCount>1</KeyCount><MaxKeys>1000</MaxKeys>
  <IsTruncated>false</IsTruncated>
  <Contents><Key>tenant/a.txt</Key><LastModified>2026-01-01T00:00:00.000Z</LastModified><ETag>"e1"</ETag><Size>4</Size><StorageClass>STANDARD</StorageClass></Contents>
</ListBucketResult>`;

const INITIATE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<InitiateMultipartUploadResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Bucket>bucket</Bucket><Key>tenant/large.bin</Key><UploadId>upload-1</UploadId>
</InitiateMultipartUploadResult>`;

describe("S3 adapter against a local fake endpoint", () => {
  let server: Server;
  let storage: ReturnType<typeof createS3Storage>;
  const tenantId = "tenant";
  const tenant = () => storage.forTenant(tenantId);

  before(async () => {
    server = createServer((request, response) => {
      const url = request.url ?? "";
      if (request.method === "HEAD") {
        if (url.includes("/missing")) {
          response.writeHead(404);
          response.end();
          return;
        }
        response.writeHead(200, {
          "content-length": "5",
          "content-type": "text/plain",
          etag: '"abc123"',
          "last-modified": new Date("2026-01-02T03:04:05.000Z").toUTCString(),
          "x-amz-meta-origin": "fake",
        });
        response.end();
        return;
      }
      if (request.method === "GET" && url.includes("list-type=2")) {
        response.writeHead(200, { "content-type": "application/xml" });
        response.end(LIST_XML);
        return;
      }
      if (request.method === "GET") {
        if (url.includes("/missing")) {
          response.writeHead(404, { "content-type": "application/xml" });
          response.end("<Error><Code>NoSuchKey</Code><Message>missing</Message></Error>");
          return;
        }
        response.writeHead(200, { "content-type": "text/plain", "content-length": "5" });
        response.end("hello");
        return;
      }
      if (request.method === "POST" && url.includes("uploads")) {
        response.writeHead(200, { "content-type": "application/xml" });
        response.end(INITIATE_XML);
        return;
      }
      if (request.method === "PUT") {
        response.writeHead(200, { etag: '"uploaded-etag"' });
        response.end();
        return;
      }
      if (request.method === "DELETE") {
        response.writeHead(204);
        response.end();
        return;
      }
      response.writeHead(400);
      response.end();
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    storage = createS3Storage({
      bucket: "bucket",
      region: "us-east-1",
      endpoint: `http://127.0.0.1:${address.port}`,
      accessKeyId: "test-key",
      secretAccessKey: "test-secret",
      forcePathStyle: true,
      uploadUrlExpiresInSeconds: 300,
      downloadUrlExpiresInSeconds: 600,
    });
  });

  after(async () => {
    const closed = once(server, "close");
    server.close();
    server.closeAllConnections();
    await closed;
  });

  it("parses head metadata and strips ETag quotes", async () => {
    const head = await tenant().head("songs/one.txt");
    assert.ok(head);
    assert.equal(head.key, "songs/one.txt");
    assert.equal(head.size, 5);
    assert.equal(head.contentType, "text/plain");
    assert.equal(head.etag, "abc123");
    assert.equal(head.metadata.origin, "fake");
    assert.equal(head.lastModified?.toISOString(), "2026-01-02T03:04:05.000Z");
  });

  it("turns a 404 head into null and a 404 download into a typed error", async () => {
    assert.equal(await tenant().head("missing"), null);
    assert.equal(await tenant().exists("missing"), false);
    await assert.rejects(tenant().download("missing"), { code: "NOT_FOUND" });
  });

  it("downloads web and Node streams", async () => {
    const web = await tenant().download("songs/one.txt");
    assert.equal(await new Response(web).text(), "hello");
    const node = await tenant().downloadNode("songs/one.txt");
    const chunks: Buffer[] = [];
    for await (const chunk of node) chunks.push(Buffer.from(chunk));
    assert.equal(Buffer.concat(chunks).toString(), "hello");
  });

  it("lists with prefix and cursor options", async () => {
    const result = await tenant().list({ prefix: "a", limit: 10, cursor: "token" });
    assert.deepEqual(
      result.objects.map((item) => item.key),
      ["a.txt"],
    );
    assert.equal(result.objects[0]?.etag, "e1");
    assert.equal(result.nextCursor, undefined);
  });

  it("uploads through the lib-storage path and reports size and etag", async () => {
    const stored = await tenant().upload({
      key: "upload.bin",
      body: new Uint8Array([1, 2, 3]),
      contentType: "application/octet-stream",
      metadata: { origin: "upload" },
    });
    assert.equal(stored.key, "upload.bin");
    assert.equal(stored.size, 3);
    assert.equal(stored.etag, "uploaded-etag");
    assert.equal(stored.contentType, "application/octet-stream");
    assert.deepEqual(stored.metadata, { origin: "upload" });
  });

  it("starts multipart uploads and accepts parts", async () => {
    const upload = await tenant().createMultipartUpload({
      key: "large.bin",
      contentType: "application/octet-stream",
    });
    assert.deepEqual(upload, { uploadId: "upload-1", key: "large.bin" });
    const part = await tenant().uploadMultipartPart(upload, 3, new Uint8Array([1]));
    assert.deepEqual(part, { partNumber: 3, etag: '"uploaded-etag"' });
  });

  it("signs download, upload, and multipart URLs without extra expiry", async () => {
    const download = await tenant().createDownloadUrl("songs/one.txt", {
      contentType: "text/plain",
      contentDisposition: "attachment",
    });
    assert.equal(download.method, "GET");
    assert.match(download.url, /X-Amz-Expires=600/);
    assert.match(download.url, /response-content-type=text%2Fplain/);
    assert.ok(download.expiresAt.getTime() > Date.now());

    const upload = await tenant().createUploadUrl("songs/one.txt");
    assert.equal(upload.method, "PUT");
    assert.match(upload.url, /X-Amz-Expires=300/);

    const part = await tenant().createMultipartPartUrl(
      { uploadId: "upload-1", key: "large.bin" },
      2,
      { expiresInSeconds: 45 },
    );
    assert.equal(part.method, "PUT");
    assert.match(part.url, /partNumber=2/);
    assert.match(part.url, /X-Amz-Expires=45/);
  });

  it("deletes objects and omits an empty batch delete", async () => {
    await tenant().delete("songs/one.txt");
    await tenant().deleteMany([]);
  });
});

describe("S3 adapter validation before network calls", () => {
  const storage = createS3Storage({
    bucket: "bucket",
    region: "us-east-1",
    endpoint: "https://project.storage.supabase.co/storage/v1/s3",
    accessKeyId: "key",
    secretAccessKey: "secret",
    forcePathStyle: true,
  });

  it("rejects invalid tenant ids and keys", async () => {
    assert.throws(() => storage.forTenant(""), { code: "INVALID_INPUT" });
    assert.throws(() => storage.forTenant("a/b"), { code: "INVALID_INPUT" });
    const tenant = storage.forTenant("tenant");
    for (const key of ["", "..", "a/../b", "a\0b"]) {
      await assert.rejects(tenant.upload({ key, body: new Uint8Array([1]) }), {
        code: "INVALID_INPUT",
      });
      await assert.rejects(tenant.delete(key), { code: "INVALID_INPUT" });
      await assert.rejects(tenant.download(key), { code: "INVALID_INPUT" });
      await assert.rejects(tenant.downloadNode(key), { code: "INVALID_INPUT" });
      await assert.rejects(tenant.createDownloadUrl(key), { code: "INVALID_INPUT" });
      if (key) {
        await assert.rejects(tenant.list({ prefix: key }), { code: "INVALID_INPUT" });
      }
    }
    await assert.rejects(tenant.exists(".."), { code: "INVALID_INPUT" });
  });

  it("rejects invalid multipart part numbers before signing or sending", async () => {
    const tenant = storage.forTenant("tenant");
    const upload = { uploadId: "upload", key: "file.bin" };
    for (const part of [0, -1, 1.5, 10_001, Number.NaN]) {
      await assert.rejects(tenant.uploadMultipartPart(upload, part, new Uint8Array([1])), {
        code: "INVALID_INPUT",
      });
      await assert.rejects(tenant.createMultipartPartUrl(upload, part), {
        code: "INVALID_INPUT",
      });
    }
  });

  it("refuses presigned POST size policies on Supabase Storage", async () => {
    const tenant = storage.forTenant("tenant");
    await assert.rejects(tenant.createUploadUrl("file", { maxSizeBytes: 1024 }), {
      code: "INVALID_INPUT",
    });
  });
});

describe("createStorage factory", () => {
  it("defaults to memory when no provider is configured", async () => {
    const tenant = withEnv({ STORAGE_PROVIDER: undefined }, () =>
      createStorage().forTenant("tenant"),
    );
    await tenant.upload({ key: "file", body: new Uint8Array([1]) });
    assert.equal(await tenant.exists("file"), true);
  });

  it("honours an explicit memory provider even when env says s3", async () => {
    const tenant = withEnv({ STORAGE_PROVIDER: "s3", S3_BUCKET: "bucket" }, () =>
      createStorage({ provider: "memory" }).forTenant("tenant"),
    );
    await tenant.upload({ key: "file", body: new Uint8Array([1]) });
    assert.equal(await tenant.exists("file"), true);
  });

  it("throws when s3 is selected without a bucket", () => {
    withEnv({ STORAGE_PROVIDER: "s3", S3_BUCKET: undefined }, () => {
      assert.throws(() => createStorage(), /S3_BUCKET is required/);
    });
  });

  it("builds an s3 adapter from environment settings without contacting it", () => {
    withEnv(
      {
        STORAGE_PROVIDER: "s3",
        S3_BUCKET: "bucket",
        S3_REGION: "eu-west-1",
        S3_ENDPOINT: "http://127.0.0.1:9000",
        S3_ACCESS_KEY_ID: "key",
        S3_SECRET_ACCESS_KEY: "secret",
        S3_FORCE_PATH_STYLE: "true",
      },
      () => {
        const tenant = createStorage().forTenant("tenant");
        assert.equal(typeof tenant.upload, "function");
      },
    );
  });

  it("builds an s3 adapter from explicit config", () => {
    const tenant = createStorage({
      provider: "s3",
      bucket: "bucket",
      region: "us-east-1",
      accessKeyId: "key",
      secretAccessKey: "secret",
    }).forTenant("tenant");
    assert.equal(typeof tenant.list, "function");
  });
});
