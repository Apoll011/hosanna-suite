-- CreateTable
CREATE TABLE "assignment_request_notifications" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "responsibilityId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_request_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assignment_request_notifications_eventId_responsibilityId_memberId_key" ON "assignment_request_notifications"("eventId", "responsibilityId", "memberId");

-- CreateIndex
CREATE INDEX "assignment_request_notifications_organizationId_createdAt_idx" ON "assignment_request_notifications"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "assignment_request_notifications" ADD CONSTRAINT "assignment_request_notifications_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_request_notifications" ADD CONSTRAINT "assignment_request_notifications_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "agenda_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_request_notifications" ADD CONSTRAINT "assignment_request_notifications_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
