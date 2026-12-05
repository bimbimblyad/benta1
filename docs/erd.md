# e-benTAU Entity Relationship Diagram (ERD)

## Overview

This document describes the database schema for e-benTAU. The schema is defined in `prisma/schema.prisma` and includes all core entities for the campus marketplace platform.

## Thesis-ready diagrams (Graphviz)

These are the figures inserted into the revised Chapter 3 manuscript. They use crow's-foot notation, show key attributes, and are rendered at high resolution for print.

| Diagram | Source | PNG | Vector / print |
|---------|--------|-----|----------------|
| Conceptual overview | [`erd-thesis-conceptual.dot`](erd-thesis-conceptual.dot) | [`erd-thesis-conceptual-gv.png`](erd-thesis-conceptual-gv.png) | [`erd-thesis-conceptual-gv.pdf`](erd-thesis-conceptual-gv.pdf) |
| Core marketplace and payment | [`erd-thesis-core.dot`](erd-thesis-core.dot) | [`erd-thesis-core-gv.png`](erd-thesis-core-gv.png) | [`erd-thesis-core-gv.pdf`](erd-thesis-core-gv.pdf) · [`svg`](erd-thesis-core-gv.svg) |
| Community, tutoring, and moderation | [`erd-thesis-community.dot`](erd-thesis-community.dot) | [`erd-thesis-community-gv.png`](erd-thesis-community-gv.png) | [`erd-thesis-community-gv.pdf`](erd-thesis-community-gv.pdf) · [`svg`](erd-thesis-community-gv.svg) |
| Combined print set | — | — | [`erd-thesis-combined-gv.pdf`](erd-thesis-combined-gv.pdf) |

**Legend:** `PK` primary key · `FK` foreign key · `UK` unique key · `1` exactly one · `0..1` zero or one · `0..*` zero or more · `1..*` one or more. A crow's foot marks the many end; a bar marks the one end.

Re-render after a schema change with Graphviz on the PATH:

```bash
dot -Tpng -Gdpi=220 -o docs/erd-thesis-core-gv.png docs/erd-thesis-core.dot
dot -Tpdf -o docs/erd-thesis-core-gv.pdf docs/erd-thesis-core.dot
dot -Tpng -Gdpi=220 -o docs/erd-thesis-community-gv.png docs/erd-thesis-community.dot
dot -Tpdf -o docs/erd-thesis-community-gv.pdf docs/erd-thesis-community.dot
dot -Tpng -Gdpi=220 -o docs/erd-thesis-conceptual-gv.png docs/erd-thesis-conceptual.dot
```

## Mermaid source diagrams

The `.mmd` files are maintained as editable source/backup versions (`erd-thesis-conceptual.mmd`, `erd-thesis-core.mmd`, `erd-thesis-community.mmd`, `erd-full.mmd`). The older wide PNG/SVG renders (`erd-core.*`, `erd-community.*`, `erd-thesis-*.png/pdf`) are not recommended for thesis print because their labels become too small; use the Graphviz files above instead.

## Complete ER Diagram

