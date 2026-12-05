-- Likes on need proposals (array of user IDs who liked each proposal).
ALTER TABLE "NeedComment" ADD COLUMN "likedBy" JSONB NOT NULL DEFAULT '[]'::jsonb;
