// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { describe, it } from "node:test";
import { Prisma, PrismaClient } from "../src/index.js";

const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const migrations = await readdir(new URL("../prisma/migrations", import.meta.url));

function modelBody(name: string): string | null {
  const match = schema.match(new RegExp(`^model ${name}\\s*\\{([\\s\\S]*?)^\\}`, "m"));
  return match?.[1] ?? null;
}

const models = new Map<string, string>();
for (const match of schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
  models.set(match[1]!, match[2]!);
}

const mappedTables = [...models.entries()].map(([name, body]) => {
  const mapped = body.match(/@@map\("([^"]+)"\)/);
  assert.ok(mapped, `${name} should declare an explicit table name`);
  return mapped[1]!;
});

const replicationModels = [
  "Folder",
  "Collection",
  "Song",
  "Service",
  "AgendaEvent",
  "ServiceSongAnnotation",
];

const softDeleteModels = ["Folder", "Collection", "Song", "Service", "AgendaEvent"];

const purgeIndexModels = softDeleteModels;

const tenantModels = [...models.entries()]
  .filter(([, body]) => /^ {2}orgId\s/m.test(body))
  .map(([name]) => name);

describe("database schema contract", () => {
  it("exports the generated Prisma client API without connecting to a database", () => {
    assert.equal(typeof PrismaClient, "function");
    assert.ok(Prisma);
  });

  it("contains the models required for core music and service data", () => {
    for (const model of ["Organization", "Folder", "Song", "Service", "ServiceSongAnnotation"]) {
      assert.match(schema, new RegExp(`model ${model}\\s*\\{`));
    }
  });

  it("contains the CCLI reporting settings, usage ledger, and export batches", () => {
    for (const model of ["OrganizationReportingSettings", "SongUsageRecord", "CcliReportBatch"]) {
      assert.match(schema, new RegExp(`model ${model}\\s*\\{`));
    }
    assert.match(modelBody("SongUsageRecord")!, /idempotencyKey\s+String\s+@unique/);
    assert.match(modelBody("SongUsageRecord")!, /@@index\(\[orgId, usageCategory, occurredOn\]\)/);
    assert.match(modelBody("CcliReportBatch")!, /@@index\(\[orgId, generatedAt\]\)/);
  });

  it("keeps tenant scoped uniqueness, replication indexes, and soft deletion fields", () => {
    assert.match(schema, /@@unique\(\[orgId, path\]\)/);
    assert.match(schema, /map: "songs_replication_idx"/);
    assert.match(schema, /deleted\s+Boolean\s+@default\(false\)\s+@map\("_deleted"\)/);
  });

  it("includes an initial migration and Prisma migration lock", async () => {
    assert.ok(migrations.includes("0_init"));
    const lock = await readFile(
      new URL("../prisma/migrations/migration_lock.toml", import.meta.url),
      "utf8",
    );
    assert.match(lock, /provider\s*=\s*"postgresql"/);
  });

  it("declares a PostgreSQL datasource and the Prisma client generator", () => {
    assert.match(schema, /datasource db \{\s*provider = "postgresql"/);
    assert.match(schema, /generator client \{\s*provider = "prisma-client-js"/);
  });

  it("maps every model to a unique database table", () => {
    assert.equal(models.size, 42);
    assert.equal(mappedTables.length, models.size);
    assert.equal(new Set(mappedTables).size, mappedTables.length);
    for (const table of mappedTables) {
      assert.match(table, /^[A-Za-z][A-Za-z0-9_]*$/, `unexpected table name: ${table}`);
    }
  });

  it("cascades tenant rows when their organization is deleted", () => {
    assert.ok(tenantModels.length >= 8);
    for (const name of tenantModels) {
      const body = models.get(name)!;
      assert.match(
        body,
        /org\s+Organization\s+@relation\(fields: \[orgId\], references: \[id\], onDelete: Cascade\)/,
        `${name} should cascade on organization delete`,
      );
      if (!/orgId\s+String\s+@id/.test(body) && !/@@id\(\[orgId\b/.test(body)) {
        assert.match(body, /@@index\(\[orgId[^\]]*\]\)/, `${name} should index orgId`);
      }
    }
  });

  it("gives every replicated model an updatedAt/id replication index", () => {
    for (const name of replicationModels) {
      const body = models.get(name)!;
      assert.match(body, /@@index\(\[orgId, updatedAt, id\]/, `${name} needs a replication index`);
    }
  });

  it("gives every soft-deletable model purge fields and a purge index", () => {
    for (const name of softDeleteModels) {
      const body = models.get(name)!;
      assert.match(body, /deleted\s+Boolean\s+@default\(false\)/, `${name} needs soft delete`);
      assert.match(body, /purgeAt\s+DateTime\?/, `${name} needs a purge timestamp`);
    }
    for (const name of purgeIndexModels) {
      assert.match(
        models.get(name)!,
        /@@index\(\[deleted, purgeAt\]\)/,
        `${name} needs a purge index`,
      );
    }
  });

  it("adds the Collection purge index without changing its table data", async () => {
    const sql = await readFile(
      new URL(
        "../prisma/migrations/20261201220000_collection_purge_index/migration.sql",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(
      sql,
      /CREATE INDEX "collections__deleted_purge_at_idx" ON "collections"\("_deleted", "purge_at"\)/,
    );
    assert.doesNotMatch(sql, /\b(?:DROP|DELETE|TRUNCATE)\b/i);
  });

  it("keeps Better Auth identity tables and unique lookups", () => {
    assert.match(modelBody("User")!, /@@unique\(\[email\]\)/);
    assert.match(modelBody("Session")!, /@@unique\(\[token\]\)/);
    assert.match(modelBody("Account")!, /@@unique\(\[providerId, accountId\]\)/);
    assert.match(modelBody("Verification")!, /@@index\(\[identifier\]\)/);
    assert.equal(models.get("User")?.includes('@@map("user")'), true);
    assert.equal(models.get("Session")?.includes('@@map("session")'), true);
  });

  it("keeps membership uniqueness scoped per organization", () => {
    assert.match(modelBody("Member")!, /@@unique\(\[organizationId, userId\]\)/);
    assert.match(modelBody("Invitation")!, /@@index\(\[email, organizationId\]\)/);
    assert.match(modelBody("Organization")!, /@@unique\(\[slug\]\)/);
  });

  it("keeps the agenda reminder ledger idempotent per event, user, and offset", () => {
    const body = modelBody("AgendaReminderDispatch")!;
    assert.match(body, /@@unique\(\[eventId, userId, daysUntil\]\)/);
    assert.match(body, /event\s+AgendaEvent\s+@relation\([^)]*onDelete: Cascade/);
  });

  it("ships a migration.sql for every migration directory", async () => {
    const directories = migrations.filter((entry) => !entry.endsWith(".toml"));
    assert.ok(directories.length > 0);
    for (const directory of directories) {
      const files = await readdir(new URL(`../prisma/migrations/${directory}/`, import.meta.url));
      assert.ok(files.includes("migration.sql"), `${directory} is missing migration.sql`);
      const sql = await readFile(
        new URL(`../prisma/migrations/${directory}/migration.sql`, import.meta.url),
        "utf8",
      );
      assert.ok(sql.trim().length > 0, `${directory} has an empty migration`);
    }
  });
});
