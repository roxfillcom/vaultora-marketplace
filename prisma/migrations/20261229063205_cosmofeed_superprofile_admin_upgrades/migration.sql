-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ProductType" ADD VALUE 'COMMUNITY_PASS';
ALTER TYPE "ProductType" ADD VALUE 'CONSULTATION';
ALTER TYPE "ProductType" ADD VALUE 'WEBINAR_EVENT';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "isFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "offeringDetails" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "tagline" TEXT,
ADD COLUMN     "verifiedBadge" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "StoreLead" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "productId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "source" TEXT NOT NULL DEFAULT 'NEWSLETTER',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StoreLead_storeId_createdAt_idx" ON "StoreLead"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "StoreLead_email_storeId_idx" ON "StoreLead"("email", "storeId");

-- AddForeignKey
ALTER TABLE "StoreLead" ADD CONSTRAINT "StoreLead_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreLead" ADD CONSTRAINT "StoreLead_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
