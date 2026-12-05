# e-benTAU — Full Build Prompt (for Claude Code)

> Paste this whole file into Claude Code at the root of an empty project folder.
> Also place these two files in `/reference/` first:
> 1. `TAU-Bentahan_July_28_2026_1.docx` (the approved project description)
> 2. `e-benTAU-prototype.html` (the clickable prototype)
> Treat both as the source of truth. If this prompt and those files disagree, tell me before you build.

---

## 0. Your role

You are the lead full-stack engineer for **e-benTAU: A Smart Campus Digital Marketplace and Services Platform for the TAU Community**.
This is a **BSIT 3A thesis project** (Kentlee Tomas, Abish Bete, James Lamorena) for **Tarlac Agricultural University (TAU)**.

Build a **real, working, deployable website** — not a mockup. It must run locally, have a real database, real login, real file uploads, and a **real PayMongo payment flow (test mode)**.

Work in phases (Section 14). After each phase: run it, test it, fix it, then give me a short report. Do not move on with broken code.

Keep your replies to me short and in simple English.

---

## 1. What the product is

A **school-only e-commerce and services platform**. Only **verified TAU students and employees** can enter, buy, sell, post, and chat. No public access to listings, except a simple public landing page.

It replaces messy Facebook/Messenger selling with one safe, organized, accountable place.

### General objective
Build a smart and secure digital marketplace that connects TAU students and employees through product exchange, service promotion, student entrepreneurship, tutoring, and community interaction.

### Specific objectives (map every feature to one of these)
1. **Unified marketplace + student business platform** — buy/sell products, offer campus services, create business profiles, promote with images, posters, short videos.
2. **Interactive TAU Needs Board** — users post requests; sellers reply in a **comment thread** with proposals or work samples; the poster **picks a provider**.
3. **Secure, exclusive, verified platform** + **reporting and accountability system** for scams, fake listings, misleading ads, violations.
4. **Peer tutoring, skill sharing, and campus event promotion** — verified tutors, **academic-integrity rules enforced**, business events and announcements.
5. **AI-powered assistant** — helps users navigate, find products/services, understand features and policies.

---

## 2. Non-negotiable rules

1. **Campus-only.** Every page except the landing page, login, register, and policy pages needs a logged-in, **verified** user.
2. **Verification.** Register with TAU email (domain configurable via `ALLOWED_EMAIL_DOMAINS`, may be empty in dev) **plus** student/employee ID and a photo of the school ID. An **admin approves** the account before it can transact. Statuses: `PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`.
3. **Academic integrity.** Tutoring allows: concept explanations, review sessions, study support. It **forbids**: doing assignments, answering exams, creating academic submissions. Enforce this in the UI (agreement checkbox), in listing rules, in the AI assistant, and in moderation. Uploaded study materials get a **watermark** with the uploader's name and "e-benTAU".
4. **Money is held safely.** Online payments go through PayMongo and are held ("escrow") until the buyer confirms the item or service. See Section 7.
5. **Philippine context.** Currency is PHP (₱). Timezone `Asia/Manila`. Mobile-first (most students use phones).
6. **Data Privacy Act of 2012 (RA 10173).** Collect only what is needed, show a privacy notice and consent checkbox at registration, protect ID photos (private storage, admin-only access), allow account data export and deletion request.
7. **Never fake data in production paths.** Seed data is allowed only through a seed script for demo.
8. **No secrets in code.** Use environment variables. Provide `.env.example`.

---

## 3. Tech stack (use this unless I say otherwise)

- **Next.js 15 (App Router) + TypeScript** (strict mode)
- **Tailwind CSS v4** + **shadcn/ui** + lucide-react icons
- **PostgreSQL** + **Prisma ORM**
- **Auth.js (NextAuth v5)** — credentials (email + password, bcrypt/argon2) with email verification
- **Zod** for all input validation; **React Hook Form** for forms
- **TanStack Query** for client data where needed; server actions / route handlers for mutations
- **File storage:** an `StorageProvider` interface with two drivers: local disk (dev) and S3-compatible (prod, e.g. Cloudflare R2 / Supabase Storage). Images + short video (max 30 s / 25 MB). Image resize with `sharp`.
- **Realtime messages & notifications:** Server-Sent Events or Pusher/Ably (pick the simplest that works on the chosen host). Polling fallback is fine.
- **Email:** Resend or Nodemailer (SMTP). Used for verification, receipts, password reset.
- **AI assistant:** Anthropic Claude API (`ANTHROPIC_API_KEY`), server-side only, with a system prompt (Section 6.14).
- **Payments:** **PayMongo** (Section 7).
- **Testing:** Vitest (unit), Playwright (end-to-end).
- **Quality:** ESLint, Prettier, Husky pre-commit, GitHub Actions CI (lint + typecheck + test).
- **Deploy target:** Vercel + managed Postgres (Neon/Supabase). Provide a `docker-compose.yml` for local Postgres.

