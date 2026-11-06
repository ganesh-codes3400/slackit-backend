CREATE TYPE "AdminUserExportStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "User_fullName_trgm_idx" ON "User" USING GIN ("fullName" gin_trgm_ops);
CREATE INDEX "User_userName_trgm_idx" ON "User" USING GIN ("userName" gin_trgm_ops);
CREATE INDEX "User_email_trgm_idx" ON "User" USING GIN ("email" gin_trgm_ops);
CREATE INDEX "User_mobileNumber_trgm_idx" ON "User" USING GIN ("mobileNumber" gin_trgm_ops);
CREATE INDEX "User_createdAt_id_idx" ON "User"("createdAt", "id");
CREATE INDEX "User_role_createdAt_id_idx" ON "User"("role", "createdAt", "id");

CREATE TABLE "AdminUserExportJob" (
    "id" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "status" "AdminUserExportStatus" NOT NULL DEFAULT 'QUEUED',
    "fileName" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminUserExportJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminUserExportJob_fileName_key" ON "AdminUserExportJob"("fileName");
CREATE INDEX "AdminUserExportJob_status_createdAt_idx" ON "AdminUserExportJob"("status", "createdAt");
CREATE INDEX "AdminUserExportJob_requestedById_createdAt_idx" ON "AdminUserExportJob"("requestedById", "createdAt");

ALTER TABLE "AdminUserExportJob"
ADD CONSTRAINT "AdminUserExportJob_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
