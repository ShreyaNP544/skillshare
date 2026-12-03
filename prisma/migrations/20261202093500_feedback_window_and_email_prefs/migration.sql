-- AlterTable
ALTER TABLE "User" ADD COLUMN "emailNotifications" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "SessionRequest" ADD COLUMN "completedAt" TIMESTAMP(3);
