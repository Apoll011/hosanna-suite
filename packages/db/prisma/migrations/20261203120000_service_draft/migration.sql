-- SPDX-License-Identifier: AGPL-3.0-only
-- Existing rows were already planned, so they stay published; only new services start as drafts.
ALTER TABLE "services"
  ADD COLUMN "draft" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "services"
  ALTER COLUMN "draft" SET DEFAULT true;
