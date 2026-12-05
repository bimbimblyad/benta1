-- Indexes for the query paths used by the marketplace, messaging, notifications
-- and dashboards. These keep reads fast as the database grows to thousands of users.

CREATE INDEX "Listing_status_createdAt_idx" ON "Listing"("status", "createdAt");
CREATE INDEX "Listing_sellerId_status_idx" ON "Listing"("sellerId", "status");
CREATE INDEX "Listing_categoryId_status_idx" ON "Listing"("categoryId", "status");

CREATE INDEX "Order_buyerId_createdAt_idx" ON "Order"("buyerId", "createdAt");
CREATE INDEX "Order_sellerId_createdAt_idx" ON "Order"("sellerId", "createdAt");
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");

CREATE INDEX "Review_revieweeId_createdAt_idx" ON "Review"("revieweeId", "createdAt");
CREATE INDEX "Review_reviewerId_createdAt_idx" ON "Review"("reviewerId", "createdAt");

CREATE INDEX "ConversationMember_userId_hidden_idx" ON "ConversationMember"("userId", "hidden");

CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");
CREATE INDEX "Message_senderId_createdAt_idx" ON "Message"("senderId", "createdAt");

CREATE INDEX "Conversation_updatedAt_idx" ON "Conversation"("updatedAt");

CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");

CREATE INDEX "TutorProfile_status_createdAt_idx" ON "TutorProfile"("status", "createdAt");

CREATE INDEX "Event_startsAt_idx" ON "Event"("startsAt");
CREATE INDEX "Event_status_startsAt_idx" ON "Event"("status", "startsAt");

CREATE INDEX "Promotion_status_startsAt_idx" ON "Promotion"("status", "startsAt");
CREATE INDEX "Promotion_ownerId_status_idx" ON "Promotion"("ownerId", "status");

CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");