---

## 4. Design system (copy the prototype)

Open `/reference/e-benTAU-prototype.html` and match its look and feel. Rebuild it as real components.

**Colors (CSS variables)**
```
--background:#f5faf6; --foreground:#0c1f13; --card:#ffffff;
--primary:#16a34a; --primary-dark:#15803d; --primary-deeper:#14532d; --primary-foreground:#ffffff;
--secondary:#052e16; --secondary-foreground:#ffffff;
--muted:#dcfce7; --muted-foreground:#4b7a5e;
--accent:#f0fdf4; --accent-foreground:#0c1f13;
--border:#bbf7d0; --ring:#16a34a; --radius:.75rem
```
Support dark mode as a bonus (keep contrast high).

**Fonts:** `Fraunces` (headings, `font-display`), `Outfit` (body), `DM Mono` (small labels, eyebrows, data). Load with `next/font`.

**Layout:** top nav (logo "e-benTAU" with "TAU" in green, links, "Log in / Register", avatar), page eyebrow label in DM Mono uppercase + big Fraunces title + muted subtitle, rounded cards with green borders, pill buttons, green tag chips per category, footer with Explore / Connect / Account columns.

**Nav links (logged in):** Home · Marketplace · Needs Board · Tutoring · Events · Safe Map · Messages · Orders · Profile. Add a cart icon, notification bell, and AI assistant button. Admins also see **Admin**.

**Accessibility:** WCAG 2.1 AA, keyboard friendly, alt text, visible focus, `aria-live` for toasts. **Responsive:** design at 360 px first.

Replace prototype placeholder text ("Prototype: data is for demonstration only", "Placeholder: campus map…") with real content.

---

## 5. Users and roles

| Role | Can do |
|---|---|
| `STUDENT` | Everything in "Target Users — TAU Students" in the project doc: account, buy/sell, services, business profile, promote, tutor/find tutor, Needs Board, reviews, events |
| `EMPLOYEE` | Buy/sell, offer services, tutor/consult, support student businesses, interact |
| `ADMIN` | Approve/reject verification, moderate reports, manage categories, safe spots, fees, refunds, payouts, view analytics, audit log |
| `MODERATOR` (optional) | Handle reports and listings only |

Any verified user can be both buyer and seller. A user becomes a **seller** by completing a short seller profile (payout details, agrees to seller rules).

---

## 6. Features to build (module by module)

For each module: pages, database tables, API, validation, empty/loading/error states, and tests.

### 6.1 Auth and verification
- Register: role (Student/Employee), full name, TAU email, ID number, course/year or department/office, phone (PH format), password, ID photo, consent checkboxes (Terms, Privacy, Academic Integrity, Safe Meetup Policy).
- Email verification link. Login, logout, forgot/reset password, change password, rate-limit login.
- Admin verification queue: view ID photo (signed URL, private), approve/reject with reason, notify the user.
- Unverified users can only see a "waiting for approval" page.

### 6.2 Campus Marketplace (products)
- Listing: title, description, category, condition (New / Used – Good / Used – Fair / Upcycled / Digital), price, stock quantity, 1–6 images, optional video, tags, meetup spot preference, status (`DRAFT`, `ACTIVE`, `SOLD_OUT`, `HIDDEN`, `REMOVED`).
- Categories from prototype + doc: Books, School Supplies, Electronics, Uniforms, Food, Art & Crafts, Fashion, Academics, Personal Items, Appliances, Services.
- Browse page like the prototype: search, category chips, Products / Services toggle, sort (newest, price, rating), pagination or infinite scroll, like/save (♡), seller badge with Trust Score and rating.
- Product detail page: gallery, seller card, reviews, **Add to cart**, **Buy now**, **Message seller**, **Report listing**.
- Seller dashboard: create/edit/pause listings, stock, views, sales, orders to fulfil.
- Food listings: show "prepared on", allergen note field, and a rule that perishable items must be handed over same day.

