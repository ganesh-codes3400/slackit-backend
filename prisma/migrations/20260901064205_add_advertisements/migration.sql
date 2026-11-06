-- CreateEnum
CREATE TYPE "CampaignObjective" AS ENUM ('PRODUCT_VISIBILITY', 'SPECIAL_OFFER', 'WEBSITE_VISITS', 'CUSTOMER_ENQUIRIES', 'BRAND_AWARENESS');

-- CreateEnum
CREATE TYPE "AdvertisementGender" AS ENUM ('ALL', 'MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "BudgetType" AS ENUM ('DAILY', 'TOTAL');

-- CreateEnum
CREATE TYPE "AdvertisementStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED');

-- CreateTable
CREATE TABLE "Advertisement" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "productId" TEXT,
    "serviceId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "campaignObjective" "CampaignObjective" NOT NULL,
    "location" TEXT,
    "minAge" INTEGER,
    "maxAge" INTEGER,
    "gender" "AdvertisementGender" NOT NULL DEFAULT 'ALL',
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "videoUrl" TEXT,
    "cta" TEXT,
    "ctaUrl" TEXT,
    "budgetType" "BudgetType" NOT NULL,
    "budgetAmount" DOUBLE PRECISION NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "reminderDays" INTEGER NOT NULL DEFAULT 3,
    "status" "AdvertisementStatus" NOT NULL DEFAULT 'DRAFT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Advertisement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Advertisement_businessId_idx" ON "Advertisement"("businessId");

-- CreateIndex
CREATE INDEX "Advertisement_productId_idx" ON "Advertisement"("productId");

-- CreateIndex
CREATE INDEX "Advertisement_serviceId_idx" ON "Advertisement"("serviceId");

-- CreateIndex
CREATE INDEX "Advertisement_status_idx" ON "Advertisement"("status");

-- CreateIndex
CREATE INDEX "Advertisement_startDate_idx" ON "Advertisement"("startDate");

-- CreateIndex
CREATE INDEX "Advertisement_endDate_idx" ON "Advertisement"("endDate");

-- AddForeignKey
ALTER TABLE "Advertisement" ADD CONSTRAINT "Advertisement_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Advertisement" ADD CONSTRAINT "Advertisement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Advertisement" ADD CONSTRAINT "Advertisement_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
