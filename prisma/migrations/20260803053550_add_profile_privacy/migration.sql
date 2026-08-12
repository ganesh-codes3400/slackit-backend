-- CreateEnum
CREATE TYPE "PrivacyLevel" AS ENUM ('PUBLIC', 'PRIVATE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "privacyLevel" "PrivacyLevel" NOT NULL DEFAULT 'PUBLIC';
