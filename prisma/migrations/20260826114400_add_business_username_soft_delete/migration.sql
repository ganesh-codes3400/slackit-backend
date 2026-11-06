/*
  Warnings:

  - A unique constraint covering the columns `[businessUserName]` on the table `Business` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `businessUserName` to the `Business` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "businessUserName" TEXT NOT NULL,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "Business_businessUserName_key" ON "Business"("businessUserName");