```mermaid
erDiagram
    %% ==================== USER & PROFILE ====================
    User ||--|| SellerProfile : "has"
    User ||--o{ Business : "owns"
    User ||--o{ BusinessSupporter : "supports"
    User ||--o{ Listing : "sells"
    User ||--o{ Order : "buys"
    User ||--o{ Order : "sells"
    User ||--o{ Favorite : "favorites"
    User ||--o{ CartItem : "has"
    User ||--|| Wallet : "has"
    User ||--o{ Payout : "requests"
    User ||--o{ Review : "writes"
    User ||--o{ Review : "receives"
    User ||--o{ NeedThread : "posts"
    User ||--o{ NeedComment : "comments"
    User ||--|| TutorProfile : "is"
    User ||--o{ TutoringSession : "teaches"
    User ||--o{ TutoringSession : "learns"
    User ||--o{ Material : "uploads"
    User ||--o{ Event : "organizes"
    User ||--o{ EventRsvp : "rsvps"
    User ||--o{ Promotion : "creates"
    User ||--o{ ConversationMember : "participates"
    User ||--o{ Message : "sends"
    User ||--o{ Block : "blocks"
    User ||--o{ Block : "blockedBy"
    User ||--o{ Report : "files"
    User ||--o{ Sanction : "receives"
    User ||--o{ Appeal : "files"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "performs"

    User {
        string id PK "CUID"
        enum role "STUDENT/EMPLOYEE/ADMIN/MODERATOR"
        enum status "PENDING/VERIFIED/REJECTED/SUSPENDED"
        string email UK "TAU email"
        string passwordHash "bcrypt"
        string fullName
        string schoolIdNumber UK
        string idPhotoKey? "Private storage"
        string courseOrDept
        string phone "PH format"
        string avatarUrl?
        string bio?
        string socialHandle?
        float trustScore @default(4.0)
        json trustInputsJson?
        datetime restrictedUntil?
        string rejectionReason?
        datetime emailVerified?
        string emailVerificationToken? UK
        datetime emailVerificationExpires?
        string passwordResetToken? UK
        datetime passwordResetExpires?
        datetime createdAt
        datetime updatedAt
    }

    SellerProfile {
        string id PK
        string userId FK UK
        string payoutMethod "GCASH/MAYA/BANK"
        string payoutAccountName
        string payoutAccountNumberEncrypted
        datetime agreedAt
    }

    %% ==================== BUSINESS ====================
    Business ||--o{ BusinessSupporter : "has"
    Business ||--o{ Listing : "lists"
    Business ||--o{ Event : "organizes"

    Business {
        string id PK
        string ownerId FK
        string name
        string slug UK
        string logo?
        string banner?
        string description?
        json categories?
        json socials?
        float trustScore @default(4.0)
        datetime createdAt
        datetime updatedAt
    }

    BusinessSupporter {
        string id PK
        string businessId FK
        string userId FK
        datetime createdAt
        @@unique(businessId, userId)
    }

    %% ==================== MARKETPLACE ====================
    Category ||--o{ Listing : "categorizes"
    Category ||--o{ NeedThread : "categorizes"

    Category {
        string id PK
        string name UK
        string slug UK
        string type @default("MARKETPLACE") "MARKETPLACE/SERVICE/NEED"
    }

    Listing ||--o{ ListingMedia : "has"
    Listing ||--o{ Favorite : "favoritedBy"
    Listing ||--o{ CartItem : "inCart"
    Listing ||--o{ OrderItem : "orderedAs"
    Listing ||--o{ Message : "discussedIn"
    Listing ||--o{ NeedComment : "proposedIn"

    Listing {
        string id PK
        string sellerId FK
        string businessId FK?
        enum type "PRODUCT/SERVICE"
        string title
        string description
        string categoryId FK
        enum condition "NEW/USED_GOOD/USED_FAIR/UPCYCLED/DIGITAL"
        int priceCentavos
        int stock @default(1)
        int slots @default(0)
        int turnaroundDays @default(1)
        enum status "DRAFT/ACTIVE/SOLD_OUT/HIDDEN/REMOVED"
        int views @default(0)
        json meetupSpotIds?
        datetime createdAt
        datetime updatedAt
    }

    ListingMedia {
        string id PK
        string listingId FK
        string kind @default("IMAGE") "IMAGE/VIDEO"
        string url
        int order @default(0)
    }

    Favorite {
        string id PK
        string userId FK
        string listingId FK
        datetime createdAt
        @@unique(userId, listingId)
    }

    CartItem {
        string id PK
        string userId FK
        string listingId FK
        int qty @default(1)
        datetime createdAt
        @@unique(userId, listingId)
    }

    %% ==================== ORDERS & PAYMENTS ====================
    Order ||--o{ OrderItem : "contains"
    Order ||--o{ Payment : "paidVia"
    Order ||--o{ Dispute : "has"
    Order ||--o{ Review : "reviewedBy"
    Order ||--o{ LedgerEntry : "generates"
    Order ||--|| Conversation : "has"
    Order ||--o{ Message : "discusses"

    Order {
        string id PK
        string orderNumber UK
        string buyerId FK
        string sellerId FK
        enum source "LISTING/PROPOSAL/TUTORING/COMMISSION"
        enum status "PENDING_PAYMENT/PAID_HELD/READY_FOR_MEETUP/IN_PROGRESS/DELIVERED/COMPLETED/CANCELLED/EXPIRED/DISPUTED/REFUND_PENDING/REFUNDED/PARTIALLY_REFUNDED"
        int subtotalCentavos
        int feeCentavos @default(0)
        int totalCentavos
        enum paymentMethod "PAYMONGO/CASH_MEETUP"
        string meetupSpotId FK?
        datetime meetupAt?
        string meetupCodeHash?
        string paymongoCheckoutId?
        datetime expiresAt?
        datetime completedAt?
        datetime createdAt
        datetime updatedAt
    }

    OrderItem {
        string id PK
        string orderId FK
        string listingId FK?
        string titleSnapshot
        int unitPriceCentavos
        int qty @default(1)
    }

    Payment {
        string id PK
        string orderId FK
        string provider @default("PAYMONGO")
        string providerPaymentId?
        string method? "gcash/card/grab_pay/maya/cash"
        enum status "CREATED/PAID/FAILED/REFUNDED/PARTIALLY_REFUNDED"
        int amountCentavos
        json rawJson?
        datetime paidAt?
        datetime createdAt
        datetime updatedAt
    }

    WebhookEvent {
        string id PK
        string provider @default("PAYMONGO")
        string eventId UK
        string type
        json payloadJson
        datetime processedAt
        datetime createdAt
    }

    Refund {
        string id PK
        string paymentId FK
        int amountCentavos
        string reason
        string providerRefundId?
        string status @default("PROCESSED")
        datetime createdAt
    }

    Dispute {
        string id PK
        string orderId FK UK
        string openedById FK
        string reason
        json evidenceUrls?
        enum status "OPEN/INVESTIGATING/RESOLVED_REFUND/RESOLVED_RELEASE/DISMISSED"
        string resolutionNotes?
        string resolvedById?
        datetime createdAt
        datetime updatedAt
    }

    Wallet {
        string id PK
        string userId FK UK
        int balanceCentavos @default(0)
        datetime updatedAt
    }

    LedgerEntry {
        string id PK
        string walletId FK?
        string orderId FK?
        string type "SALE/PLATFORM_FEE/REFUND/PAYOUT/ADJUSTMENT"
        int amountCentavos
        int balanceAfter
        string description?
        datetime createdAt
    }

    Payout {
        string id PK
        string sellerId FK
        int amountCentavos
        string method "GCash/Maya/Bank"
        string accountRef
        enum status "REQUESTED/PROCESSING/PAID/REJECTED/FAILED"
        string processedById?
        datetime processedAt?
        string notes?
        datetime createdAt
    }

    Review {
        string id PK
        string orderId FK UK
        string reviewerId FK
        string revieweeId FK
        int rating @default(5)
        string text
        json mediaUrls?
        string sellerReply?
        datetime createdAt
        datetime updatedAt
    }

    %% ==================== NEEDS BOARD ====================
    NeedThread ||--o{ NeedMedia : "has"
    NeedThread ||--o{ NeedComment : "has"

    NeedThread {
        string id PK
        string authorId FK
        string title
        string body
        string categoryId FK
        int budgetMinCentavos?
        int budgetMaxCentavos?
        datetime deadline?
        enum status "OPEN/AWARDED/CLOSED"
        string awardedProposalId?
        datetime createdAt
        datetime updatedAt
    }

    NeedMedia {
        string id PK
        string threadId FK
        string url
        string kind @default("IMAGE")
        int order @default(0)
    }

    NeedComment {
        string id PK
        string threadId FK
        string authorId FK
        string parentId FK?
        string body
        boolean isProposal @default(false)
        int priceCentavos?
        int etaDays?
        string listingId FK?
        json attachments?
        datetime createdAt
        datetime updatedAt
    }

    %% ==================== TUTORING ====================
    TutorProfile ||--o{ TutorAvailability : "has"
    TutorProfile ||--o{ TutoringSession : "teaches"

    TutorProfile {
        string id PK
        string userId FK UK
        json subjects
        int rateCentavos @default(0)
        boolean isFree @default(false)
        string bio
        enum status "PENDING/APPROVED/REJECTED"
        datetime integrityAgreedAt
        datetime createdAt
        datetime updatedAt
    }

    TutorAvailability {
        string id PK
        string tutorId FK
        int weekday "0=Sun, 1=Mon..."
        string startTime "HH:MM"
        string endTime "HH:MM"
    }

    TutoringSession {
        string id PK
        string tutorId FK
        string learnerId FK
        string subject
        datetime startsAt
        datetime endsAt
        enum mode "SAFE_SPOT/ONLINE"
        string spotId FK?
        string onlineLink?
        enum status "REQUESTED/CONFIRMED/COMPLETED/CANCELLED"
        string orderId FK?
        datetime createdAt
        datetime updatedAt
    }

    Material {
        string id PK
        string ownerId FK
        string title
        string subject
        string fileKey
        string watermarkedKey?
        string status @default("ACTIVE")
        int downloadsCount @default(0)
        datetime createdAt
    }

    %% ==================== EVENTS & PROMOTIONS ====================
    Event ||--o{ EventRsvp : "has"

    Event {
        string id PK
        string organizerUserId FK?
        string businessId FK?
        string title
        string description
        enum type "SELLING_EVENT/POPUP_SHOP/PRODUCT_LAUNCH/CAMPUS_PROMO"
        datetime startsAt
        datetime endsAt
        string locationTag
        string spotId FK?
        string bannerUrl?
        string status @default("APPROVED")
        datetime createdAt
        datetime updatedAt
    }

    EventRsvp {
        string id PK
        string eventId FK
        string userId FK
        datetime createdAt
        @@unique(eventId, userId)
    }

    Promotion {
        string id PK
        string ownerId FK
        enum type "PRODUCT/POSTER/VIDEO/ANNOUNCEMENT"
        string title
        string mediaKey
        string targetType "LISTING/BUSINESS/EVENT"
        string targetId
        datetime startsAt
        datetime endsAt
        string status @default("ACTIVE")
        datetime createdAt
    }

    %% ==================== SAFE SPOTS ====================
    SafeSpot ||--o{ Order : "usedFor"
    SafeSpot ||--o{ TutoringSession : "usedFor"
    SafeSpot ||--o{ Event : "usedFor"

    SafeSpot {
        string id PK
        string name
        string note
        float lat
        float lng
        string photoUrl?
        string hours?
        boolean active @default(true)
        datetime createdAt
    }

    %% ==================== MESSAGES ====================
    Conversation ||--o{ ConversationMember : "has"
    Conversation ||--o{ Message : "contains"
    Conversation ||--|| Order : "for"

    Conversation {
        string id PK
        string type @default("DIRECT") "DIRECT/ORDER"
        string orderId FK? UK
        datetime createdAt
        datetime updatedAt
    }

    ConversationMember {
        string id PK
        string conversationId FK
        string userId FK
        datetime lastReadAt
        @@unique(conversationId, userId)
    }

    Message {
        string id PK
        string conversationId FK
        string senderId FK
        string type @default("TEXT") "TEXT/IMAGE/OFFER_CARD/ORDER_CARD/SYSTEM"
        string body
        string mediaKey?
        boolean isRead @default(false)
        datetime readAt?
        string listingId FK?
        string orderId FK?
        string replyToId FK?
        datetime createdAt
    }

    Block {
        string id PK
        string blockerId FK
        string blockedId FK
        datetime createdAt
        @@unique(blockerId, blockedId)
    }

    %% ==================== MODERATION ====================
    Report ||--o{ Sanction : "resultsIn"

    Report {
        string id PK
        string reporterId FK
        string targetType "USER/LISTING/BUSINESS/THREAD/COMMENT/MESSAGE/TUTOR/EVENT/REVIEW"
        string targetId
        string reason
        string description
        json evidence?
        enum status "OPEN/REVIEWING/UPHELD/DISMISSED"
        string handledById?
        string resolutionNotes?
        datetime createdAt
        datetime updatedAt
    }

    Sanction {
        string id PK
        string userId FK
        string reportId FK?
        enum type "WARNING/TRUST_PENALTY/LISTING_REMOVED/RESTRICTION/SUSPENSION"
        string reason
        datetime expiresAt?
        datetime createdAt
    }

    Appeal {
        string id PK
        string sanctionId FK UK
        string userId FK
        string message
        string status @default("PENDING") "PENDING/APPROVED/REJECTED"
        string reviewerNotes?
        string reviewedById?
        datetime createdAt
    }

    Notification {
        string id PK
        string userId FK
        string type
        json payloadJson
        boolean isRead @default(false)
        datetime createdAt
    }

    AuditLog {
        string id PK
        string actorId FK?
        string action
        string entityType
        string entityId?
        json metaJson?
        datetime createdAt
    }

    Setting {
        string key PK
        json valueJson
        datetime updatedAt
    }
```

