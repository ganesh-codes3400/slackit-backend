ALTER TYPE "Role" ADD VALUE 'SUPER_ADMIN';

ALTER TABLE "User"
ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "AdminInvitation" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminInvitation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AdminInvitation_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "AdminInvitation_tokenHash_key"
ON "AdminInvitation"("tokenHash");

CREATE INDEX "AdminInvitation_email_acceptedAt_expiresAt_idx"
ON "AdminInvitation"("email", "acceptedAt", "expiresAt");

CREATE INDEX "AdminInvitation_createdById_createdAt_idx"
ON "AdminInvitation"("createdById", "createdAt");
