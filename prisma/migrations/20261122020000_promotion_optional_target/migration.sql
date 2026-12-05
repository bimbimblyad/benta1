-- Promotions can be created without linking a specific listing/business/event.
ALTER TABLE "Promotion" ALTER COLUMN "targetType" DROP NOT NULL;
ALTER TABLE "Promotion" ALTER COLUMN "targetId" DROP NOT NULL;