### 6.3 Service Marketplace and commissions
- Service listing: type (Tutoring excluded — it has its own module), starting price, turnaround, open slots, portfolio samples, packages (Basic/Standard/Premium optional).
- Examples: printing, graphic design, photography, programming help, editing, embroidery, music.
- Flow: buyer sends **commission request** (brief + files) → seller **accepts and quotes** → buyer pays through PayMongo → seller delivers → buyer approves or asks revision (limit set by seller) → funds released.
- Slots count down when accepted, and come back if cancelled.

### 6.4 Student Business Profiles
- Business page: logo, banner, name, description, categories, social handles, contact preference, products and services, events, reviews, follower count, Trust Score.
- A student can own several businesses. Employees can "support" a business (listed as supporter).
- Follow / unfollow. Feed of updates from followed businesses on Home.

### 6.5 Advertisement and Promotion
- Promotion types: product images, **business posters**, **short promo videos**, announcements.
- Promotion posts appear in a "Promoted" section on Home, in category pages, and in the Events page.
- Admin approves promotions (quick review) before they go live. Fields: title, media, link target (listing/business/event), start and end date, status.
- Free for now; add a `PromotionPlan` table so paid boosts via PayMongo can be added later (keep it off by default).

### 6.6 TAU Needs Board (forum style) — IMPORTANT
The panelist wants this to work like a **forum**:
- A buyer posts a **thread**: "I want this and this" — title, details, category, budget range (optional), deadline (optional), up to 4 reference photos (5 MB each; keep the drag-and-drop uploader and photo viewer from the prototype).
- Sellers/providers **reply in the thread** with a **proposal**: message, price offer, estimated time, attachments, link to one of their listings, or **work samples**.
- Anyone can post normal comments; proposals are marked with a "Proposal" badge and show the provider's Trust Score.
- Thread owner can **Select provider** (marks the thread `CLOSED`/`AWARDED`, highlights the chosen proposal, notifies everyone). Owner can reopen.
- After selecting, owner can **Create order from proposal**, which goes into the normal checkout (Section 7).
- Features: threaded replies (one level of nesting), edit/delete own, like, share link, "I can help" button (jumps to proposal box), filters (category, open/closed, newest, most replies), search, report.
- Categories from prototype: General, Electronics, Tutoring, Art & Crafts, Transport, Academics, Commissions, Appliances, Services.
- Needs posts about assignments/exams are blocked by the integrity rules (Section 10: keyword + AI check → flag for moderator).

### 6.7 Trust Score and Reviews
- Reviews only after a **completed order** (verified purchase). 1–5 stars, text, optional photos, one review per order, seller can reply once.
- **TAU Trust Score** (0–5.0, shown like "Trust 4.8 · Verified"). Store the inputs and recompute on events. Starting formula (put the weights in a config file so the thesis can tune them):
  ```
  trust = clamp(0, 5,
      0.55 * bayesianAverageRating
    + 0.20 * completionRate * 5
    + 0.10 * responseRate  * 5
    + 0.10 * verificationBonus (verified=5, else 0)
    + 0.05 * tenureBonus
    - reportPenalty )
  ```
  - Bayesian average: `(C*m + sum(ratings)) / (C + n)` with `C=5`, `m=4.0`.
  - `reportPenalty`: each **upheld** report subtracts points (config), decays after 90 days.
  - New users show "New seller" until 3 completed interactions.
- Badges: Verified, Top Seller, Reliable Tutor, Fast Responder.
- Show Trust Score on every listing card, profile, tutor card, proposal, and business page.

### 6.8 Reporting and Accountability
- "Report" on listings, users, businesses, threads, comments, messages, tutors, events, reviews.
- Reasons: Scam, Fake listing, Fraudulent business, Unreliable tutor, Misleading advertisement, Policy violation, Academic dishonesty, Other. Add description and screenshots.
- Admin report queue: status (`OPEN`, `REVIEWING`, `UPHELD`, `DISMISSED`), assign moderator, internal notes, see evidence and order history.
- Actions (log each in an **audit log**): **Warning → Trust Score reduction → Listing removal → Temporary restriction (with end date) → Account suspension**. Notify the reported user with the reason and an **appeal** button.
- Repeat-offender rules: 3 upheld reports → auto temporary restriction (config).
- Anti-abuse: limit reports per day; false-report tracking.

