// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarSubscriptionUrl,
  deriveCalendarToken,
  hashCalendarToken,
} from "../../src/lib/calendarToken.js";

describe("calendar subscription tokens", () => {
  const secret = "calendar-test-secret";
  const subject = { id: "sub-1", userId: "user-1", tokenVersion: 1 };

  it("derives a stable, URL-safe token per subject", () => {
    const token = deriveCalendarToken(secret, subject);
    assert.equal(token, deriveCalendarToken(secret, subject));
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(token, deriveCalendarToken(secret, { ...subject, tokenVersion: 2 }));
    assert.notEqual(token, deriveCalendarToken(secret, { ...subject, userId: "user-2" }));
    assert.notEqual(token, deriveCalendarToken(`${secret}-other`, subject));
  });

  it("hashes tokens without exposing the plaintext", () => {
    const token = deriveCalendarToken(secret, subject);
    const hash = hashCalendarToken(token);
    assert.match(hash, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(hash, token);
    assert.equal(hash, hashCalendarToken(token));
  });

  it("builds the public feed URL with the expected suffix", () => {
    assert.equal(
      calendarSubscriptionUrl("https://api.hosanna.live/", "abc_DEF-123"),
      "https://api.hosanna.live/api/calendar/subscriptions/abc_DEF-123.ics",
    );
  });
});
