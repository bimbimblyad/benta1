-- Listing moderation metadata + default state for new listings.

ALTER TABLE "Listing" ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ALTER COLUMN "status" SET DEFAULT 'PENDING_REVIEW';
