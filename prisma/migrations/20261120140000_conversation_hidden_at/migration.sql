-- Cutoff timestamp for per-user soft-deleted conversations. When a hidden
-- conversation is revived by a new message, only messages after this point
-- should be shown to that member.
ALTER TABLE "ConversationMember" ADD COLUMN "hiddenAt" TIMESTAMP(3);
