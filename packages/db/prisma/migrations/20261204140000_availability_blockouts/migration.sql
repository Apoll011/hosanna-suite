-- CreateTable
CREATE TABLE "availability_blockouts" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "recurrence" TEXT NOT NULL DEFAULT 'none',
    "recurrenceConfig" JSONB NOT NULL DEFAULT '{}',
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "reason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "availability_blockouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_settings" (
    "orgId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "conflictBehavior" TEXT NOT NULL DEFAULT 'warn',
    "conflictNotifications" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "availability_settings_pkey" PRIMARY KEY ("orgId","memberId")
);

-- CreateIndex
CREATE INDEX "availability_blockouts_orgId_memberId_startDate_idx" ON "availability_blockouts"("orgId", "memberId", "startDate");

-- CreateIndex
CREATE INDEX "availability_blockouts_replication_idx" ON "availability_blockouts"("orgId", "updatedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "availability_settings_memberId_key" ON "availability_settings"("memberId");

-- AddForeignKey
ALTER TABLE "availability_blockouts" ADD CONSTRAINT "availability_blockouts_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_blockouts" ADD CONSTRAINT "availability_blockouts_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_blockouts" ADD CONSTRAINT "availability_blockouts_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_settings" ADD CONSTRAINT "availability_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_settings" ADD CONSTRAINT "availability_settings_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
