// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@hosanna/db";
import { z } from "zod";
import { errorHandler, notFoundHandler } from "../src/middleware/errorHandler.js";
import { validate } from "../src/middleware/validate.js";
import { AppError } from "../src/utils/errors.js";

function invokeValidation(
  schemas: Parameters<typeof validate>[0],
  request: Record<string, unknown>,
) {
  const req = { ...request } as unknown as Request;
  const errors: unknown[] = [];
  let nextCalls = 0;
  const next = ((error?: unknown) => {
    nextCalls += 1;
    if (error !== undefined) errors.push(error);
  }) as NextFunction;
  validate(schemas)(req, {} as Response, next);
  return {
    req,
    errors,
    get nextCalls() {
      return nextCalls;
    },
  };
}

function responseRecorder() {
  let statusCode = 0;
  let body: unknown;
  const response = {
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
    response,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

describe("request validation middleware", () => {
  it("parses and replaces body, query, and params with normalized values", () => {
    const result = invokeValidation(
      {
        body: z.object({ email: z.string().trim().toLowerCase() }),
        query: z.object({ limit: z.coerce.number().int().default(20) }),
        params: z.object({ id: z.string().uuid() }),
      },
      {
        body: { email: "  USER@EXAMPLE.COM  " },
        query: { limit: "5" },
        params: { id: "69d5310d-b1c6-4daf-b2b5-7187748a14e1" },
      },
    );
    assert.deepEqual(result.req.body, { email: "user@example.com" });
    assert.deepEqual(result.req.query, { limit: 5 });
    assert.deepEqual(result.req.params, { id: "69d5310d-b1c6-4daf-b2b5-7187748a14e1" });
    assert.equal(result.nextCalls, 1);
    assert.deepEqual(result.errors, []);
  });

  it("validates any subset of body/query/params without requiring other schemas", () => {
    const result = invokeValidation(
      { body: z.object({ active: z.boolean() }) },
      { body: { active: true }, query: { ignored: "value" }, params: { ignored: "value" } },
    );
    assert.deepEqual(result.req.body, { active: true });
    assert.deepEqual(result.req.query, { ignored: "value" });
    assert.deepEqual(result.req.params, { ignored: "value" });
    assert.equal(result.nextCalls, 1);
  });

  it("converts Zod issues into localized validation AppErrors with paths", () => {
    const result = invokeValidation(
      {
        body: z.object({
          profile: z.object({ email: z.string().email() }),
          age: z.number().int().min(18),
        }),
      },
      {
        locale: "pt-PT",
        body: { profile: { email: "invalid" }, age: 12.5 },
      },
    );
    assert.equal(result.nextCalls, 1);
    assert.equal(result.errors.length, 1);
    const error = result.errors[0];
    assert.ok(error instanceof AppError);
    assert.equal(error.status, 400);
    assert.equal(error.code, "VALIDATION_ERROR");
    assert.deepEqual(error.details, [
      { path: "profile.email", message: "Invalid email address" },
      { path: "age", message: "Invalid input: expected int, received number" },
    ]);
  });

  it("passes non-Zod errors to Express unchanged", () => {
    const failure = new Error("transform failed");
    const schema = z.string().transform(() => {
      throw failure;
    });
    const result = invokeValidation({ body: schema }, { body: "value" });
    assert.deepEqual(result.errors, [failure]);
    assert.equal(result.nextCalls, 1);
  });
});

describe("API error response middleware", () => {
  it("localizes missing-route responses and includes method and path", () => {
    const response = responseRecorder();
    notFoundHandler(
      { locale: "pt-PT", method: "GET", path: "/unknown" } as Request,
      response.response,
    );
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.body, {
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "Nenhuma rota corresponde a GET /unknown",
      },
    });
  });

  it("preserves AppError status, code, message, and optional details", () => {
    const withDetails = responseRecorder();
    errorHandler(
      new AppError(422, "VALIDATION_ERROR", "Invalid fields", [{ path: "name" }]),
      { locale: "en-US" } as Request,
      withDetails.response,
      (() => {}) as NextFunction,
    );
    assert.equal(withDetails.statusCode, 422);
    assert.deepEqual(withDetails.body, {
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid fields",
        details: [{ path: "name" }],
      },
    });

    const withoutDetails = responseRecorder();
    errorHandler(
      AppError.unauthorized(),
      { locale: "en-US" } as Request,
      withoutDetails.response,
      (() => {}) as NextFunction,
    );
    assert.deepEqual(withoutDetails.body, {
      error: { code: "UNAUTHORIZED", message: "Authentication required." },
    });
  });

  it("maps known Prisma missing-row and uniqueness errors", () => {
    const missing = responseRecorder();
    errorHandler(
      new Prisma.PrismaClientKnownRequestError("missing", {
        code: "P2025",
        clientVersion: "test",
      }),
      { locale: "en-US" } as Request,
      missing.response,
      (() => {}) as NextFunction,
    );
    assert.equal(missing.statusCode, 404);
    assert.deepEqual(missing.body, {
      error: { code: "NOT_FOUND", message: "The resource does not exist." },
    });

    const duplicate = responseRecorder();
    errorHandler(
      new Prisma.PrismaClientKnownRequestError("duplicate", {
        code: "P2002",
        clientVersion: "test",
      }),
      { locale: "en-US" } as Request,
      duplicate.response,
      (() => {}) as NextFunction,
    );
    assert.equal(duplicate.statusCode, 409);
    assert.deepEqual(duplicate.body, {
      error: { code: "DUPLICATE", message: "A resource with this unique value already exists." },
    });
  });

  it("masks unexpected details from the response while logging server-side", () => {
    const response = responseRecorder();
    const logs: unknown[][] = [];
    const originalError = console.error;
    console.error = (...args: unknown[]) => logs.push(args);
    try {
      errorHandler(
        new Error("database password should not leak"),
        { locale: "en-US" } as Request,
        response.response,
        (() => {}) as NextFunction,
      );
    } finally {
      console.error = originalError;
    }
    assert.equal(response.statusCode, 500);
    assert.deepEqual(response.body, {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
        details: "database password should not leak",
      },
    });
    assert.equal(logs.length, 1);
    assert.match(String(logs[0]?.[0]), /Unhandled error/);
  });
});
