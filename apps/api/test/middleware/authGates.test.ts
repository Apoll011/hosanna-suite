// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import type { NextFunction, Request, Response } from "express";
import {
  assertUser,
  can,
  cannot,
  requireAllPermissions,
  requireAnyPermission,
  requireAnyRole,
  requireOwnTeamResource,
  requirePermission,
  requireRole,
} from "../../src/middleware/auth.js";
import {
  isEntitledSubscription,
  requireSubscription,
} from "../../src/middleware/subscription.js";
import {
  recordAuthenticationDuration,
  recordDatabaseAcquireDuration,
  recordDatabaseDuration,
  requestMetricsMiddleware,
} from "../../src/lib/requestMetrics.js";
import type { AuthorizedUser } from "../../src/types/express.js";

type User = Pick<AuthorizedUser, "roles" | "role">;

function user(...roles: AuthorizedUser["roles"]): AuthorizedUser {
  return {
    id: "u1",
    workspaceId: "org-1",
    roles,
    role: roles[0] ?? "org.member",
    teamId: "team-1",
  };
}

function responseRecorder() {
  let statusCode = 0;
  let body: unknown;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      body = value;
      return this;
    },
  } as unknown as Response;
  return {
    res,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

function run(middleware: (req: Request, res: Response, next: NextFunction) => unknown, req: Metadata) {
  const recorder = responseRecorder();
  const nextCalls: unknown[] = [];
  middleware(req as unknown as Request, recorder.res, ((error?: unknown) => {
    nextCalls.push(error);
  }) as NextFunction);
  return {
    nextCalls,
    get statusCode() {
      return recorder.statusCode;
    },
    get body() {
      return recorder.body;
    },
  };
}

type Metadata = { user?: AuthorizedUser };

describe("permission helpers", () => {
  it("checks a permission against the union of roles", () => {
    const member = user("org.member");
    assert.equal(can(member, "song.access"), true);
    assert.equal(can(member, "song.create"), false);
    assert.equal(cannot(member, "song.create"), true);
    assert.equal(cannot(member, "song.access"), false);
    assert.equal(can(user("music.editor"), "song.create"), true);
    assert.equal(can(user("music.editor", "org.member"), "billing.manage"), false);
    assert.equal(can(user("owner"), "billing.manage"), true);
  });
});

describe("assertUser", () => {
  it("passes when the request has a user", () => {
    const result = run(assertUser, { user: user("org.member") });
    assert.deepEqual(result.nextCalls, [undefined]);
    assert.equal(result.statusCode, 0);
  });

  it("responds 401 and skips next without a user", () => {
    const result = run(assertUser, {});
    assert.equal(result.statusCode, 401);
    assert.deepEqual(result.body, { error: "Unauthenticated" });
    assert.deepEqual(result.nextCalls, []);
  });
});

describe("requirePermission gates", () => {
  it("calls next when the permission is granted", () => {
    const middleware = requirePermission("song.access");
    const result = run(middleware, { user: user("org.member") });
    assert.deepEqual(result.nextCalls, [undefined]);
  });

  it("uses a custom forbidden response with a request-dependent body", () => {
    const middleware = requirePermission("song.create", {
      onForbidden: {
        status: 402,
        body: (req) => ({ error: "Payment required", path: req.url }),
      },
    });
    const result = run(middleware, {
      user: user("org.member"),
      url: "/songs",
    } as unknown as Metadata);
    assert.equal(result.statusCode, 402);
    assert.deepEqual(result.body, { error: "Payment required", path: "/songs" });
  });

  it("uses the default forbidden response and honours a custom unauthenticated body", () => {
    const forbidden = run(requirePermission("song.create"), { user: user("org.member") });
    assert.equal(forbidden.statusCode, 403);
    assert.deepEqual(forbidden.body, { error: "Missing permission" });

    const unauthenticated = run(
      requirePermission("song.access", {
        onUnauthenticated: { status: 419, body: { error: "Expired" } },
      }),
      {},
    );
    assert.equal(unauthenticated.statusCode, 419);
    assert.deepEqual(unauthenticated.body, { error: "Expired" });
  });

  it("defaults to 403 with an empty body object when a denied response omits them", () => {
    const result = run(
      requirePermission("song.create", { onForbidden: { body: undefined } }),
      { user: user("org.member") },
    );
    assert.equal(result.statusCode, 403);
    assert.deepEqual(result.body, { error: "Forbidden" });
  });

  it("requires all or any permissions", () => {
    const all = run(requireAllPermissions(["song.access", "song.create"]), {
      user: user("org.member"),
    });
    assert.equal(all.statusCode, 403);

    const allGranted = run(requireAllPermissions(["song.access"]), {
      user: user("org.member"),
    });
    assert.deepEqual(allGranted.nextCalls, [undefined]);

    const any = run(requireAnyPermission(["song.create", "song.access"]), {
      user: user("org.member"),
    });
    assert.deepEqual(any.nextCalls, [undefined]);

    const anyDenied = run(requireAnyPermission(["song.create", "billing.manage"]), {
      user: user("org.member"),
    });
    assert.equal(anyDenied.statusCode, 403);
  });
});

describe("role gates", () => {
  it("matches a single role and falls back to forbidden", () => {
    const granted = run(requireRole("org.member"), { user: user("org.member") });
    assert.deepEqual(granted.nextCalls, [undefined]);
    const denied = run(requireRole("owner"), { user: user("org.member") });
    assert.equal(denied.statusCode, 403);
  });

  it("matches any of several roles", () => {
    const granted = run(requireAnyRole(["owner", "org.member"]), {
      user: user("org.member"),
    });
    assert.deepEqual(granted.nextCalls, [undefined]);
    const denied = run(requireAnyRole(["owner", "admin"]), { user: user("org.member") });
    assert.equal(denied.statusCode, 403);
  });

  it("handles unauthenticated requests for every gate", () => {
    for (const middleware of [
      requireRole("owner"),
      requireAnyRole(["owner"]),
      requireAllPermissions(["song.access"]),
      requireAnyPermission(["song.access"]),
      requireOwnTeamResource(() => "team-1"),
    ]) {
      const result = run(middleware, {});
      assert.equal(result.statusCode, 401);
      assert.deepEqual(result.nextCalls, []);
    }
  });
});

describe("requireOwnTeamResource", () => {
  const teamMiddleware = requireOwnTeamResource((req) => req.params?.teamId);

  it("lets workspace-wide team managers bypass the team check", () => {
    const result = run(teamMiddleware, {
      user: user("team.manager"),
      params: { teamId: "another-team" },
    } as unknown as Metadata);
    assert.deepEqual(result.nextCalls, [undefined]);
  });

  it("allows the user's own team and rejects other teams", () => {
    const own = run(teamMiddleware, {
      user: user("org.member"),
      params: { teamId: "team-1" },
    } as unknown as Metadata);
    assert.deepEqual(own.nextCalls, [undefined]);

    const other = run(teamMiddleware, {
      user: user("org.member"),
      params: { teamId: "team-2" },
    } as unknown as Metadata);
    assert.equal(other.statusCode, 403);
  });

  it("rejects when the resource has no team", () => {
    const result = run(teamMiddleware, {
      user: user("org.member"),
      params: {},
    } as unknown as Metadata);
    assert.equal(result.statusCode, 403);
  });
});

describe("subscription entitlement", () => {
  it("treats active subscriptions and live trials as entitled", () => {
    assert.equal(isEntitledSubscription({ status: "active" }), true);
    assert.equal(isEntitledSubscription({ status: "trialing" }), true);
    assert.equal(
      isEntitledSubscription({ status: "trialing", trialEnd: new Date(Date.now() + 86_400_000) }),
      true,
    );
    assert.equal(
      isEntitledSubscription({ status: "trialing", trialEnd: new Date(Date.now() - 1_000) }),
      false,
    );
    assert.equal(isEntitledSubscription({ status: "canceled" }), false);
    assert.equal(isEntitledSubscription({ status: "past_due" }), false);
  });

  it("lets safe methods through without an organization context", async () => {
    let calls = 0;
    await new Promise<void>((resolve) => {
      requireSubscription(
        { method: "GET", locale: "en" } as unknown as Request,
        {} as Response,
        (() => {
          calls += 1;
          resolve();
        }) as NextFunction,
      );
    });
    assert.equal(calls, 1);
  });

  it("refuses writes without an active workspace", async () => {
    const error = await new Promise<unknown>((resolve) => {
      requireSubscription(
        { method: "POST", locale: "en" } as unknown as Request,
        {} as Response,
        ((reason?: unknown) => resolve(reason)) as NextFunction,
      );
    });
    assert.ok(error instanceof Error);
    assert.match((error as Error).message, /workspace/i);
    assert.equal((error as { status?: number }).status, 403);
  });
});

describe("request metrics middleware", () => {
  it("records database and authentication durations inside the request store", async () => {
    const handlers: Array<() => void> = [];
    const req = {
      get: () => undefined,
      method: "GET",
      baseUrl: "/api",
      route: { path: "/songs" },
    } as unknown as Request;
    const res = {
      statusCode: 200,
      on(event: string, handler: () => void) {
        assert.equal(event, "finish");
        handlers.push(handler);
        return this;
      },
    } as unknown as Response;

    const info: string[] = [];
    const originalInfo = console.info;
    const random = mock.method(Math, "random", () => 0);
    console.info = (message: string) => info.push(message);
    try {
      requestMetricsMiddleware(req, res, (() => {
        recordAuthenticationDuration(12.5);
        recordDatabaseDuration(1.25);
        recordDatabaseDuration(0.75);
        recordDatabaseAcquireDuration(4);
        recordDatabaseAcquireDuration(2);
      }) as NextFunction);
      assert.equal(handlers.length, 1);
      handlers[0]!();
    } finally {
      console.info = originalInfo;
      random.mock.restore();
    }
    assert.equal(info.length, 1);
    const event = JSON.parse(info[0]!) as Record<string, unknown>;
    assert.equal(event.event, "http.request.complete");
    assert.equal(event.route, "/api/songs");
    assert.equal(event.authenticationDurationMs, 12.5);
    assert.equal(event.databaseQueryCount, 2);
    assert.equal(event.databaseAcquireCount, 2);
    assert.equal(event.databaseAcquireMaxMs, 4);
  });

  it("records nothing without an active request store", () => {
    recordAuthenticationDuration(1);
    recordDatabaseDuration(1);
    recordDatabaseAcquireDuration(1);
  });
});
