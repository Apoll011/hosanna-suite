// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterEach, describe, it, mock } from "node:test";
import express from "express";
import { errorHandler } from "../../src/middleware/errorHandler.js";
import { calendarFeedRouter } from "../../src/routes/calendarFeed.routes.js";
import { CalendarFeedService } from "../../src/services/calendarFeed.service.js";

const TOKEN = "a".repeat(43);

async function withServer<T>(run: (baseUrl: string) => Promise<T>): Promise<T> {
  const app = express();
  app.use("/calendar", calendarFeedRouter);
  app.use(errorHandler);

  const server = app.listen(0);
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  try {
    return await run(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

afterEach(() => {
  mock.restoreAll();
});

describe("calendar feed route", () => {
  it("serves the feed with calendar headers and no shared caching", async () => {
    mock.method(CalendarFeedService.prototype, "generate", async () => ({
      body: "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n",
      etag: '"etag-1"',
      lastModified: new Date("2026-12-09T12:00:00.000Z"),
    }));

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/calendar/subscriptions/${TOKEN}.ics`);

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "text/calendar; charset=utf-8");
      assert.equal(
        response.headers.get("content-disposition"),
        'inline; filename="hosanna-calendar.ics"',
      );
      assert.equal(
        response.headers.get("cache-control"),
        "private, no-cache, max-age=0, must-revalidate",
      );
      assert.equal(response.headers.get("etag"), '"etag-1"');
      assert.equal(response.headers.get("last-modified"), "Wed, 09 Dec 2026 12:00:00 GMT");
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
      assert.equal(await response.text(), "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    });
  });

  it("returns 304 when the caller already has the current feed", async () => {
    mock.method(CalendarFeedService.prototype, "generate", async () => ({
      body: "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n",
      etag: '"etag-1"',
      lastModified: new Date("2026-12-09T12:00:00.000Z"),
    }));

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/calendar/subscriptions/${TOKEN}.ics`, {
        headers: { "if-none-match": '"etag-1"' },
      });

      assert.equal(response.status, 304);
      assert.equal(await response.text(), "");
    });
  });

  it("returns 404 for an unknown or revoked token", async () => {
    mock.method(CalendarFeedService.prototype, "generate", async () => null);

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/calendar/subscriptions/${TOKEN}.ics`);

      assert.equal(response.status, 404);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, "CALENDAR_SUBSCRIPTION_NOT_FOUND");
    });
  });

  it("rejects tokens that cannot be valid before hitting the database", async () => {
    const generate = mock.method(CalendarFeedService.prototype, "generate", async () => null);

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/calendar/subscriptions/short.ics`);

      assert.equal(response.status, 400);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.equal(generate.mock.callCount(), 0);
    });
  });
});
