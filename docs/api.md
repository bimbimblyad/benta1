# e-benTAU API Documentation

## Overview

RESTful API built with Next.js Route Handlers. All endpoints require authentication via NextAuth session cookies except public endpoints.

**Base URL:** `/api`
**Authentication:** NextAuth session cookie (httpOnly)
**Content-Type:** `application/json` (except multipart/form-data for uploads)

---

## Authentication

### Session
All protected endpoints read session from `next-auth` cookie. Include `credentials: 'include'` in fetch requests.

```typescript
const res = await fetch('/api/orders', {
  credentials: 'include', // Required for session cookie
});
```

### Roles & Status
- **Roles:** `STUDENT`, `EMPLOYEE`, `ADMIN`, `MODERATOR`
- **Status:** `PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`
- Most endpoints require `VERIFIED` status

---

## Public Endpoints

### GET `/api/categories`
Get categories for marketplace, services, or needs.

**Query Parameters:**
- `type` - `MARKETPLACE` | `SERVICE` | `NEED` (default: `MARKETPLACE`)

**Response:**
```json
{
  "categories": [
    { "id": "clx...", "name": "Books & Notes", "slug": "books-notes", "type": "MARKETPLACE" }
  ]
}
```

### GET `/api/safe-spots`
Get verified campus meetup spots.

**Response:**
```json
{
  "spots": [
    { "id": "clx...", "name": "Main Gate Guard Post", "note": "Guarded campus entrance with CCTV...", "lat": 15.63392, "lng": 120.41453, "hours": "Tue–Fri · 7:00 AM – 6:00 PM", "active": true }
  ]
}
```

---

## Authentication Endpoints

### POST `/api/auth/register`
Register new user with school ID photo.

**Content-Type:** `multipart/form-data`

**Fields:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| role | string | Yes | `STUDENT` \| `EMPLOYEE` |
| fullName | string | Yes | 2-100 chars |
| email | string | Yes | Valid email, TAU domain if restricted |
| schoolIdNumber | string | Yes | 5+ chars, unique |
| courseOrDept | string | Yes | 2+ chars |
| phone | string | Yes | PH format: `^(\+63\|0)9\d{9}$` |
| password | string | Yes | 8+ chars |
| confirmPassword | string | Yes | Must match password |
| agreedToTerms | boolean | Yes | Must be true |
| agreedToPrivacy | boolean | Yes | Must be true |
| agreedToAcademicIntegrity | boolean | Yes | Must be true |
| agreedToSafeMeetup | boolean | Yes | Must be true |
| idPhoto | file | Yes | Image, max 5MB |

**Response (201):**
```json
{
  "message": "Registration successful! Your account is pending admin approval.",
  "userId": "clx..."
}
```

### POST `/api/auth/signin`
NextAuth credentials signin (handled by NextAuth).

### POST `/api/auth/signout`
Sign out (handled by NextAuth).

### POST `/api/auth/verify-email`
Verify email with token.

**Body:**
```json
{ "token": "verification-token", "email": "user@tau.edu.ph" }
```

### POST `/api/auth/forgot-password`
Request password reset email.

**Body:**
```json
{ "email": "user@tau.edu.ph" }
```

### POST `/api/auth/reset-password`
Reset password with token.

**Body:**
```json
{ "token": "reset-token", "password": "newpassword", "confirmPassword": "newpassword" }
```

---

## Marketplace

### GET `/api/listings`
List marketplace listings.

**Query Parameters:**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `my` | boolean | false | Current user's listings |
| `sellerId` | string | - | Specific seller's listings |
| `excludeId` | string | - | Exclude listing ID |
| `status` | string | `ACTIVE` | Listing status |
| `type` | string | - | `PRODUCT` \| `SERVICE` |
| `page` | int | 1 | Page number |
| `limit` | int | 20 | Items per page |

**Response:**
```json
{
  "listings": [
    {
      "id": "clx...",
      "type": "PRODUCT",
      "title": "Calculus Textbook",
      "priceCentavos": 45000,
      "status": "ACTIVE",
      "seller": { "id": "...", "fullName": "Marco Santos", "trustScore": 4.9 },
      "category": { "name": "Books & Notes" },
      "media": [{ "url": "...", "kind": "IMAGE" }]
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 50, "totalPages": 3 }
}
```

### POST `/api/listings`
Create new listing (verified users only).

**Body:**
```json
{
  "type": "PRODUCT",
  "title": "Calculus Textbook 8th Ed",
  "description": "Slightly highlighted...",
  "categoryId": "clx...",
  "condition": "USED_GOOD",
  "priceCentavos": 45000,
  "stock": 1,
  "slots": 0,
  "turnaroundDays": 1,
  "meetupSpotIds": ["clx...", "clx..."],
  "businessId": "clx..." // optional
}
```

**Response (201):**
```json
{
  "listing": { "id": "clx...", "title": "...", "status": "ACTIVE", ... }
}
```