### 6.9 Tutoring Support
- **Tutor profile:** subjects, rate (Free or ₱/hr), bio, availability calendar, verified badge (admin approves tutors), sessions completed, Trust Score.
- **Find tutors:** search + filters (subject, rate, rating, availability).
- **Schedule/booking:** weekly grid like the prototype (Open/Busy slots), choose a **Safe Map spot** or online meeting link, tutor confirms. Paid sessions use PayMongo (Section 7); free sessions skip payment.
- **Become a Tutor:** form + **Academic Integrity agreement** (must tick). 
- **Learning materials:** upload PDF/DOCX/PPT/images, **auto-watermark** (PDF via `pdf-lib`, images via `sharp`) with uploader name + "e-benTAU" + date. Download only for verified users. Report button.
- **Rules shown on the page:** Allowed — concept explanations, review sessions, study support. Not allowed — completing assignments, answering exams, creating academic submissions.
- Post-session: both sides confirm done → review → payment release.

### 6.10 Business Events and Announcements
- Events: title, description, date, start/end time, **campus location tag** (choose from Safe Map spots or custom), banner, type (Selling event, Pop-up shop, Product launch, Campus promotion), organizer (user or business), RSVP/interested count.
- Calendar view + list view. Reminder notifications. Admin approval for events outside normal categories.
- Organizations can post announcements (text + image).

### 6.11 Safe Meetup Map
- Real, editable list of approved campus meetup spots (admin manages): name, note ("Staffed 24/7, well lit"), coordinates, photo, opening hours.
- Interactive map (Leaflet + OpenStreetMap, or the static TAU campus image with pins — start with Leaflet; allow image overlay later). Ask me for the real TAU coordinates; if I do not give them, use clearly marked placeholders in the seed data.
- Used in: order meetup, tutoring sessions, events, messages ("Use this spot").
- **Meetup confirmation code:** at handover, the buyer shows a 6-digit code; the seller enters it → proves the handover happened (used in Section 7).

### 6.12 Messages
- 1-to-1 chat (and per-order thread). Conversation list with unread badge, online dot, last message. Message types: text, image, "offer" card, "order" card, system messages.
- Start chat from listing, profile, proposal, tutor. "Book Tutoring" shortcut from the prototype chat header.
- Report/block user. Basic profanity and scam-link filter (links to outside payment apps → warning banner: "Pay only through e-benTAU to stay protected").
- Rate-limit and store messages; admin can read only reported conversations.

### 6.13 Notifications
- In-app bell + email for: verification result, new message, new proposal, proposal selected, order paid, order status changes, meetup reminder, report outcome, review received, event reminder, payout released.
- User notification settings.

### 6.14 AI-Powered Assistant
- Floating chat button on every page. Uses Claude API via a server route (never expose the key).
- It can: explain features, answer FAQs, guide users step by step ("How do I post on the Needs Board?"), **search products/services/tutors** via tool calls against the database (read-only, only public fields, only for logged-in verified users), and explain policies (payments, safe meetup, trust score, academic integrity).
- It must **refuse** to do homework/exams for users, and explain the academic-integrity rule.
- It cannot change data, move money, or reveal private data. Add rate limits and conversation logging (with a "do not log" privacy option off by default → disclose in policy).
- Show source links to listings/pages it mentions. Add a "Was this helpful?" feedback.
- Add a small "knowledge base" folder (`/content/kb/*.md`) with FAQs and policies that the assistant retrieves from.

### 6.15 Admin Dashboard
- Overview cards: users, pending verifications, active listings, orders, GMV (gross sales), open reports, tutoring sessions.
- Screens: Verification queue · Users · Listings · Businesses · Needs Board threads · Reports · Orders & Payments · Refunds · Payouts · Promotions · Events · Tutors · Safe Spots · Categories · Platform settings (fees, Trust weights, limits) · Audit log.
- Export CSV for orders, payments, users (for the thesis data).
- Analytics page (charts) to support the thesis results chapter.

### 6.16 Public pages
- Landing page (hero from the prototype: "Your campus. Your hustle."), how it works, features, safety, FAQ, contact.
- Terms, Privacy Notice, Academic Integrity Policy, Safe Meetup Policy, Refund & Dispute Policy, Seller Rules.

---

## 7. Checkout and PayMongo (core requirement)

### 7.1 Goal
Let buyers pay **online** for products, service commissions, accepted Needs Board proposals, and paid tutoring sessions, using **PayMongo**. Also allow **"Pay at meetup (cash)"** as an option, because it is common on campus — but online payment is the default and the safest.

