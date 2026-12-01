ALTER TABLE "push_device"
  ALTER COLUMN "token" DROP NOT NULL,
  ADD COLUMN "fid" TEXT;

CREATE UNIQUE INDEX "push_device_fid_key" ON "push_device"("fid");

ALTER TABLE "push_device"
  ADD CONSTRAINT "push_device_exactly_one_target_check"
  CHECK (
    ("token" IS NOT NULL AND "fid" IS NULL)
    OR ("token" IS NULL AND "fid" IS NOT NULL)
  );
