// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  allDomainPermissions,
  domainForPermissionResource,
  getDomain,
  logosKindForDomain,
  domainForLogosKind,
  domainIdForPermission,
  permissionsForDomain,
} from "../src/authorization/domains.js";
import { getSuiteApp, getSuiteAppUrl, listSuiteApps } from "../src/suite/apps.js";
import { withAuthCors } from "../src/http/cors.js";
import {
  isOauthAuthorizeGet,
  withOauthNavigationRedirect,
} from "../src/http/oauth-navigation-redirect.js";
import { filterOrganizationReadData } from "../src/server/organizationReadPolicy.js";
import {
  currentSubscriptionStatus,
  fetchSubscriptionRows,
  findActiveSubscription,
  type Subscription,
} from "../src/subscriptions.js";
import {
  canTrustCachedSessionForPaint,
  readCachedUserId,
} from "../src/session-cache.js";
import { resolveDarkMode, writeThemeCookie } from "../src/personal-settings/theme.js";

describe("domain catalog edges", () => {
  it("looks up domains by id, resource, and logos kind", () => {
    assert.equal(getDomain("music.song")?.title, "Songs");
    assert.equal(getDomain("missing" as never), undefined);
    assert.equal(domainForPermissionResource("song" as never)?.id, "music.song");
    assert.equal(domainForPermissionResource("missing" as never), undefined);
    assert.equal(domainForLogosKind("missing"), undefined);
    assert.equal(logosKindForDomain("music.song"), "song");
    assert.equal(logosKindForDomain("library.folder"), undefined);
    assert.equal(domainIdForPermission("unknown.action" as never), null);
    assert.equal(domainIdForPermission("nodot" as never), null);
    assert.deepEqual(permissionsForDomain("missing" as never), []);
  });

  it("lists every custom permission without Better Auth defaults", () => {
    const all = allDomainPermissions();
    assert.ok(all.includes("song.access"));
    assert.ok(all.includes("service.update"));
    assert.ok(all.every((permission) => !permission.startsWith("member.")));
    assert.equal(new Set(all).size, all.length);
  });
});

describe("suite catalog edges", () => {
  it("resolves every configured app URL and strips trailing slashes", () => {
    const env = {
      authOrigin: "https://auth.hosanna.live/",
      studioUrl: "https://studio.hosanna.live/",
      planningUrl: "https://planning.hosanna.live/",
      financeUrl: "https://finance.hosanna.live/",
      presenterUrl: "https://presenter.hosanna.live/",
      communityUrl: "https://community.hosanna.live/",
      organizationSlug: "grace",
    };
    const apps = listSuiteApps(env);
    assert.equal(apps.find((app) => app.id === "planning")?.homeUrl, "https://planning.hosanna.live");
    assert.equal(apps.find((app) => app.id === "finance")?.homeUrl, "https://finance.hosanna.live");
    assert.equal(
      apps.find((app) => app.id === "presenter")?.homeUrl,
      "https://presenter.hosanna.live",
    );
    assert.equal(
      apps.find((app) => app.id === "community")?.homeUrl,
      "https://community.hosanna.live",
    );
    assert.equal(getSuiteAppUrl("music", env), "https://studio.hosanna.live/grace");
  });

  it("keeps coming-soon apps inaccessible and leaves missing URLs null", () => {
    const env = { authOrigin: "https://auth.hosanna.live", studioUrl: "https://studio.hosanna.live" };
    const apps = listSuiteApps(env);
    for (const id of ["presenter", "community", "finance"] as const) {
      const app = apps.find((entry) => entry.id === id)!;
      assert.equal(app.status, "coming_soon");
      assert.equal(app.accessible, false);
      assert.equal(app.homeUrl, null);
    }
    assert.equal(apps.find((app) => app.id === "music")?.homeUrl, "https://studio.hosanna.live");
    assert.equal(getSuiteApp("unknown" as never, env), null);
    assert.equal(getSuiteAppUrl("unknown" as never, env), null);
  });
});

