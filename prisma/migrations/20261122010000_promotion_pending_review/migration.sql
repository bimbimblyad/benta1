-- Student promotions must be approved by an admin before going live.
ALTER TABLE "Promotion" ALTER COLUMN "status" SET DEFAULT 'PENDING_REVIEW';
