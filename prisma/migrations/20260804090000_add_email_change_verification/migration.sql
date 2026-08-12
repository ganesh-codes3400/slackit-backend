ALTER TABLE "User"
ADD COLUMN "pendingEmail" TEXT,
ADD COLUMN "emailChangeOtp" TEXT,
ADD COLUMN "emailChangeOtpExpiry" TIMESTAMP(3);
