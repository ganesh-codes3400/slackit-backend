CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE "AdminAdvertisementExportStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

ALTER TABLE "Advertisement"
ADD COLUMN "adminStopped" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "adminStatusReason" TEXT,
ADD COLUMN "adminStatusUpdatedAt" TIMESTAMP(3),
ADD COLUMN "adminStatusUpdatedById" TEXT;

CREATE INDEX "Advertisement_adminStopped_createdAt_id_idx"
ON "Advertisement"("adminStopped", "createdAt", "id");
CREATE INDEX "Advertisement_isActive_status_startDate_endDate_idx"
ON "Advertisement"("isActive", "status", "startDate", "endDate");
CREATE INDEX IF NOT EXISTS "Advertisement_title_trgm_idx"
ON "Advertisement" USING GIN ("title" gin_trgm_ops);

ALTER TABLE "Advertisement"
ADD CONSTRAINT "Advertisement_adminStatusUpdatedById_fkey"
FOREIGN KEY ("adminStatusUpdatedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "AdminAdvertisementExportJob" (
    "id" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "status" "AdminAdvertisementExportStatus" NOT NULL DEFAULT 'QUEUED',
    "fileName" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminAdvertisementExportJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminAdvertisementExportJob_fileName_key"
ON "AdminAdvertisementExportJob"("fileName");
CREATE INDEX "AdminAdvertisementExportJob_status_createdAt_idx"
ON "AdminAdvertisementExportJob"("status", "createdAt");
CREATE INDEX "AdminAdvertisementExportJob_requestedById_createdAt_idx"
ON "AdminAdvertisementExportJob"("requestedById", "createdAt");

ALTER TABLE "AdminAdvertisementExportJob"
ADD CONSTRAINT "AdminAdvertisementExportJob_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
