# e-benTAU Demo Script for Thesis Defense

> **Demo accounts were removed before real-user testing.** The credentials below
> only exist after running the local seed, which wipes the database:
> `$env:ALLOW_DEMO_SEED="true"; npm run db:seed`. Never run the seed against the
> real deployment.

## Overview
This script provides a step-by-step demonstration path covering all 5 research objectives. Total demo time: ~20-25 minutes.

## Prerequisites
- Running e-benTAU instance (local or deployed)
- Pre-seeded database (run `npm run db:seed`)
- PayMongo test credentials configured
- 3 browser windows/tabs for different users:
  - **Admin**: admin@tau.edu.ph / Demo123!
  - **Seller (Kentlee)**: kentlee@tau.edu.ph / Demo123!
  - **Buyer (Abish)**: abish@tau.edu.ph / Demo123!

---

## Demo Flow

### 1. Registration & Admin Verification (2 min)
**Objective 3: Secure, Exclusive, Verified Platform**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1.1 | Open `/register` in new incognito window | Registration form loads |
| 1.2 | Fill form: Student, name "Demo User", email demo@tau.edu.ph, ID 2026-9999, BSIT 1A, phone 09170000999, password Demo123! | All validations pass |
| 1.3 | Upload sample school ID photo | Photo preview shows |
| 1.4 | Check all 4 policy checkboxes | Submit enabled |
| 1.5 | Submit registration | "Account pending approval" message |
| 1.6 | Switch to Admin tab, go to `/admin/verification` | New user appears in queue |
| 1.7 | Click user card, view ID photo, click **Approve** | User status → VERIFIED, wallet created |
| 1.7 | Switch to Demo User tab, refresh | Redirected to `/home`, full access granted |

**Key Points**: "Only verified TAU members can transact. Admin reviews ID photo before approval."

---

### 2. Create Listings (3 min)
**Objective 1: Unified Marketplace + Student Business Platform**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 2.1 | As Kentlee (Seller), go to `/sell/new` | Form with Product/Service tabs |
| 2.2 | Select **Product**, fill: "Calculus Textbook 9th Ed", description, Books & Notes, Used-Good, ₱350.00, stock 2 | Form validates |
| 2.3 | Upload 2 photos | Previews shown |
| 2.3 | Select "Main Gate Guard Post" as meetup spot | Spot selected |
| 2.4 | Click **Publish Listing** | Redirect to listing detail |
| 2.5 | Go to `/sell/new` again, select **Service** | Service form loads |
| 2.6 | Fill: "Logo Design for Orgs", description, Commissions, ₱500.00, 3 slots, 3 days | Form validates |
| 2.7 | Upload portfolio image | Preview shown |
| 2.8 | Publish | Redirect to listing |

**Key Points**: "Products have stock, services have slots. Both support photos/video. Meetup spots required."

---

### 3. Browse & Purchase with PayMongo (5 min)
**Objective 1 & 3: Marketplace + Secure Payments**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 3.1 | As Abish (Buyer), go to `/marketplace` | Listings visible with trust scores |
| 3.2 | Search "Calculus", filter Books & Notes | Results filtered |
| 3.3 | Click Kentlee's textbook listing | Detail page with gallery, seller card |
| 3.4 | Click **Buy Now** | Checkout page loads |
| 3.5 | Step 1: Review order → Continue | Order summary shown |
| 3.6 | Step 2: Select "Main Gate Guard Post", tomorrow 2:00 PM | Date/time picker works |
| 3.7 | Step 3: Choose **PayMongo (GCash, Maya, Cards)** | Payment method cards shown |
| 3.8 | Click **Pay with PayMongo** | Redirects to PayMongo checkout |
| 3.9 | Use test GCash: any 11-digit number, OTP 123456 | Payment succeeds |
| 3.10 | Redirected to `/orders/[id]/success` | "Payment Successful!" with meetup code |
| 3.11 | Go to `/orders` | Order shows PAID_HELD status |

**Key Points**: "PayMongo handles PCI compliance. Funds held in escrow until meetup confirmation."

---

### 4. Meetup & Order Completion (3 min)
**Objective 3: Escrow & Safe Meetups**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 4.1 | As Kentlee (Seller), go to `/orders` | Order shows PAID_HELD, "Prepare item" |
| 4.2 | Click order, change status to **Ready for Meetup** | Status updates, buyer notified |
| 4.3 | As Abish (Buyer), go to order detail | Shows meetup code **123456** |
| 4.4 | At meetup: Buyer shows code, Seller enters **123456** | "Handover confirmed!" |
| 4.5 | Order status → **COMPLETED** | Funds released to seller wallet |
| 4.6 | Both users see **Leave Review** button | Review flow available |

**Key Points**: "6-digit code proves physical handover. Funds auto-released after 72h if no action."

---

### 5. Reviews & Trust Score (2 min)
**Objective 1: Accountability & Trust**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 5.1 | As Abish, click **Leave Review** | Review form with stars, text, photos |
| 5.2 | Submit: 5 stars, "Great condition, fast meetup!" | Review posted, seller notified |
| 5.3 | Go to Kentlee's profile (`/profile/kentlee`) | Trust Score updated (e.g., 4.9 → 4.9) |
| 5.4 | As Kentlee, reply to review | "Thank you! Happy studying!" |
| 5.5 | Show Trust Score on listing cards | Score visible everywhere |

**Key Points**: "Bayesian average prevents score manipulation. New sellers show 'New seller' until 3 reviews."

---

