CREATE TABLE "AdminActivityEmailNotification" (
    "id" TEXT NOT NULL,
    "auditEventId" TEXT NOT NULL,
    "recipientUserId" TEXT,
    "recipientEmail" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminActivityEmailNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminActivityEmailNotification_auditEventId_recipientEmail_key"
ON "AdminActivityEmailNotification"("auditEventId", "recipientEmail");
CREATE INDEX "AdminActivityEmailNotification_status_nextAttemptAt_createdAt_idx"
ON "AdminActivityEmailNotification"("status", "nextAttemptAt", "createdAt");

ALTER TABLE "AdminActivityEmailNotification"
ADD CONSTRAINT "AdminActivityEmailNotification_auditEventId_fkey"
FOREIGN KEY ("auditEventId") REFERENCES "AdminAuditEvent"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AdminActivityEmailNotification"
ADD CONSTRAINT "AdminActivityEmailNotification_recipientUserId_fkey"
FOREIGN KEY ("recipientUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
