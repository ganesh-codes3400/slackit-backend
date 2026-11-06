-- AlterTable
ALTER TABLE "User" ADD COLUMN     "adminBlockReason" TEXT,
ADD COLUMN     "adminBlocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "adminBlockedAt" TIMESTAMP(3),
ADD COLUMN     "adminBlockedById" TEXT;

-- CreateIndex
CREATE INDEX "User_isActive_role_createdAt_id_idx" ON "User"("isActive", "role", "createdAt", "id");

-- CreateIndex
CREATE INDEX "User_adminBlocked_createdAt_id_idx" ON "User"("adminBlocked", "createdAt", "id");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_adminBlockedById_fkey" FOREIGN KEY ("adminBlockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
