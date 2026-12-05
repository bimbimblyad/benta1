-- Time-boxed restrictions applied by admins when upholding a report.
ALTER TABLE "User" ADD COLUMN "messagingRestrictedUntil" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "featuresRestrictedUntil" TIMESTAMP(3);
