// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import {
  SERVICE_SIGNATURE_HEADER,
  SERVICE_TIMESTAMP_HEADER,
  verifyServiceRequest,
} from "@hosanna/auth/server";
import { dispatchAuthNotification } from "../../src/lib/authNotifications.js";
import { notifyOrg, notifyUserStrict } from "../../src/utils/notify.js";

const secret = process.env.BETTER_AUTH_SECRET ?? "";

type FetchCall = {
  url: string;
  headers: Headers;
  body: string;
};

function interceptFetch(response: () => Response): FetchCall[] {
  const calls: FetchCall[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (!url.includes("/api/internal/notifications")) {
      throw new Error("unexpected fetch");
    }
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      headers,
      body: typeof init?.body === "string" ? init.body : "",
    });
    return response();
  });
  return calls;
}

afterEach(() => {
  mock.restoreAll();
});

describe("auth notification dispatch client", () => {
  it("sends a signed request with the canonical payload", async () => {
    const calls = interceptFetch(() =>
      Response.json(
        {
          ok: true,
          recipientCount: 1,
          inbox: { created: 1 },
          push: { sent: 1, invalidTokensPruned: 0 },
          email: { sent: 0, failed: 0 },
        },
        { status: 201 },
      ),
    );

    const result = await dispatchAuthNotification({
      userId: "u-1",
      type: "assignment.requested",
      title: "You've been assigned",
      body: "Worship at Sunday service",
      href: "/account/assignment-requests",
      data: { eventId: "event-1", responsibilityId: "resp-1" },
    });

    assert.equal(result.recipientCount, 1);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/api\/internal\/notifications$/);
    assert.equal(calls[0].headers.has("x-vercel-trusted-oidc-idp-token"), false);

    const timestamp = calls[0].headers.get(SERVICE_TIMESTAMP_HEADER);
    const signature = calls[0].headers.get(SERVICE_SIGNATURE_HEADER);
    assert.equal(verifyServiceRequest(secret, { timestamp, signature }, calls[0].body), true);

    const parsed = JSON.parse(calls[0].body) as Record<string, unknown>;
    assert.equal(parsed.userId, "u-1");
    assert.equal(parsed.type, "assignment.requested");
    assert.equal(parsed.href, "/account/assignment-requests");
    assert.deepEqual(parsed.data, { eventId: "event-1", responsibilityId: "resp-1" });
  });

  it("rejects non-2xx responses with the auth error message", async () => {
    interceptFetch(() => Response.json({ error: "Invalid service signature" }, { status: 401 }));

    await assert.rejects(
      () =>
        dispatchAuthNotification({
          userId: "u-1",
          type: "assignment.requested",
          title: "You've been assigned",
        }),
      /401.*Invalid service signature/,
    );
  });

  it("rejects redirects from deployment protection", async () => {
    interceptFetch(() => new Response(null, { status: 307, headers: { location: "/login" } }));

    await assert.rejects(
      () =>
        dispatchAuthNotification({
          userId: "u-1",
          type: "assignment.requested",
          title: "You've been assigned",
        }),
      /redirected/,
    );
  });
});

describe("strict user notifications", () => {
  it("resolves when the auth dispatcher delivers at least one channel", async () => {
    interceptFetch(() =>
      Response.json(
        {
          ok: true,
          recipientCount: 1,
          inbox: { created: 1 },
          push: { sent: 0, invalidTokensPruned: 0 },
          email: { sent: 0, failed: 0 },
        },
        { status: 201 },
      ),
    );

    await notifyUserStrict({
      userId: "u-1",
      type: "assignment.requested",
      title: "You've been assigned",
      href: "/account/assignment-requests",
    });
  });

  it("rejects when no channel accepted the notification", async () => {
    interceptFetch(() =>
      Response.json(
        {
          ok: true,
          recipientCount: 1,
          inbox: { created: 0 },
          push: { sent: 0, invalidTokensPruned: 0 },
          email: { sent: 0, failed: 0 },
        },
        { status: 201 },
      ),
    );

    await assert.rejects(
      () =>
        notifyUserStrict({
          userId: "u-1",
          type: "assignment.requested",
          title: "You've been assigned",
        }),
      /could not be delivered/,
    );
  });

  it("rejects when the auth dispatcher fails", async () => {
    interceptFetch(() => Response.json({ error: "boom" }, { status: 500 }));

    await assert.rejects(
      () =>
        notifyUserStrict({
          userId: "u-1",
          type: "assignment.requested",
          title: "You've been assigned",
        }),
      /500.*boom/,
    );
  });

  it("keeps non-strict org notifications fire-and-forget on failure", async () => {
    const errorLog = mock.method(console, "error", () => {});
    interceptFetch(() => Response.json({ error: "boom" }, { status: 500 }));

    await notifyOrg({
      organizationId: "org-1",
      roles: ["owner"],
      type: "library.folder_deleted_with_content",
      title: "Folder deleted",
    });

    assert.equal(errorLog.mock.callCount(), 1);
  });
});
