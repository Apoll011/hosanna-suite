// SPDX-License-Identifier: AGPL-3.0-only
import { afterEach, describe, expect, it, vi } from "vitest";

import { submitContactForm, WEB3FORMS_ACCESS_KEY, WEB3FORMS_ENDPOINT } from "@/lib/contact";

const submission = {
  name: " Ana ",
  church: " Grace Church ",
  email: " ana@example.com ",
  subject: "Technical support",
  message: " Help with chords. ",
};

describe("contact form submission", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the fields and access key to Web3Forms", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await submitContactForm(submission);

    expect(result).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      WEB3FORMS_ENDPOINT,
      expect.objectContaining({ method: "POST" }),
    );
    const body = fetchMock.mock.calls[0]?.[1]?.body;
    if (!(body instanceof FormData)) throw new Error("Expected a FormData request body");
    expect(body.get("access_key")).toBe(WEB3FORMS_ACCESS_KEY);
    expect(body.get("name")).toBe("Ana");
    expect(body.get("church")).toBe("Grace Church");
    expect(body.get("email")).toBe("ana@example.com");
    expect(body.get("subject")).toBe("[Hosanna] Technical support");
    expect(body.get("message")).toBe("Help with chords.");
  });

  it("returns false when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    expect(await submitContactForm(submission)).toBe(false);
  });

  it("returns false when Web3Forms rejects the submission", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: false }), { status: 200 })),
    );

    expect(await submitContactForm(submission)).toBe(false);
  });
});
