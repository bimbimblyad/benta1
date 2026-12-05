-- Add review workflow states to the listing lifecycle.
-- Kept in its own migration so the new enum values are committed before
-- the next migration uses PENDING_REVIEW as a column default.

ALTER TYPE "ListingStatus" ADD VALUE 'PENDING_REVIEW';
ALTER TYPE "ListingStatus" ADD VALUE 'REJECTED';
