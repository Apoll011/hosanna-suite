// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { createMemoryStorage } from "@hosanna/storage";
import {
  createAuthImageStorage,
  isBase64Image,
  isExternalImageUrl,
} from "../lib/storage/images.js";

afterEach(() => mock.restoreAll());

describe("auth image storage", () => {
  it("stores avatars under the user namespace and returns a stable media URL", async () => {
    const storage = createMemoryStorage();
    const images = createAuthImageStorage(storage, "https://auth.hosanna.live/");
    const data = `data:image/jpeg;base64,${Buffer.from("avatar-bytes").toString("base64")}`;
    const url = await images.uploadBase64Avatar("user-1", data);

    assert.equal(url, "https://auth.hosanna.live/api/media/user/user-1");
    assert.equal(images.isExternalImageUrl(url), false);
    assert.equal(
      (await storage.forTenant("user-user-1").head("avatar"))?.contentType,
      "image/jpeg",
    );
  });

  it("stores church logos in the organization namespace and removes them", async () => {
    const storage = createMemoryStorage();
    const images = createAuthImageStorage(storage, "https://auth.hosanna.live");
    const data = `data:image/png;base64,${Buffer.from("logo-bytes").toString("base64")}`;

    assert.equal(
      await images.uploadOrganizationLogo("org-1", data),
      "https://auth.hosanna.live/api/media/organization/org-1",
    );
    assert.equal(
      (await storage.forTenant("organization-org-1").head("logo"))?.contentType,
      "image/png",
    );
    await images.deleteOrganizationLogo("org-1");
    assert.equal(await storage.forTenant("organization-org-1").head("logo"), null);
  });

  it("recognizes only valid image URL schemes as external", () => {
    const images = createAuthImageStorage(createMemoryStorage(), "https://auth.hosanna.live");
    assert.equal(images.isExternalImageUrl("https://cdn.example.com/avatar.png"), true);
    assert.equal(images.isExternalImageUrl("https://auth.hosanna.live/api/media/user/u1"), false);
    assert.equal(images.isExternalImageUrl("ftp://cdn.example.com/avatar.png"), false);
  });

  it("encodes media path identifiers and recognizes supported base64 forms", () => {
    const images = createAuthImageStorage(createMemoryStorage(), "https://auth.hosanna.live");
    assert.equal(
      images.imageUrl("user", "user/one"),
      "https://auth.hosanna.live/api/media/user/user%2Fone",
    );
    assert.equal(isBase64Image("data:image/avif;base64,AAAA"), true);
    assert.equal(isBase64Image("A".repeat(100)), true);
    assert.equal(isBase64Image("A".repeat(99)), false);
    assert.equal(isBase64Image("data:text/plain;base64,AAAA"), false);
    assert.equal(
      isExternalImageUrl("https://auth.hosanna.live/avatar.png", "https://auth.hosanna.live"),
      true,
    );
    assert.equal(isExternalImageUrl("mailto:user@example.com", "https://auth.hosanna.live"), false);
    assert.equal(isExternalImageUrl("not a url", "https://auth.hosanna.live"), false);
  });

  it("fetches a valid external image and stores the normalized content type", async () => {
    const storage = createMemoryStorage();
    const images = createAuthImageStorage(storage, "https://auth.hosanna.live");
    mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
      assert.equal(String(input), "https://cdn.example/avatar.jpg");
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: {
          "content-type": "image/jpeg; charset=binary",
          "content-length": "3",
        },
      });
    });
    assert.equal(
      await images.uploadUrlAvatar("user-2", "https://cdn.example/avatar.jpg"),
      "https://auth.hosanna.live/api/media/user/user-2",
    );
    const stored = await storage.forTenant("user-user-2").head("avatar");
    assert.equal(stored?.contentType, "image/jpeg");
    assert.equal(stored?.size, 3);
  });

  it("rejects non-image responses, failed requests, oversized headers, and empty bodies", async () => {
    const images = createAuthImageStorage(createMemoryStorage(), "https://auth.hosanna.live");
    const responses = [
      new Response("plain", { status: 200, headers: { "content-type": "text/plain" } }),
      new Response("nope", { status: 502, statusText: "Bad Gateway" }),
      new Response("tiny", {
        status: 200,
        headers: { "content-type": "image/png", "content-length": String(10 * 1024 * 1024 + 1) },
      }),
      new Response(new Uint8Array(), {
        status: 200,
        headers: { "content-type": "image/png", "content-length": "0" },
      }),
    ];
    mock.method(globalThis, "fetch", async () => responses.shift()!);
    await assert.rejects(
      images.uploadUrlAvatar("user-3", "https://cdn.example/plain"),
      /did not return an image/,
    );
    await assert.rejects(
      images.uploadUrlAvatar("user-3", "https://cdn.example/error"),
      /Failed to fetch image: 502/,
    );
    await assert.rejects(
      images.uploadUrlAvatar("user-3", "https://cdn.example/large"),
      /exceeds the 10 MB limit/,
    );
    await assert.rejects(
      images.uploadUrlAvatar("user-3", "https://cdn.example/empty"),
      /between 1 byte and 10 MB/,
    );
  });

  it("rejects empty base64 data and unsupported image mime types", async () => {
    const images = createAuthImageStorage(createMemoryStorage(), "https://auth.hosanna.live");
    await assert.rejects(
      images.uploadBase64Avatar("user-4", "data:image/png;base64,"),
      /between 1 byte and 10 MB/,
    );
    await assert.rejects(
      images.uploadOrganizationLogo("org-4", "data:image/svg+xml;base64,PHN2Zz4="),
      /Unsupported image content type/,
    );
  });

  it("rejects missing or sentinel identifiers and non-HTTPS external URLs", async () => {
    const images = createAuthImageStorage(createMemoryStorage(), "https://auth.hosanna.live");
    assert.throws(() => images.imageUrl("user", undefined as unknown as string), /Invalid user/);
    assert.throws(() => images.imageUrl("user", "undefined"), /Invalid user/);
    assert.throws(() => images.imageUrl("organization", "null"), /Invalid organization/);
    assert.throws(() => images.imageUrl("user", "   "), /Invalid user/);
    await assert.rejects(
      images.uploadUrlAvatar(undefined as unknown as string, "https://cdn.example/avatar.jpg"),
      /Invalid user/,
    );
    assert.equal(
      isExternalImageUrl("http://cdn.example.com/avatar.png", "https://auth.hosanna.live"),
      false,
    );
  });
});