describe("subscriptions", () => {
  const row = (overrides: Partial<Subscription> = {}): Subscription => ({
    id: "sub",
    plan: "pro",
    status: "active",
    referenceId: "org-1",
    ...overrides,
  });

  it("loads rows and surfaces client errors", async () => {
    const client = {
      subscription: {
        list: async (args: unknown) => {
          assert.deepEqual(args, {
            query: { referenceId: "org-1", customerType: "organization" },
          });
          return { data: [row()], error: null };
        },
      },
    };
    assert.deepEqual(await fetchSubscriptionRows(client as never, "org-1"), [row()]);

    const empty = {
      subscription: { list: async () => ({ data: null, error: null }) },
    };
    assert.deepEqual(await fetchSubscriptionRows(empty as never, "org-1"), []);

    const failing = {
      subscription: { list: async () => ({ data: null, error: { message: "" } }) },
    };
    await assert.rejects(
      () => fetchSubscriptionRows(failing as never, "org-1"),
      /Failed to load subscriptions/,
    );
    const described = {
      subscription: { list: async () => ({ data: null, error: { message: "Network down" } }) },
    };
    await assert.rejects(
      () => fetchSubscriptionRows(described as never, "org-1"),
      /Network down/,
    );
  });

  it("finds active or trialing subscriptions only", () => {
    assert.equal(findActiveSubscription([]), null);
    assert.equal(findActiveSubscription([row({ status: "canceled" })]), null);
    assert.equal(findActiveSubscription([row({ status: "trialing" })])?.status, "trialing");
    assert.equal(currentSubscriptionStatus([row({ status: "active" })]), "active");
    assert.equal(currentSubscriptionStatus([row({ status: "expired" })]), null);
  });
});

describe("session cache", () => {
  function storage(entries: Record<string, string | null>, throwOnRead = false) {
    return {
      getItem(key: string) {
        if (throwOnRead) throw new Error("blocked");
        return entries[key] ?? null;
      },
    };
  }

  it("requires user and org, and rejects a known-false trial", () => {
    assert.equal(canTrustCachedSessionForPaint(storage({})), false);
    assert.equal(
      canTrustCachedSessionForPaint(storage({ cached_auth_user: "{}", cached_auth_org: "{}" })),
      true,
    );
    assert.equal(
      canTrustCachedSessionForPaint(
        storage({
          cached_auth_user: "{}",
          cached_auth_org: "{}",
          cached_auth_trial: "false",
        }),
      ),
      false,
    );
    assert.equal(canTrustCachedSessionForPaint(storage({}, true)), false);
  });

  it("parses cached user ids defensively", () => {
    assert.equal(readCachedUserId(storage({})), null);
    assert.equal(readCachedUserId(storage({ cached_auth_user: "{bad" })), null);
    assert.equal(readCachedUserId(storage({ cached_auth_user: JSON.stringify({ id: 1 }) })), null);
    assert.equal(readCachedUserId(storage({ cached_auth_user: JSON.stringify({ id: "u1" }) })), "u1");
    assert.equal(readCachedUserId(storage({}, true)), null);
  });
});

describe("CORS edges", () => {
  it("answers preflight without CORS headers for missing or untrusted origins", async () => {
    const wrapped = withAuthCors(async () => new Response("handler"));
    const missing = await wrapped(
      new Request("https://auth.hosanna.live/api/auth/get-session", { method: "OPTIONS" }),
    );
    assert.equal(missing.status, 204);
    assert.equal(missing.headers.get("Access-Control-Allow-Origin"), null);

    const untrusted = await wrapped(
      new Request("https://auth.hosanna.live/api/auth/get-session", {
        method: "OPTIONS",
        headers: { Origin: "https://evil.example" },
      }),
    );
    assert.equal(untrusted.status, 204);
    assert.equal(untrusted.headers.get("Access-Control-Allow-Origin"), null);
  });

  it("uses default allowed headers when preflight does not request any", async () => {
    const wrapped = withAuthCors(async () => new Response("handler"));
    const res = await wrapped(
      new Request("https://auth.hosanna.live/api/auth/get-session", {
        method: "OPTIONS",
        headers: { Origin: "https://studio.hosanna.live" },
      }),
    );
    assert.match(String(res.headers.get("Access-Control-Allow-Headers")), /content-type/);
    assert.equal(res.headers.get("Access-Control-Max-Age"), "86400");
  });

  it("leaves responses untouched without a trusted origin", async () => {
    const wrapped = withAuthCors(async () => new Response("handler", { status: 418 }));
    const res = await wrapped(
      new Request("https://auth.hosanna.live/", { headers: { Origin: "https://evil.example" } }),
    );
    assert.equal(res.status, 418);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
  });
});

