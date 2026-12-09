// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { prisma } from "../database/prisma.js";
import {
  calendarSubscriptionUrl,
  deriveCalendarToken,
  hashCalendarToken,
  type CalendarTokenSubject,
} from "../lib/calendarToken.js";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { AppError } from "../utils/errors.js";

type CalendarSubscriptionRow = CalendarTokenSubject & {
  tokenHash: string;
  createdAt: Date;
  updatedAt: Date;
};

type CalendarSubscriptionDelegate = {
  findUnique(args: {
    where: { userId: string } | { id: string };
  }): Promise<CalendarSubscriptionRow | null>;
  create(args: { data: Record<string, unknown> }): Promise<CalendarSubscriptionRow>;
  updateMany(args: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }): Promise<{ count: number }>;
  deleteMany(args: { where: Record<string, unknown> }): Promise<{ count: number }>;
};

export type CalendarSubscriptionView = {
  id: string;
  url: string;
  createdAt: string;
  updatedAt: string;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

export class CalendarSubscriptionService {
  constructor(
    private readonly db: { calendarSubscription: CalendarSubscriptionDelegate } = prisma,
    private readonly secret: string = env.calendarTokenSecret,
    private readonly publicBaseUrl: string = env.publicAppUrl,
    private readonly locale: string = DEFAULT_LOCALE,
  ) {}

  async get(userId: string): Promise<CalendarSubscriptionView | null> {
    const row = await this.db.calendarSubscription.findUnique({ where: { userId } });
    return row ? this.viewFor(row) : null;
  }

  async getOrCreate(userId: string): Promise<CalendarSubscriptionView> {
    const existing = await this.db.calendarSubscription.findUnique({ where: { userId } });
    if (existing) return this.viewFor(existing);

    const id = randomUUID();
    const subject: CalendarTokenSubject = { id, userId, tokenVersion: 1 };
    const token = this.derive(subject);

    try {
      const created = await this.db.calendarSubscription.create({
        data: {
          id,
          userId,
          tokenHash: hashCalendarToken(token),
          tokenVersion: 1,
        },
      });
      return this.toView(created, token);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const row = await this.db.calendarSubscription.findUnique({ where: { userId } });
      if (!row) throw error;
      return this.viewFor(row);
    }
  }

  async rotate(userId: string): Promise<CalendarSubscriptionView> {
    const row = await this.db.calendarSubscription.findUnique({ where: { userId } });
    if (!row) {
      throw AppError.notFound(
        "CALENDAR_SUBSCRIPTION_NOT_FOUND",
        t(this.locale, "calendar.subscription_not_found"),
      );
    }
    return this.bump(row);
  }

  async revoke(userId: string): Promise<{ revoked: boolean }> {
    const result = await this.db.calendarSubscription.deleteMany({ where: { userId } });
    return { revoked: result.count > 0 };
  }

  private async viewFor(row: CalendarSubscriptionRow): Promise<CalendarSubscriptionView> {
    const token = this.derive(row);
    if (hashCalendarToken(token) === row.tokenHash) return this.toView(row, token);
    return this.bump(row);
  }

  private async bump(row: CalendarSubscriptionRow): Promise<CalendarSubscriptionView> {
    const tokenVersion = row.tokenVersion + 1;
    const token = this.derive({ ...row, tokenVersion });
    const result = await this.db.calendarSubscription.updateMany({
      where: { id: row.id, tokenVersion: row.tokenVersion },
      data: { tokenVersion, tokenHash: hashCalendarToken(token) },
    });
    if (result.count === 1) {
      return this.toView(
        { ...row, tokenVersion, tokenHash: hashCalendarToken(token), updatedAt: new Date() },
        token,
      );
    }

    const fresh = await this.db.calendarSubscription.findUnique({ where: { id: row.id } });
    if (!fresh) {
      throw AppError.notFound(
        "CALENDAR_SUBSCRIPTION_NOT_FOUND",
        t(this.locale, "calendar.subscription_not_found"),
      );
    }
    return this.viewFor(fresh);
  }

  private derive(subject: CalendarTokenSubject): string {
    return deriveCalendarToken(this.secret, subject);
  }

  private toView(row: CalendarSubscriptionRow, token: string): CalendarSubscriptionView {
    return {
      id: row.id,
      url: calendarSubscriptionUrl(this.publicBaseUrl, token),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