### GET `/api/listings/[id]`
Get single listing with full details.

### PUT `/api/listings/[id]`
Update listing (owner/admin only).

### DELETE `/api/listings/[id]`
Delete listing (owner/admin only).

### GET `/api/categories`
See Public Endpoints above.

---

## Cart

### GET `/api/cart`
Get current user's cart.

**Response:**
```json
{
  "cartItems": [
    {
      "id": "clx...",
      "qty": 2,
      "listing": { "id": "...", "title": "...", "priceCentavos": 45000, "media": [...] }
    }
  ],
  "subtotalCentavos": 90000
}
```

### POST `/api/cart`
Add item to cart.

**Body:**
```json
{ "listingId": "clx...", "qty": 1 }
```

### PUT `/api/cart`
Update cart item quantity.

**Body:**
```json
{ "listingId": "clx...", "qty": 3 }
```

### DELETE `/api/cart?listingId=clx...`
Remove item from cart.

---

## Checkout & Orders

### POST `/api/checkout`
Create order from cart.

**Body:**
```json
{
  "cartItemIds": ["clx...", "clx..."],
  "meetupSpotId": "clx...",
  "meetupAt": "2026-11-20T14:00:00.000Z",
  "paymentMethod": "PAYMONGO" // or "CASH_MEETUP"
}
```

**Response (201):**
```json
{
  "order": {
    "id": "clx...",
    "orderNumber": "EBT-A1B2C3D4",
    "totalCentavos": 90000,
    "meetupCode": "123456", // only returned once
    "status": "PENDING_PAYMENT"
  },
  "needsPayment": true
}
```

### POST `/api/paymongo/checkout`
Create PayMongo checkout session for order.

**Body:**
```json
{ "orderId": "clx..." }
```

**Response:**
```json
{
  "checkoutUrl": "https://checkout.paymongo.com/...",
  "checkoutSessionId": "cs_test_..."
}
```

### GET `/api/orders`
List user's orders (buyer & seller).

**Query Parameters:**
- `status` - Filter by order status
- `page`, `limit` - Pagination

### GET `/api/orders/[id]`
Get order details with items, payments, meetup info.

### PUT `/api/orders/[id]`
Update order status (seller/admin/buyer for meetup).

**Body:**
```json
{
  "status": "DELIVERED",
  "meetupCode": "123456" // required for buyer confirmation
}
```

**Valid Transitions:**
```
PENDING_PAYMENT → PAID_HELD, CANCELLED, EXPIRED
PAID_HELD → READY_FOR_MEETUP, IN_PROGRESS, CANCELLED, DISPUTED
READY_FOR_MEETUP → IN_PROGRESS, CANCELLED, DISPUTED
IN_PROGRESS → DELIVERED, CANCELLED, DISPUTED
DELIVERED → COMPLETED, DISPUTED
DISPUTED → RESOLVED_REFUND, RESOLVED_RELEASE, DISMISSED
```

### GET `/api/orders/[id]/success`
PayMongo success redirect page (polls for payment status).

---

## PayMongo Webhooks

### POST `/api/webhooks/paymongo`
PayMongo webhook endpoint.

**Headers:**
- `paymongo-signature`: `t=timestamp,v1=signature`

**Handled Events:**
- `checkout_session.payment.paid`
- `payment.paid`
- `payment.failed`
- `refund.succeeded`

**Security:**
- HMAC-SHA256 signature verification
- 5-minute timestamp tolerance
- Idempotent via `WebhookEvent` table

---

## Needs Board

### GET `/api/needs`
List needs threads.

**Query Parameters:** `category`, `status`, `q`, `page`, `limit`

### POST `/api/needs`
Create need thread (verified users).

**Body:**
```json
{
  "title": "Need Arduino for thesis",
  "body": "Need working Arduino Uno...",
  "categoryId": "clx...",
  "budgetMinCentavos": 30000,
  "budgetMaxCentavos": 60000,
  "deadline": "2026-12-01T23:59:59.000Z"
}
```

### GET `/api/needs/[id]`
Get thread with comments and proposals.

### POST `/api/needs/[id]`
Add comment or proposal.

**Comment Body:**
```json
{ "body": "I can help with that!" }
```

**Proposal Body:**
```json
{
  "body": "I have an Arduino to sell",
  "priceCentavos": 50000,
  "etaDays": 2,
  "listingId": "clx..."
}
```

### POST `/api/needs/[id]/award`
Award proposal (thread author only).

**Body:**
```json
{ "commentId": "clx..." }
```

### POST `/api/needs/[id]/create-order`
Create order from awarded proposal.

**Body:**
```json
{
  "commentId": "clx...",
  "meetupSpotId": "clx...",
  "meetupAt": "2026-11-20T14:00:00.000Z",
  "paymentMethod": "PAYMONGO"
}
```

---

## Tutoring

### GET `/api/tutoring/[id]`
Get tutor profile with availability.

