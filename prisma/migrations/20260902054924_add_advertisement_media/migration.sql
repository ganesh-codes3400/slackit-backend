/*
  Warnings:

  - You are about to drop the column `videoUrl` on the `Advertisement` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "AdvertisementMediaType" AS ENUM ('IMAGE', 'VIDEO');

-- AlterTable
ALTER TABLE "Advertisement" DROP COLUMN "videoUrl",
ADD COLUMN     "mediaType" "AdvertisementMediaType",
ADD COLUMN     "mediaUrl" TEXT;
