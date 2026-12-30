// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hasUsableImage,
  normalizeExternalEmail,
  normalizeExternalString,
  normalizeGoogleProfile,
  sanitizeExternalImageUrl,
  sanitizeStoredImageUrl,
} from "../src/profile/externalProfile.js";

describe("externalProfile sanitizers", () => {
  it("normalizes external strings and rejects sentinel literals", () => {
    assert.equal(normalizeExternalString("  Maria Silva  "), "Maria Silva");
    assert.equal(normalizeExternalString(""), null);
    assert.equal(normalizeExternalString("   "), null);
    assert.equal(normalizeExternalString("undefined"), null);
    assert.equal(normalizeExternalString("NULL"), null);
    assert.equal(normalizeExternalString(undefined), null);
    assert.equal(normalizeExternalString(123), null);
    assert.equal(normalizeExternalString("abcdef", { maxLength: 3 }), "abc");
  });

  it("normalizes external emails", () => {
    assert.equal(normalizeExternalEmail("  User@Example.COM "), "user@example.com");
    assert.equal(normalizeExternalEmail("undefined"), null);
    assert.equal(normalizeExternalEmail("not-an-email"), null);
    assert.equal(normalizeExternalEmail("bad email@example.com"), null);
  });

  it("validates external and stored image URLs strictly", () => {
    assert.equal(
      sanitizeExternalImageUrl("  https://lh3.googleusercontent.com/a/avatar  "),
      "https://lh3.googleusercontent.com/a/avatar",
    );
    assert.equal(sanitizeExternalImageUrl("http://lh3.googleusercontent.com/a/avatar"), null);
    assert.equal(sanitizeExternalImageUrl("javascript:alert(1)"), null);
    assert.equal(sanitizeExternalImageUrl("data:image/png;base64,AAAA"), null);
    assert.equal(sanitizeExternalImageUrl("undefined"), null);
    assert.equal(sanitizeExternalImageUrl("null"), null);
    assert.equal(sanitizeExternalImageUrl(""), null);
    assert.equal(sanitizeExternalImageUrl("not a url"), null);
    assert.equal(
      sanitizeExternalImageUrl("https://auth.hosanna.live/api/media/user/undefined"),
      null,
    );
    assert.equal(
      sanitizeStoredImageUrl("https://auth.hosanna.live/api/media/user/undefined"),
      null,
    );
    assert.equal(
      sanitizeStoredImageUrl("https://auth.hosanna.live/api/media/organization/null"),
      null,
    );
    assert.equal(
      sanitizeStoredImageUrl("http://localhost:5174/api/media/user/user-1"),
      "http://localhost:5174/api/media/user/user-1",
    );
    assert.equal(sanitizeStoredImageUrl("http://example.com/avatar.png"), null);

    assert.equal(hasUsableImage("https://auth.hosanna.live/api/media/user/user-1"), true);
    assert.equal(hasUsableImage("https://auth.hosanna.live/api/media/user/undefined"), false);
    assert.equal(hasUsableImage("data:image/png;base64,AAAA"), false);
    assert.equal(hasUsableImage(null), false);
  });

  it("normalizes Google OAuth profiles and handles provider variations", () => {
    assert.deepEqual(
      normalizeGoogleProfile({
        email: "  Ada@Example.com ",
        name: " Ada Lovelace ",
        picture: " https://lh3.googleusercontent.com/a/ada ",
      }),
      {
        email: "ada@example.com",
        name: "Ada Lovelace",
        image: "https://lh3.googleusercontent.com/a/ada",
      },
    );

    assert.deepEqual(
      normalizeGoogleProfile({
        email: "ada@example.com",
        name: "undefined",
        given_name: "Ada",
        family_name: "Lovelace",
        avatar_url: "https://cdn.example.com/ada.png",
      }),
      {
        email: "ada@example.com",
        name: "Ada Lovelace",
        image: "https://cdn.example.com/ada.png",
      },
    );

    assert.deepEqual(
      normalizeGoogleProfile({
        email: "ada@example.com",
        picture: { data: { url: "https://cdn.example.com/nested.png" } },
      }),
      {
        email: "ada@example.com",
        name: "ada",
        image: "https://cdn.example.com/nested.png",
      },
    );

    assert.deepEqual(
      normalizeGoogleProfile({
        email: "ada@example.com",
        name: "",
        picture: "http://insecure.example.com/ada.png",
      }),
      {
        email: "ada@example.com",
        name: "ada",
        image: undefined,
      },
    );

    assert.deepEqual(
      normalizeGoogleProfile({
        email: "ada@example.com",
        picture: "undefined",
      }),
      {
        email: "ada@example.com",
        name: "ada",
        image: undefined,
      },
    );
  });
});