### POST `/api/tutoring/apply`
Apply to become tutor (verified users).

**Body:**
```json
{
  "subjects": ["Calculus", "Physics"],
  "rateCentavos": 20000,
  "isFree": false,
  "bio": "Engineering student...",
  "availability": [
    { "weekday": 1, "startTime": "09:00", "endTime": "11:00" },
    { "weekday": 3, "startTime": "14:00", "endTime": "16:00" }
  ]
}
```

### POST `/api/tutoring/book`
Book tutoring session.

**Body:**
```json
{
  "tutorId": "clx...",
  "subject": "Calculus",
  "startsAt": "2026-11-20T10:00:00.000Z",
  "endsAt": "2026-11-20T11:00:00.000Z",
  "mode": "SAFE_SPOT",
  "spotId": "clx...",
  "onlineLink": "https://meet.google.com/..." // if ONLINE
}
```

### GET `/api/tutoring/materials`
List study materials.

### POST `/api/tutoring/materials`
Upload study material (verified users).

**Content-Type:** `multipart/form-data`
- `title`, `subject`, `file` (PDF/DOCX/PPTX/Image, max 25MB)

---

## Messages

### GET `/api/conversations`
List user's conversations.

### POST `/api/conversations`
Start new conversation.

**Body:**
```json
{
  "participantId": "clx...",
  "listingId": "clx...", // optional
  "orderId": "clx...", // optional
  "initialMessage": "Hi, interested in your item"
}
```

### GET `/api/conversations/[id]/messages`
Get messages with pagination.

**Query:** `cursor`, `limit` (default 50)

### POST `/api/conversations/[id]/messages`
Send message.

**Body:**
```json
{
  "body": "Hello!",
  "type": "TEXT", // or IMAGE, OFFER_CARD, ORDER_CARD, SYSTEM
  "listingId": "clx...", // optional
  "orderId": "clx...", // optional
  "replyToId": "clx..." // optional
}
```

### GET `/api/conversations/[id]`
Get full conversation (marks as read).

### PUT `/api/conversations/[id]`
Block/unblock user.

**Body:**
```json
{ "action": "block" } // or "unblock"
```

---

## Notifications

### GET `/api/notifications`
List user notifications.

**Query:** `cursor`, `limit`, `unread` (boolean)

### POST `/api/notifications`
Admin only - create notification.

### PUT `/api/notifications/[id]`
Mark as read.

### POST `/api/notifications/read-all`
Mark all as read.

### DELETE `/api/notifications/[id]`
Delete notification.

---

## Reviews

### POST `/api/reviews`
Submit review (buyer only, after COMPLETED order).

**Content-Type:** `multipart/form-data`
- `orderId`, `rating` (1-5), `text`, `media` (files, max 3)

### PUT `/api/reviews/[id]`
Seller reply to review.

**Body:**
```json
{ "sellerReply": "Thank you for your feedback!" }
```

---

## Admin Endpoints

### GET `/api/admin/verify-user` (POST)
Verify/reject user registration.

**Body:**
```json
{ "userId": "clx...", "action": "approve", "reason": "Optional rejection reason" }
```

### Admin Pages (Server Components)
- `/admin` - Dashboard with stats
- `/admin/verification` - User verification queue
- `/admin/users` - User management
- `/admin/listings` - All listings
- `/admin/orders` - All orders
- `/admin/payments` - Payment reconciliation
- `/admin/reports` - Reports & disputes
- `/admin/tutors` - Tutor management
- `/admin/events` - Event approvals
- `/admin/safe-spots` - Safe spot management
- `/admin/settings` - Platform settings
- `/admin/audit` - Audit log
- `/admin/export` - CSV exports

---

## Error Responses

### Standard Error Format
```json
{
  "error": "Human-readable error message"
}
```

### HTTP Status Codes
| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request (validation error) |
| 401 | Unauthorized (no session) |
| 403 | Forbidden (not verified/wrong role) |
| 404 | Not Found |
| 409 | Conflict (duplicate) |
| 422 | Unprocessable (business logic) |
| 500 | Server Error |

### Validation Errors
```json
{
  "error": "Field 'email' is required"
}
```

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| Auth (register, login) | 5 req/min |
| Order creation | 10 req/min |
| Messages | 30 req/min |
| File uploads | 5 req/min |
| AI Assistant | 20 req/min |
| Reports | 10 req/min |

---

## File Uploads

**Supported Types:**
- Images: JPEG, PNG, WebP (max 5MB)
- Videos: MP4, WebM (max 25MB, 30s)
- Documents: PDF, DOCX, PPTX (max 25MB)

**Response:**
```json
{ "url": "/uploads/listings/clx...jpg" }
```

---

## Pagination

Standard pagination format:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

Cursor-based (messages):
```json
{
  "messages": [...],
  "nextCursor": "2026-11-15T10:30:00.000Z"
}
```

---

*For thesis project e-benTAU — TAU BSIT 3A*