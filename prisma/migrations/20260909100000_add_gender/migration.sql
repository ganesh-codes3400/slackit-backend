-- CreateEnum
CREATE TYPE "UserGender" AS ENUM ('MALE', 'FEMALE', 'OTHER', 'NOT_DISCLOSED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "gender" "UserGender";