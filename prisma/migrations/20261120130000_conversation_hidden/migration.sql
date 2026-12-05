-- Per-user soft delete: a conversation can be hidden by one member without
-- removing it from the other member's list.
ALTER TABLE "ConversationMember" ADD COLUMN "hidden" BOOLEAN NOT NULL DEFAULT false;
