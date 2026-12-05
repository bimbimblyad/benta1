-- Trust scores are computed from real account data, not seeded to a fixed value.
ALTER TABLE "User" ALTER COLUMN "trustScore" SET DEFAULT 0;