describe("OAuth navigation redirect edges", () => {
  function request(url: string, init?: RequestInit) {
    return new Request(url, init);
  }

  it("detects authorize paths and rejects unparsable URLs", () => {
    assert.equal(
      isOauthAuthorizeGet(request("https://api.example/api/auth/oauth2/authorize/consent")),
      true,
    );
    assert.equal(isOauthAuthorizeGet(request("https://api.example/api/auth/sign-in")), false);
    assert.equal(
      isOauthAuthorizeGet({ method: "GET", url: "not a url" } as unknown as Request),
      false,
    );
    assert.equal(
      isOauthAuthorizeGet({ method: "POST", url: "not a url" } as unknown as Request),
      false,
    );
  });

  it("passes through errors and non-navigation requests", async () => {
    const failing = withOauthNavigationRedirect(async () => new Response("bad", { status: 500 }));
    assert.equal((await failing(request("https://api.example/x"))).status, 500);

    const json = withOauthNavigationRedirect(async () =>
      Response.json({ redirect: true, url: "https://auth.example/next" }),
    );
    const fetchRequest = request("https://api.example/x", {
      headers: { accept: "application/json" },
    });
    const response = await json(fetchRequest);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Location"), null);
  });

  it("ignores non-JSON, malformed, and non-redirect bodies", async () => {
    const nonJson = withOauthNavigationRedirect(
      async () => new Response("plain", { headers: { "content-type": "text/plain" } }),
    );
    const nav = request("https://api.example/api/auth/oauth2/authorize");
    assert.equal((await nonJson(nav)).headers.get("Location"), null);

    const malformed = withOauthNavigationRedirect(
      async () =>
        new Response("{bad", { headers: { "content-type": "application/json" } }),
    );
    assert.equal((await malformed(nav)).headers.get("Location"), null);

    const plainBody = withOauthNavigationRedirect(async () =>
      Response.json({ redirect: false, url: "https://auth.example/next" }),
    );
    assert.equal((await plainBody(nav)).headers.get("Location"), null);
  });

  it("returns a 302 that preserves set-cookie", async () => {
    const wrapped = withOauthNavigationRedirect(
      async () =>
        new Response(JSON.stringify({ redirect: true, url: "https://auth.example/consent" }), {
          status: 200,
          headers: {
            "content-type": "application/json",
            "set-cookie": "session=abc; Path=/",
          },
        }),
    );
    const res = await wrapped(request("https://api.example/api/auth/oauth2/authorize"));
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("Location"), "https://auth.example/consent");
    assert.match(String(res.headers.get("set-cookie")), /session=abc/);
    assert.equal(res.headers.get("content-type"), null);
  });
});

describe("organization read policy filtering", () => {
  it("keeps only the caller's membership and can clear teams", () => {
    const members = [
      { id: "m1", userId: "u1" },
      { id: "m2", userId: "u2" },
      null,
    ];
    const organization = { id: "org", members, teams: [{ id: "t1" }] };

    const filtered = filterOrganizationReadData(organization, "u1", {
      members: false,
      teams: false,
    });
    assert.deepEqual(filtered.members, [{ id: "m1", userId: "u1" }]);
    assert.deepEqual(filtered.teams, []);

    const allowed = filterOrganizationReadData(organization, "u1", {
      members: true,
      teams: true,
    });
    assert.deepEqual(allowed.members, members);
    assert.deepEqual(allowed.teams, [{ id: "t1" }]);

    const noArrays = filterOrganizationReadData({ id: "org" }, "u1", {
      members: false,
      teams: false,
    });
    assert.deepEqual(noArrays, { id: "org" });
  });
});

describe("theme edges", () => {
  afterEach(() => {
    delete (globalThis as { location?: unknown }).location;
    delete (globalThis as { window?: unknown }).window;
    delete (globalThis as { document?: unknown }).document;
  });

  it("omits the cookie domain without a location and ignores blocked cookies", () => {
    let cookie = "";
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        set cookie(value: string) {
          cookie = value;
        },
      },
    });
    writeThemeCookie("dark");
    assert.match(cookie, /Path=\//);
    assert.equal(cookie.includes("Domain="), false);

    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        set cookie(_value: string) {
          throw new Error("blocked");
        },
      },
    });
    assert.doesNotThrow(() => writeThemeCookie("light"));
  });

  it("uses light mode for system preference outside a browser", () => {
    delete (globalThis as { window?: unknown }).window;
    assert.equal(resolveDarkMode("system"), false);
  });
});
