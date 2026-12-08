ALTER TABLE "availability_blockouts"
ADD COLUMN "_deleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "purge_at" TIMESTAMP(3);

CREATE INDEX "availability_blockouts__deleted_purge_at_idx" ON "availability_blockouts"("_deleted", "purge_at");
