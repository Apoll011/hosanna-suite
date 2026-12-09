-- SPDX-License-Identifier: AGPL-3.0-only

-- Canonical CCLI identifier. `song_number` stays the Hosanna/hymnal number.
ALTER TABLE "songs"
  ADD COLUMN "ccli_song_number" TEXT;

-- Seed the canonical field from existing ChordPro {ccli: ...} metadata.
UPDATE "songs"
SET "ccli_song_number" = (regexp_match("content", '\{ccli:\s*([0-9]{1,10})\s*\}', 'i'))[1]
WHERE "ccli_song_number" IS NULL
  AND (regexp_match("content", '\{ccli:\s*([0-9]{1,10})\s*\}', 'i'))[1] IS NOT NULL;

CREATE INDEX "songs_org_ccli_idx" ON "songs"("orgId", "ccli_song_number");

CREATE TABLE "organization_reporting_settings" (
  "orgId" TEXT NOT NULL,
  "territory" TEXT NOT NULL DEFAULT 'PT',
  "timezone" TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  "enabledCategories" TEXT[] NOT NULL DEFAULT ARRAY['church_copyright']::TEXT[],
  "ccliAccountReference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "organization_reporting_settings_pkey" PRIMARY KEY ("orgId")
);

CREATE TABLE "song_usage_records" (
  "id" TEXT NOT NULL,
  "orgId" TEXT NOT NULL,
  "serviceId" TEXT,
  "serviceElementId" TEXT,
  "songId" TEXT,
  "usageCategory" TEXT NOT NULL,
  "occurredOn" DATE NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "songTitle" TEXT NOT NULL,
  "songAuthors" TEXT,
  "ccli_song_number" TEXT,
  "source" TEXT NOT NULL,
  "reference" TEXT,
  "notes" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "song_usage_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "song_usage_records_idempotencyKey_key" UNIQUE ("idempotencyKey")
);

CREATE TABLE "ccli_report_batches" (
  "id" TEXT NOT NULL,
  "orgId" TEXT NOT NULL,
  "periodStart" DATE NOT NULL,
  "periodEnd" DATE NOT NULL,
  "timezone" TEXT NOT NULL,
  "territory" TEXT NOT NULL,
  "categories" TEXT[] NOT NULL,
  "format" TEXT NOT NULL DEFAULT 'csv',
  "rowCount" INTEGER NOT NULL,
  "totalQuantity" INTEGER NOT NULL,
  "contentHash" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'exported',
  "generatedById" TEXT,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ccli_report_batches_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "song_usage_records_orgId_occurredOn_idx"
  ON "song_usage_records"("orgId", "occurredOn");
CREATE INDEX "song_usage_records_orgId_usageCategory_occurredOn_idx"
  ON "song_usage_records"("orgId", "usageCategory", "occurredOn");
CREATE INDEX "song_usage_records_orgId_serviceId_idx"
  ON "song_usage_records"("orgId", "serviceId");
CREATE INDEX "song_usage_records_orgId_songId_idx"
  ON "song_usage_records"("orgId", "songId");
CREATE INDEX "ccli_report_batches_orgId_generatedAt_idx"
  ON "ccli_report_batches"("orgId", "generatedAt");

ALTER TABLE "organization_reporting_settings"
  ADD CONSTRAINT "organization_reporting_settings_orgId_fkey"
  FOREIGN KEY ("orgId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "song_usage_records"
  ADD CONSTRAINT "song_usage_records_orgId_fkey"
  FOREIGN KEY ("orgId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "song_usage_records"
  ADD CONSTRAINT "song_usage_records_serviceId_fkey"
  FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "song_usage_records"
  ADD CONSTRAINT "song_usage_records_songId_fkey"
  FOREIGN KEY ("songId") REFERENCES "songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "song_usage_records"
  ADD CONSTRAINT "song_usage_records_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ccli_report_batches"
  ADD CONSTRAINT "ccli_report_batches_orgId_fkey"
  FOREIGN KEY ("orgId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ccli_report_batches"
  ADD CONSTRAINT "ccli_report_batches_generatedById_fkey"
  FOREIGN KEY ("generatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
