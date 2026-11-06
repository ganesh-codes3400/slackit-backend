CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'UPI', 'COD', 'DUMMY');

ALTER TYPE "OrderStatus" ADD VALUE 'PAYMENT_FAILED';

CREATE TYPE "OrderTimelineEventType" AS ENUM (
    'ORDER_STATUS_UPDATED',
    'PAYMENT_STATUS_UPDATED',
    'SHIPMENT_UPDATED'
);

ALTER TABLE "Order"
ADD COLUMN "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'DUMMY',
ADD COLUMN "courierName" TEXT,
ADD COLUMN "trackingNumber" TEXT,
ADD COLUMN "estimatedDeliveryDate" TIMESTAMP(3),
ADD COLUMN "actualDeliveredAt" TIMESTAMP(3);

CREATE TABLE "OrderTimelineEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "type" "OrderTimelineEventType" NOT NULL,
    "fromValue" TEXT,
    "toValue" TEXT NOT NULL,
    "note" TEXT,
    "actorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderTimelineEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderTimelineEvent_orderId_createdAt_idx"
ON "OrderTimelineEvent"("orderId", "createdAt");

CREATE INDEX "OrderTimelineEvent_actorUserId_createdAt_idx"
ON "OrderTimelineEvent"("actorUserId", "createdAt");

ALTER TABLE "OrderTimelineEvent"
ADD CONSTRAINT "OrderTimelineEvent_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "Order"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderTimelineEvent"
ADD CONSTRAINT "OrderTimelineEvent_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "OrderTimelineEvent" (
    "id", "orderId", "type", "toValue", "note", "createdAt"
)
SELECT
    md5("id" || ':initial-order-status'),
    "id",
    'ORDER_STATUS_UPDATED',
    "status"::TEXT,
    'Order status when tracking was enabled',
    "createdAt"
FROM "Order";

INSERT INTO "OrderTimelineEvent" (
    "id", "orderId", "type", "toValue", "note", "createdAt"
)
SELECT
    md5("id" || ':initial-payment-status'),
    "id",
    'PAYMENT_STATUS_UPDATED',
    "paymentStatus"::TEXT,
    'Payment status when tracking was enabled',
    "createdAt"
FROM "Order";
