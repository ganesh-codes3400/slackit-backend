CREATE TYPE "BusinessStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'UNDER_REVIEW');
CREATE TYPE "AdminBusinessExportStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "Business"
ADD COLUMN "status" "BusinessStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "adminStatusReason" TEXT,
ADD COLUMN "adminStatusUpdatedAt" TIMESTAMP(3);

CREATE INDEX "Business_isDeleted_createdAt_id_idx"
ON "Business"("isDeleted", "createdAt", "id");
CREATE INDEX "Business_isDeleted_status_createdAt_id_idx"
ON "Business"("isDeleted", "status", "createdAt", "id");
CREATE INDEX "Business_isDeleted_category_createdAt_id_idx"
ON "Business"("isDeleted", "category", "createdAt", "id");
CREATE INDEX "Business_isDeleted_category_status_createdAt_id_idx"
ON "Business"("isDeleted", "category", "status", "createdAt", "id");
CREATE INDEX "Business_businessName_trgm_idx"
ON "Business" USING GIN ("businessName" gin_trgm_ops);
CREATE INDEX "Business_businessUserName_trgm_idx"
ON "Business" USING GIN ("businessUserName" gin_trgm_ops);
CREATE INDEX "Business_email_trgm_idx"
ON "Business" USING GIN ("email" gin_trgm_ops);
CREATE INDEX "Business_phone_trgm_idx"
ON "Business" USING GIN ("phone" gin_trgm_ops);
CREATE INDEX "Business_city_trgm_idx"
ON "Business" USING GIN ("city" gin_trgm_ops);

CREATE TABLE "AdminBusinessExportJob" (
    "id" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "status" "AdminBusinessExportStatus" NOT NULL DEFAULT 'QUEUED',
    "fileName" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminBusinessExportJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminBusinessExportJob_fileName_key"
ON "AdminBusinessExportJob"("fileName");
CREATE INDEX "AdminBusinessExportJob_status_createdAt_idx"
ON "AdminBusinessExportJob"("status", "createdAt");
CREATE INDEX "AdminBusinessExportJob_requestedById_createdAt_idx"
ON "AdminBusinessExportJob"("requestedById", "createdAt");

ALTER TABLE "AdminBusinessExportJob"
ADD CONSTRAINT "AdminBusinessExportJob_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