## Key Relationships Summary

| Parent Entity | Child Entity | Relationship | Notes |
|--------------|--------------|--------------|-------|
| User | SellerProfile | 1:1 | Optional, for sellers |
| User | Business | 1:N | Student businesses |
| User | Listing | 1:N | As seller |
| User | Order | 1:N | As buyer & seller |
| User | Review | 1:N | As writer & receiver |
| User | NeedThread | 1:N | As author |
| User | TutorProfile | 1:1 | Optional |
| Listing | OrderItem | 1:N | Snapshot at purchase |
| Order | Payment | 1:N | Multiple attempts possible |
| Order | Dispute | 1:1 | Optional |
| NeedThread | NeedComment | 1:N | Includes proposals |
| TutorProfile | TutoringSession | 1:N | As tutor |
| Event | EventRsvp | 1:N | Attendees |
| Conversation | Message | 1:N | Chat history |

## Indexes & Constraints

### Unique Constraints
- `User.email`, `User.schoolIdNumber`
- `User.emailVerificationToken`, `User.passwordResetToken`
- `Business.slug`
- `Category.name`, `Category.slug`
- `Favorite(userId, listingId)`
- `CartItem(userId, listingId)`
- `Review.orderId`
- `ConversationMember(conversationId, userId)`
- `Block(blockerId, blockedId)`
- `EventRsvp(eventId, userId)`

### Important Indexes
- `Listing.status`, `Listing.createdAt`
- `Order.status`, `Order.createdAt`
- `Order.buyerId`, `Order.sellerId`
- `Payment.providerPaymentId`
- `NeedThread.status`, `NeedThread.createdAt`
- `TutorProfile.status`
- `Message.conversationId`, `Message.createdAt`
- `Report.status`, `Report.createdAt`
- `AuditLog.createdAt`
- `Notification.userId`, `Notification.isRead`

---

*Generated from prisma/schema.prisma for e-benTAU BSIT 3A Thesis Project*