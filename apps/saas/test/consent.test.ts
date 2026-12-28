// SPDX-License-Identifier: AGPL-3.0-only
import { beforeEach, describe, expect, it } from "vitest";

import {
  CONSENT_COOKIE_NAME,
  CONSENT_STORAGE_KEY,
  getStoredConsent,
  reopenCookieBanner,
  setStoredConsent,
} from "@/lib/consent";

const storage = new Map<string, string>();
const localStorageStub: Storage = {
  get length() {
    return storage.size;
  },
  clear: () => storage.clear(),
  getItem: (key) => storage.get(key) ?? null,
  key: (index) => Array.from(storage.keys())[index] ?? null,
  removeItem: (key) => {
    storage.delete(key);
  },
  setItem: (key, value) => {
    storage.set(key, value);
  },
};
Object.defineProperty(window, "localStorage", { configurable: true, value: localStorageStub });

function clearConsent() {
  document.cookie = `${CONSENT_COOKIE_NAME}=; Path=/; Max-Age=0`;
  window.localStorage.removeItem(CONSENT_STORAGE_KEY);
}

describe("cookie consent storage", () => {
  beforeEach(clearConsent);

  it("starts with no stored consent", () => {
    expect(getStoredConsent()).toBeNull();
  });

  it("persists essential-only consent in both cookie and storage", () => {
    const record = setStoredConsent("essential");

    expect(record.choice).toBe("essential");
    expect(document.cookie).toContain(`${CONSENT_COOKIE_NAME}=essential`);
    expect(JSON.parse(window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? "null")).toMatchObject({
      choice: "essential",
    });
    expect(getStoredConsent()?.choice).toBe("essential");
  });

  it("persists analytics consent and prefers the cookie", () => {
    setStoredConsent("all");
    window.localStorage.setItem(
      CONSENT_STORAGE_KEY,
      JSON.stringify({ choice: "essential", timestamp: 1 }),
    );

    expect(getStoredConsent()?.choice).toBe("all");
  });

  it("falls back to storage when the cookie is missing", () => {
    window.localStorage.setItem(
      CONSENT_STORAGE_KEY,
      JSON.stringify({ choice: "essential", timestamp: 1 }),
    );

    expect(getStoredConsent()).toEqual({ choice: "essential", timestamp: 1 });
  });

  it("dispatches a reopen event", () => {
    const listener = vi.fn();
    window.addEventListener("hosanna:cookie-banner-reopen", listener);
    reopenCookieBanner();
    window.removeEventListener("hosanna:cookie-banner-reopen", listener);

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
