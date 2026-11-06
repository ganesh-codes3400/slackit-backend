CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'UNDER_REVIEW');
CREATE TYPE "AdminListingExportStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "Product"
ADD COLUMN "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "adminStatusReason" TEXT,
ADD COLUMN "adminStatusUpdatedAt" TIMESTAMP(3);

ALTER TABLE "Service"
ADD COLUMN "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "adminStatusReason" TEXT,
ADD COLUMN "adminStatusUpdatedAt" TIMESTAMP(3);

CREATE INDEX "Product_isDeleted_status_createdAt_id_idx"
ON "Product"("isDeleted", "status", "createdAt", "id");
CREATE INDEX "Product_businessId_isDeleted_status_createdAt_id_idx"
ON "Product"("businessId", "isDeleted", "status", "createdAt", "id");
CREATE INDEX "Product_title_trgm_idx"
ON "Product" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "Product_description_trgm_idx"
ON "Product" USING GIN ("description" gin_trgm_ops);

CREATE INDEX "Service_isDeleted_status_createdAt_id_idx"
ON "Service"("isDeleted", "status", "createdAt", "id");
CREATE INDEX "Service_businessId_isDeleted_status_createdAt_id_idx"
ON "Service"("businessId", "isDeleted", "status", "createdAt", "id");
CREATE INDEX "Service_title_trgm_idx"
ON "Service" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "Service_description_trgm_idx"
ON "Service" USING GIN ("description" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Business_businessName_trgm_idx"
ON "Business" USING GIN ("businessName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Business_businessUserName_trgm_idx"
ON "Business" USING GIN ("businessUserName" gin_trgm_ops);

CREATE TABLE "AdminListingExportJob" (
    "id" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "status" "AdminListingExportStatus" NOT NULL DEFAULT 'QUEUED',
    "fileName" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminListingExportJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminListingExportJob_fileName_key"
ON "AdminListingExportJob"("fileName");
CREATE INDEX "AdminListingExportJob_status_createdAt_idx"
ON "AdminListingExportJob"("status", "createdAt");
CREATE INDEX "AdminListingExportJob_requestedById_createdAt_idx"
ON "AdminListingExportJob"("requestedById", "createdAt");

ALTER TABLE "AdminListingExportJob"
ADD CONSTRAINT "AdminListingExportJob_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