### 7.2 Payment methods
Use **PayMongo Checkout Sessions** (hosted page), so we never touch card data (PCI stays with PayMongo). Enable the methods available on our PayMongo account: **GCash, Maya, GrabPay, cards, QR Ph, and online banking** as available. Do **not** hard-code the list: read the enabled methods from the PayMongo "merchant payment methods" endpoint or from an env/setting `PAYMONGO_PAYMENT_METHODS`.

> Verify exact field names, endpoints, and event names in the official docs before coding: https://developers.paymongo.com/docs — Checkout Sessions, Webhooks, Refunds. Do not guess.

### 7.3 Flow
```
Cart/Buy now → Review order → Choose meetup spot + time → "Pay with PayMongo"
 → Server creates Order (PENDING_PAYMENT) + PayMongo Checkout Session
 → Redirect buyer to checkout_url
 → Buyer pays (GCash / Maya / card / etc.)
 → PayMongo redirects to /orders/[id]/success (UI only — do NOT trust this)
 → PayMongo sends WEBHOOK → we verify signature → mark Payment PAID, Order PAID_HELD
 → Seller is notified: "Prepare the item / start the work"
 → Meetup at a Safe Spot → buyer shows 6-digit code → seller enters it
   (or buyer taps "I received it")
 → Order COMPLETED → funds RELEASED to seller wallet (ledger) → review unlocked
```
Services/tutoring: "delivered" replaces "meetup", and the buyer approves the delivery.
Auto-release: if the buyer does nothing **72 hours** after the seller marks delivered, release automatically (configurable). Digital study packs: release after the buyer downloads or after 24 h.

### 7.4 Order and payment statuses
- `Order`: `PENDING_PAYMENT` → `PAID_HELD` → `READY_FOR_MEETUP` / `IN_PROGRESS` → `DELIVERED` → `COMPLETED`; side states `CANCELLED`, `EXPIRED` (unpaid after 30 min), `DISPUTED`, `REFUND_PENDING`, `REFUNDED`.
- `Payment`: `CREATED`, `PAID`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`.
- `Payout` (seller): `HELD`, `AVAILABLE`, `REQUESTED`, `PAID`, `FAILED`.
- Use a **state machine** module with allowed transitions only. Every transition writes an audit row.

### 7.5 Server rules (security)
- Create Checkout Sessions **only on the server** with the **secret key**. Never expose `sk_...` to the browser.
- API auth: HTTP Basic with the secret key as username, empty password. 
- Amounts are sent in **centavos** (integer). Use integer money everywhere (store `amountCentavos Int`). Never use floats for money.
- **Recompute price on the server** from the database. Ignore any price sent by the client.
- Put `orderId` and `paymentId` in the checkout `metadata`, and store the Checkout Session ID on the Order.
- **Webhook endpoint** `POST /api/webhooks/paymongo`:
  - Read the **raw body**. Verify the `Paymongo-Signature` header (HMAC-SHA256 with the webhook secret; test vs live signature fields) using a constant-time compare. Reject if invalid or if the timestamp is too old.
  - Subscribe to `checkout_session.payment.paid`, `payment.paid`, `payment.failed` (confirm names in docs; handle refund events too if available).
  - **Idempotent:** store each event ID in `WebhookEvent` (unique). If seen, return 200 and do nothing.
  - Respond 2xx fast; do heavy work after. Log failures. Retry-safe.
  - Confirm by **retrieving the session/payment from PayMongo** before marking paid (defense in depth).
- Success page only shows status by reading **our database**. If still pending, poll for a few seconds.
- Handle: buyer closes the page, double webhook, webhook before redirect, failed payment, expired session, amount mismatch (flag and alert admin).
- Stock: **reserve stock** when the order is created; release on expiry/cancel.
- A seller **cannot buy their own listing**. Buyer and seller must both be `VERIFIED` and not restricted.
- Rate-limit order creation. CSRF-safe. Validate everything with Zod.

### 7.6 Money held for sellers ("escrow ledger")
PayMongo pays our PayMongo account balance. For the thesis build:
- Keep an internal **ledger** (`LedgerEntry`: order id, type `SALE`, `PLATFORM_FEE`, `PAYMONGO_FEE_ESTIMATE`, `REFUND`, `PAYOUT`, amount, balance).
- When an order is `COMPLETED`, credit the seller's **wallet balance** (net of the platform fee, default **0%**, configurable in Admin settings).
- Seller adds payout details (GCash number / Maya / bank). Seller taps **Request payout** (minimum amount configurable). **Admin reviews and sends the payout** (manually, or through a PayMongo payout/transfer feature if our account supports it — check the docs; keep it behind a `PayoutProvider` interface so it can be swapped).
- Show buyers and sellers clear receipts and a transaction history page.
- **Do not claim legal escrow.** In the UI call it "Protected payment — held until you confirm".
- Add a note in `/docs/payments.md` explaining that real production use needs a PayMongo business account, and a review of BSP/legal requirements for holding funds. I (the student) will discuss this with my adviser.

### 7.7 Refunds and disputes
- Buyer can **Cancel** before the seller starts → automatic full refund through the PayMongo Refunds API.
- Buyer can **Open dispute** within 72 h after meetup/delivery: reason, evidence photos, chat history is attached. Funds stay held.
- Admin resolves: full refund, partial refund, or release to seller. Admin action calls the PayMongo Refund API and logs it. Notify both sides.
- Seller no-show → refund + Trust Score penalty.

### 7.8 Receipts and reports
- Email + in-app receipt (order number, items, amount, method, date, PayMongo reference). Downloadable PDF receipt.
- Admin Payments page: filter by date/status/method, reconcile with PayMongo reference IDs, export CSV.

### 7.9 Test mode first
- Use `PAYMONGO_SECRET_KEY=sk_test_...` and `NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY=pk_test_...`.
- Local webhooks: tell me exactly how to expose localhost (e.g., ngrok/Cloudflare Tunnel) and how to register the webhook once.
- Write an integration test that simulates a signed webhook with a fixture payload.
- Add an **admin-only "Simulate payment"** button that works **only when `PAYMONGO_MODE=test`** so we can demo without real money.
- Add a clear banner "TEST MODE — no real money" when in test mode.

---

## 8. Data model (Prisma) — starting outline

Create the full schema, add indexes, and migrations. Names can change if you have a better idea; keep the meaning.

```
User(id, role, status, email, passwordHash, fullName, schoolIdNumber, idPhotoKey, course/year or office,
     phone, avatarUrl, bio, socialHandle, trustScore, trustInputsJson, restrictedUntil, createdAt…)
