// SPDX-License-Identifier: AGPL-3.0-only
import { PrismaClient } from "@hosanna/db";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { env } from "../config/env.js";
import { recordDatabaseAcquireDuration, recordDatabaseDuration } from "../lib/requestMetrics.js";

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: env.dbPoolMax,
  idleTimeoutMillis: env.isVercel ? 5_000 : 30_000,
  connectionTimeoutMillis: 10_000,
  statement_timeout: 10_000,
});

const connect = pool.connect.bind(pool);
pool.connect = new Proxy(connect, {
  apply(target, thisArg, args) {
    const startedAt = performance.now();
    const result = Reflect.apply(target, thisArg, args);
    if (!(result instanceof Promise)) return result;

    return result.then(
      (client) => {
        recordDatabaseAcquireDuration(performance.now() - startedAt);
        return client;
      },
      (error: unknown) => {
        recordDatabaseAcquireDuration(performance.now() - startedAt);
        throw error;
      },
    );
  },
});

if (env.isVercel) {
  attachDatabasePool(pool);
}

pool.on("connect", () => {
  console.info(
    JSON.stringify({
      event: "database.pool.connect",
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    }),
  );
});

pool.on("acquire", () => {
  if (pool.waitingCount > 0) {
    console.warn(
      JSON.stringify({
        event: "database.pool.waiting",
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      }),
    );
  }
});

pool.on("remove", () => {
  console.info(
    JSON.stringify({
      event: "database.pool.remove",
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    }),
  );
});

pool.on("error", (error) => {
  console.error("[DB] Pool error:", error);
});

pool.on("release", () => {
  if (pool.waitingCount > 0) {
    console.warn(
      JSON.stringify({
        event: "database.pool.release_with_waiters",
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      }),
    );
  }
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({
  adapter,
  log: [{ emit: "event", level: "query" }],
});

prisma.$on("query", (event) => recordDatabaseDuration(event.duration));

export const ORG_SCOPED_MODELS = new Set([
  "Folder",
  "Collection",
  "Song",
  "Service",
  "ServiceNote",
  "ServiceSongAnnotation",
  "AgendaEvent",
  "ResponsibilityDefinition",
  "AvailabilityBlockout",
  "AvailabilitySettings",
  "OrganizationReportingSettings",
  "SongUsageRecord",
  "CcliReportBatch",
  "OrgAiConfig",
  "OrgAiMemory",
  "NotificationDispatch",
]);

// Reuse the extended client across requests for the same org.
const orgClientCache = new Map<string, ReturnType<typeof buildOrgClient>>();
const ORG_CACHE_MAX = 512;

function buildOrgClient(orgId: string) {
  return prisma.$extends({
    name: `tenant-scope`,
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !ORG_SCOPED_MODELS.has(model)) {
            return query(args);
          }
          switch (operation) {
            case "findUnique":
            case "findUniqueOrThrow":
            case "findFirst":
            case "findFirstOrThrow":
            case "findMany":
            case "updateMany":
            case "deleteMany":
            case "count":
            case "aggregate":
            case "groupBy": {
              (args as any).where = { ...((args as any).where ?? {}), orgId };
              return query(args);
            }
            case "update":
            case "delete": {
              (args as any).where = { ...(args as any).where, orgId };
              return query(args);
            }
            case "upsert": {
              (args as any).where = { ...(args as any).where, orgId };
              (args as any).create = { ...(args as any).create, orgId };
              return query(args);
            }
            case "create": {
              (args as any).data = { ...(args as any).data, orgId };
              return query(args);
            }
            case "createMany": {
              const data = (args as any).data;
              (args as any).data = Array.isArray(data)
                ? data.map((d: any) => ({ ...d, orgId }))
                : { ...data, orgId };
              return query(args);
            }
            default:
              return query(args);
          }
        },
      },
    },
  });
}

export function forOrganization(orgId: string) {
  const cached = orgClientCache.get(orgId);
  if (cached) return cached;

  // Evict oldest entry if the cache is full (rare — bounded by org count).
  if (orgClientCache.size >= ORG_CACHE_MAX) {
    orgClientCache.delete(orgClientCache.keys().next().value!);
  }

  const client = buildOrgClient(orgId);
  orgClientCache.set(orgId, client);
  return client;
}

export type OrgScopedPrisma = ReturnType<typeof forOrganization>;
export type OrgScopedTx = Parameters<Parameters<OrgScopedPrisma["$transaction"]>[0]>[0];

export { prisma };