### 6. Reporting & Admin Action (2 min)
**Objective 3: Reporting & Accountability**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 6.1 | As Abish, go to a listing, click **Report** | Report modal with reasons |
| 6.2 | Select "Fake listing", add description "Photo doesn't match" | Report submitted |
| 6.3 | As Admin, go to `/admin/reports` | Report appears in Open queue |
| 6.4 | Click report, view evidence, click **Upheld** | Listing removed, trust penalty applied |
| 6.5 | Check Kentlee's profile | Trust Score reduced, sanction logged |
| 6.6 | Show Audit Log at `/admin/audit` | All actions traceable |

**Key Points**: "Escalation: Warning → Trust Penalty → Listing Removal → Restriction → Suspension. 3 upheld = auto restriction."

---

### 7. Needs Board Forum (3 min)
**Objective 2: Interactive TAU Needs Board**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 7.1 | As Abish, go to `/needs/new` | Form with category, budget, deadline |
| 7.2 | Post: "Need Arduino Uno for IoT project", budget ₱300-600 | Thread created with OPEN status |
| 7.3 | As Kentlee, go to `/needs`, click thread | Sees need details |
| 7.4 | Click **Submit Proposal**: "I have Arduino, ₱450, 1 day" | Proposal badge appears |
| 7.5 | As Abish, click **Award** on proposal | Thread → AWARDED, proposer notified |
| 7.6 | Click **Create Order from Proposal** | Order created with proposal price |
| 7.7 | Complete checkout (Cash at Meetup) | Order created, meetup code shown |

**Key Points**: "Forum-style threads. Proposals highlighted with trust scores. Award → Order seamless."

---

### 8. Peer Tutoring & Academic Integrity (3 min)
**Objective 4: Tutoring + Academic Integrity**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 8.1 | As Kentlee, go to `/tutoring/apply` | Application form |
| 8.2 | Add subjects: "Data Structures, Algorithms", rate ₱150/hr, bio, availability | Form validates |
| 8.3 | Check **Academic Integrity Agreement** checkbox | Required to submit |
| 8.4 | Submit → Admin approves | Tutor appears on `/tutoring` |
| 8.6 | As Abish, book session with Kentlee | Select slot, Safe Spot, confirm |
| 8.7 | Try to ask AI: "Do my assignment" | Refused with policy explanation |
| 8.8 | Ask AI: "Explain binary search" | Helpful explanation with steps |

**Key Points**: "Integrity enforced in UI (checkbox), AI (refusal), and moderation (auto-flag). Watermarked materials."

---

### 9. AI Assistant (2 min)
**Objective 5: AI-Powered Assistant**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 9.1 | Click **Ask AI** floating button (any page) | Chat modal opens |
| 9.2 | Ask: "How do I post on Needs Board?" | Step-by-step guide with links |
| 9.3 | Ask: "Find Python tutors under ₱200" | Lists tutors with booking links |
| 9.4 | Ask: "What's the 6-digit code?" | Explains meetup handover |
| 9.5 | Click **Sources** on response | Links to relevant pages/policies |
| 9.6 | Click **Thumbs Up/Down** | Feedback recorded |

**Key Points**: "Server-side only (key never exposed). Searches DB via tools. Refuses academic dishonesty."

---

### 10. Student Business & Events (2 min)
**Objective 1: Student Business Platform**

| Step | Action | Expected Result |
|------|--------|-----------------|
| 10.1 | As Kentlee, create Business Profile | Business created with slug |
| 10.2 | Add logo, banner, description, social links | Business page at `/businesses/kentlee-creative` |
| 10.3 | List product under business | Shows business badge |
| 10.4 | Create Event: "Pop-up Sale Friday" | Event appears on `/events` |
| 10.5 | Abish RSVPs to event | Count increments, reminder sent |

**Key Points**: "Businesses aggregate listings, events, followers. Promotions auto-approved for demo."

---

## Quick Reference: Test Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tau.edu.ph | Demo123! |
| Kentlee (Seller) | kentlee@tau.edu.ph | Demo123! |
| Abish (Buyer) | abish@tau.edu.ph | Demo123! |
| James (Tutor) | james@tau.edu.ph | Demo123! |

## PayMongo Test Credentials
| Method | Test Data |
|--------|-----------|
| Card (Success) | 4242 4242 4242 4242, any future date, any CVC |
| Card (Decline) | 4000 0000 0000 0002 |
| GCash/Maya/GrabPay | Use PayMongo test credentials from dashboard |

---

## Demo Tips

1. **Prepare browser tabs in advance** - 3 tabs logged in as different users
2. **Use separate incognito windows** for clean session isolation
3. **Have PayMongo test credentials ready** - keep dashboard open
4. **Seed database before demo** - `npm run db:seed`
5. **Explain the "why" not just the "what"** - connect to thesis objectives
6. **Handle errors gracefully** - if something fails, explain the error handling

## Objective Mapping Summary

| Demo Section | Objective 1 | Objective 2 | Objective 3 | Objective 4 | Objective 5 |
|--------------|-------------|-------------|-------------|-------------|-------------|
| Registration/Verification | | | ✅ | | |
| Marketplace Listings | ✅ | | ✅ | | |
| PayMongo Checkout | ✅ | | ✅ | | |
| Meetup & Escrow | | | ✅ | | |
| Reviews & Trust Score | ✅ | | ✅ | | |
| Reporting & Moderation | | | ✅ | | |
| Needs Board | | ✅ | | | |
| Tutoring & Integrity | | | | ✅ | |
| AI Assistant | | | | | ✅ |
| Business & Events | ✅ | | | | |

---

*Total Demo Time: ~25 minutes*
*Adjust pacing based on panel questions. Have backup screenshots ready.*