SellerProfile(userId, payoutMethod, payoutAccountName, payoutAccountNumberEncrypted, agreedAt)
Business(id, ownerId, name, slug, logo, banner, description, categories, socials, trustScore)
BusinessSupporter(businessId, userId)
Follow(followerId, targetType, targetId)
Category(id, name, type)
Listing(id, sellerId, businessId?, type[PRODUCT|SERVICE], title, description, categoryId, condition,
        priceCentavos, stock, slots, turnaroundDays, status, views, meetupSpotIds…)
ListingMedia(id, listingId, kind[IMAGE|VIDEO], key, order)
Favorite(userId, listingId)
Cart(userId) CartItem(cartId, listingId, qty)
Order(id, number, buyerId, sellerId, source[LISTING|PROPOSAL|TUTORING|COMMISSION], status,
      subtotalCentavos, feeCentavos, totalCentavos, paymentMethod[PAYMONGO|CASH_MEETUP],
      meetupSpotId, meetupAt, meetupCodeHash, paymongoCheckoutId, expiresAt, completedAt…)
OrderItem(orderId, listingId, titleSnapshot, unitPriceCentavos, qty)
Payment(id, orderId, provider, providerPaymentId, method, status, amountCentavos, rawJson, paidAt)
WebhookEvent(id, provider, eventId UNIQUE, type, payloadJson, processedAt)
Refund(id, paymentId, amountCentavos, reason, providerRefundId, status)
Dispute(id, orderId, openedBy, reason, status, resolution, resolvedBy)
Wallet(userId, balanceCentavos) LedgerEntry(id, walletId?, orderId?, type, amountCentavos, balanceAfter, createdAt)
Payout(id, sellerId, amountCentavos, method, accountRef, status, processedBy)
Review(id, orderId UNIQUE, reviewerId, revieweeId, rating, text, media, sellerReply)
NeedThread(id, authorId, title, body, categoryId, budgetMin, budgetMax, deadline, status, awardedProposalId?)
NeedMedia(id, threadId, key)
NeedComment(id, threadId, authorId, parentId?, body, isProposal, priceCentavos?, etaDays?, listingId?, attachments)
TutorProfile(userId, subjects[], rateCentavos|free, bio, status[PENDING|APPROVED], integrityAgreedAt)
TutorAvailability(tutorId, weekday, start, end)
TutoringSession(id, tutorId, learnerId, subject, startsAt, endsAt, mode[SAFE_SPOT|ONLINE], spotId?, link?, status, orderId?)
Material(id, ownerId, title, subject, fileKey, watermarkedKey, status)
Event(id, organizerUserId?, businessId?, title, description, type, startsAt, endsAt, locationTag, spotId?, banner, status)
EventRsvp(eventId, userId)
Promotion(id, ownerId, type, title, mediaKey, targetType, targetId, startsAt, endsAt, status)
SafeSpot(id, name, note, lat, lng, photoKey, hours, active)
Conversation(id, type, orderId?) ConversationMember(…) Message(id, conversationId, senderId, type, body, mediaKey, createdAt, readAt)
Block(blockerId, blockedId)
Report(id, reporterId, targetType, targetId, reason, description, evidence, status, handledBy, resolution, createdAt)
Sanction(id, userId, type[WARNING|TRUST_PENALTY|LISTING_REMOVED|RESTRICTION|SUSPENSION], reason, expiresAt, reportId)
Appeal(id, sanctionId, message, status)
Notification(id, userId, type, payloadJson, readAt)
AssistantChat(id, userId, messagesJson, createdAt)
AuditLog(id, actorId, action, entityType, entityId, metaJson, createdAt)
Setting(key, valueJson)
```
Money fields are `Int` centavos. Soft-delete where it matters. Add `createdAt/updatedAt` everywhere.

---

## 9. Routes (App Router)

```
/                       landing (public)
/login /register /verify-email /forgot-password /reset-password /pending-approval
/home                   feed: promoted, featured products, open services, upcoming events
/marketplace            products + services browse
/marketplace/[id]       detail
/sell/new  /sell/[id]/edit   create/edit listing
/cart  /checkout  /orders  /orders/[id]  /orders/[id]/success  /orders/[id]/dispute
/needs  /needs/new  /needs/[id]          forum threads + proposals
/tutoring  /tutoring/tutors/[id]  /tutoring/schedule  /tutoring/become-a-tutor  /tutoring/materials
/events  /events/[id]
/businesses  /businesses/[slug]  /businesses/new
/safe-map
/messages  /messages/[conversationId]
/notifications
/profile/[username]  /settings (account, notifications, payout, privacy, export/delete data)
/wallet  /wallet/payouts
/admin/*                 (see 6.15)
/policies/*              terms, privacy, academic-integrity, safe-meetup, refunds, seller-rules
/api/webhooks/paymongo   webhook
/api/assistant           AI chat
```

---

## 10. Academic integrity enforcement (Objective 4)

- Tutor registration and each tutoring booking shows the rules and requires a checkbox.
- Content check (keyword rules + a Claude classification call, async) on: tutoring listings, Needs posts, proposals, materials descriptions, and messages that are reported. Patterns like "do my assignment", "answer my exam", "take my quiz", "write my thesis for me" are flagged → hidden pending moderator review, user gets a polite explanation.
- Materials are watermarked; downloads are logged.
- The AI assistant refuses these requests and points to allowed alternatives (explain the concept, review together).

---

## 11. Security and quality checklist

- Password hashing (argon2/bcrypt), session cookies `httpOnly`, `secure`, `sameSite`.
- Authorization on **every** server action and route (ownership + role + status). Write tests for IDOR.
- Zod validation on all input, output encoding, CSP headers, upload checks (type, size, magic bytes), virus-scan hook placeholder.
- Private storage for ID photos and order evidence; signed URLs with short expiry.
- Rate limits: login, register, messages, reports, orders, assistant, uploads.
- Encrypt payout account numbers at rest. Never log secrets or full payloads with personal data.
- Audit log for every admin and money action.
- Backups note, error monitoring (Sentry optional), health check `/api/health`.
- Performance: image resizing, pagination, DB indexes, `next/image`.

---

## 12. Seed data and demo

Create `prisma/seed.ts` with: 1 admin, 2 moderators(optional), 12 verified users (students + employees), 3 pending users, 8 products and 6 services from the prototype, 3 businesses, 8 Needs threads with proposals (include one awarded), 3 tutors with availability, 3 events, 5 safe spots, sample reports, sample orders in each status, and reviews.
Create a **demo script** (`/docs/demo-script.md`) for the thesis defense: step-by-step path covering register → admin approve → list → buy with PayMongo test → meetup code → review → report → admin action → Needs Board award → tutoring → AI assistant.

---

## 13. Documentation and thesis support

Generate in `/docs`:
- `README.md` (setup in under 10 minutes), `.env.example` with every variable explained.
- `architecture.md` (diagram in Mermaid), `erd.md` (Mermaid ER diagram), `api.md`.
- `payments.md` (flow diagram, statuses, webhook handling, test cards/wallets, going live checklist).
- `user-manual.md` (student, employee, admin).
- `test-plan.md` with test cases (ID, feature, steps, expected, result) mapped to the 5 objectives.
- `evaluation.md`: a **questionnaire template based on ISO/IEC 25010** (functionality, usability, reliability, performance, security, compatibility, maintainability, portability) with a Likert 1–5 scale, for students, staff, and teachers as respondents.
- `privacy-and-compliance.md` (RA 10173 mapping).

**Env vars (`.env.example`)**
```
DATABASE_URL=
AUTH_SECRET=
APP_URL=
ALLOWED_EMAIL_DOMAINS=
STORAGE_DRIVER=local|s3  S3_ENDPOINT= S3_BUCKET= S3_ACCESS_KEY= S3_SECRET_KEY=
EMAIL_FROM= RESEND_API_KEY= (or SMTP_*)
ANTHROPIC_API_KEY=
PAYMONGO_MODE=test|live
PAYMONGO_SECRET_KEY=
NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY=
PAYMONGO_WEBHOOK_SECRET=
PAYMONGO_PAYMENT_METHODS=gcash,paymaya,grab_pay,card,qrph
PLATFORM_FEE_BPS=0
ORDER_EXPIRY_MINUTES=30
AUTO_RELEASE_HOURS=72
DISPUTE_WINDOW_HOURS=72
ENCRYPTION_KEY=
```

---

## 14. Build order (do it in phases, test each one)

1. **Foundation** — repo, Next.js, Tailwind, shadcn, design tokens, fonts, layout/nav/footer, Prisma + Postgres (docker-compose), CI, lint rules.
2. **Auth + verification + admin approval** — Section 6.1. Role guards. Notifications skeleton.
3. **Marketplace** — listings, media upload, browse, detail, favorites, seller dashboard, categories.
4. **Cart, orders, safe spots, meetup code** — with **cash-at-meetup** first, using the state machine.
5. **PayMongo** — Section 7 in full (checkout, webhook, escrow ledger, refunds, receipts, test-mode simulator). Integration tests.
6. **Messages + notifications (realtime).**
7. **Needs Board forum + proposals + award + create order from proposal.**
8. **Reviews + Trust Score + business profiles + follow.**
9. **Reporting, sanctions, appeals, audit log, admin dashboard.**
10. **Tutoring (profiles, booking, paid sessions, materials + watermark, integrity rules).**
11. **Events, announcements, promotions.**
12. **AI assistant** with tools and knowledge base.
13. **Polish** — accessibility, mobile, empty/error states, performance, security review, e2e tests, seed, docs, demo script.

**Definition of done for each phase:** it runs, typecheck + lint + tests pass, I can click through it, and you give me a 5-line summary (what was built, how to test, what is missing).

---

## 15. Before you start — ask me only these (then begin immediately)

1. Does TAU have an official email domain for students/employees? (If not, ID photo + admin approval only.)
2. Do we already have a PayMongo account and test keys? (If not, build with placeholders and the test-mode simulator.)
3. Where will we host (Vercel, or a school server/VPS)?
4. Real TAU safe meetup spots and coordinates? (Otherwise use placeholders.)
5. Platform fee: keep 0% for the thesis demo? 

If I do not answer, use these defaults: no domain restriction, placeholders + simulator, Vercel + Neon, placeholder spots, 0% fee. State your assumptions at the top of `README.md`.

## 16. Working rules for you

- Follow the prototype's pages, names, and look. Improve it, do not replace it.
- Do not invent PayMongo API details — read the official docs and cite the page in code comments.
- Prefer simple, readable code over clever code (this is a student project that must be explained at defense). Comment the important parts: payments, state machine, trust score, webhook.
- Never put secrets in the repo. Never trust the client for price, role, or status.
- If something is unclear or risky (money, privacy, legal), stop and ask me.
- Commit small and often with clear messages.
