ALTER TABLE "Order"
ADD COLUMN "adminStatusReason" TEXT,
ADD COLUMN "adminStatusUpdatedAt" TIMESTAMP(3),
ADD COLUMN "adminStatusUpdatedById" TEXT;

ALTER TABLE "Order"
ADD CONSTRAINT "Order_adminStatusUpdatedById_fkey"
FOREIGN KEY ("adminStatusUpdatedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Order_createdAt_id_idx" ON "Order"("createdAt", "id");
