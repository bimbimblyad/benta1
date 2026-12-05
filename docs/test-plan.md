# e-benTAU Test Plan

## Overview

This test plan covers all features of e-benTAU mapped to the 5 research objectives. Tests include unit tests (Vitest), integration tests, and end-to-end tests (Playwright).

## Test Environment

- **Unit/Integration**: Vitest + jsdom
- **E2E**: Playwright (Chromium, Firefox, WebKit)
- **Database**: SQLite (test) / PostgreSQL (CI)
- **PayMongo**: Test mode with mock webhooks

---

## Objective 1: Unified Marketplace + Student Business Platform

### TC-001: Marketplace Listing CRUD
| Step | Action | Expected |
|------|--------|----------|
| 1 | Login as verified student | Redirected to dashboard |
| 2 | Navigate to `/sell/new` | Form loads with Product/Service tabs |
| 3 | Fill product form (title, desc, category, condition, price, stock) | Validation passes |
| 4 | Upload 3 images | Previews shown, upload succeeds |
| 5 | Click Publish | Redirect to listing detail page |
| 6 | Verify listing appears in `/marketplace` | Listing visible with correct data |
| 7 | Edit listing from dashboard | Changes saved and reflected |
| 8 | Mark as sold | Status changes to SOLD_OUT |
| 9 | Delete listing | Removed from marketplace |

**Pass Criteria**: All steps complete without errors

### TC-002: Service Listing with Slots
| Step | Action | Expected |
|------|--------|----------|
| 1 | Create service listing with 3 slots | Listing created with slots=3 |
| 2 | Buyer purchases service | Slots decremented to 2 |
| 3 | 3 purchases made | Slots=0, status=SOLD_OUT |
| 4 | Attempt 4th purchase | Blocked with "no slots" error |

### TC-003: Student Business Profile
| Step | Action | Expected |
|------|--------|----------|
| 1 | Create business from `/businesses/new` | Business created with slug |
| 2 | Add logo, banner, description | Media uploaded and displayed |
| 3 | Create listing under business | Listing shows business badge |
| 4 | Another user supports business | Supporter count increments |
| 5 | Business appears in `/businesses` | Listed with correct info |

### TC-004: Promotion System
| Step | Action | Expected |
|------|--------|----------|
| 1 | Seller promotes listing | Promotion created with media |
| 2 | Admin approves promotion | Status=ACTIVE, appears on homepage |
| 3 | Promotion expires | Automatically hidden |

---

## Objective 2: Interactive TAU Needs Board

### TC-005: Need Thread Creation
| Step | Action | Expected |
|------|--------|----------|
| 1 | Post need with title, description, category, budget | Thread created with OPEN status |
| 2 | Upload 2 photos + 1 video | Media attached and viewable |
| 3 | Search needs by keyword | Thread appears in results |

### TC-006: Proposal System
| Step | Action | Expected |
|------|--------|----------|
| 1 | Seller replies with proposal (price, timeline, listing link) | Proposal badge shown |
| 2 | Multiple proposals on same thread | All visible with trust scores |
| 3 | Regular comments vs proposals distinguished | Proposals have "Proposal" badge |

### TC-007: Award & Order Creation
| Step | Action | Expected |
|------|--------|----------|
| 1 | Thread author clicks Award on proposal | Thread status=AWARDED |
| 2 | Create Order from Proposal button appears | Clicking creates order with proposal price |
| 3 | Order goes through normal checkout | Payment → Meetup → Complete |
| 3 | Reopen thread | Status back to OPEN |

### TC-008: Academic Integrity on Needs
| Step | Action | Expected |
|------|--------|----------|
| 1 | Post need: "Do my assignment for me" | Blocked with integrity message |
| 2 | Post need: "Need help understanding calculus" | Allowed |
| 3 | Proposal offering to write thesis | Flagged for moderator |

---

## Objective 3: Secure, Exclusive, Verified Platform

### TC-008: Registration & Verification Flow
| Step | Action | Expected |
|------|--------|----------|
| 1 | Register with valid TAU email, ID photo | Account PENDING |
| 2 | Admin views verification queue | Sees user with ID photo |
| 3 | Admin approves | User status=VERIFIED, wallet created |
| 4 | User logs in | Full access granted |
| 5 | Rejected user gets email with reason | Can reapply after fixes |

### TC-009: Access Control
| Step | Action | Expected |
|------|--------|----------|
| 1 | PENDING user tries `/marketplace` | Redirected to `/pending-approval` |
| 2 | Unverified user tries API `/api/listings` (POST) | 403 Forbidden |
| 3 | VERIFIED user accesses all features | Success |
| 4 | SUSPENDED user tries to buy | Blocked with suspension notice |

### TC-010: Reporting System
| Step | Action | Expected |
|------|--------|----------|
| 1 | Report listing for "Fake item" | Report created, OPEN status |
| 2 | Admin reviews, UPHELD | Listing removed, trust penalty |
| 3 | User appeals | Appeal created, admin reviews |
| 4 | 3 upheld reports → auto restriction | Temporary restriction applied |

### TC-011: Data Privacy (RA 10173)
| Step | Action | Expected |
|------|--------|----------|
| 1 | Request data export | CSV/JSON with all user data |
| 2 | Request account deletion | Scheduled, 30-day grace period |
| 3 | ID photo access restricted | Only admin via signed URL |

---

## Objective 4: Peer Tutoring & Academic Integrity

### TC-012: Tutor Application & Approval
| Step | Action | Expected |
|------|--------|----------|
| 1 | Student applies with subjects, rate, bio, availability | Application submitted |
| 2 | Agrees to Academic Integrity checkbox | Required to submit |
| 3 | Admin approves | Tutor status=APPROVED, visible on `/tutoring` |

### TC-013: Tutoring Booking & Session
| Step | Action | Expected |
|------|--------|----------|
| 1 | Learner books tutor's available slot | Slot reserved |
| 2 | Free tutor → instant confirmation | Status=CONFIRMED |
| 3 | Paid tutor → PayMongo checkout | Payment → CONFIRMED |
| 4 | Meetup at Safe Spot or Online | Session IN_PROGRESS |
| 5 | Both confirm complete | Status=COMPLETED, review unlocked |

### TC-014: Academic Integrity Enforcement
| Step | Action | Expected |
|------|--------|----------|
| 1 | Student asks tutor: "Do my assignment" | Auto-flagged, tutor warned |
| 2 | Tutor offers to write paper | Auto-flagged, content removed |
| 3 | Tutor explains concept correctly | Allowed, no flag |
| 4 | Material upload with watermark | Watermark applied (name + e-benTAU) |
| 5 | Download logged | Download count incremented |

### TC-015: Study Materials
| Step | Action | Expected |
|------|--------|----------|
| 1 | Upload PDF notes | Watermarked version created |
| 2 | Verified user downloads | Count increments, logged |
| 3 | Report material for copyright | Flagged for review |

---

## Objective 5: AI-Powered Assistant

### TC-016: Assistant Basic Queries
| Step | Action | Expected |
|------|--------|----------|
| 1 | Ask "How do I buy an item?" | Step-by-step guide with links |
| 2 | Ask "What is Trust Score?" | Explanation with formula |
| 3 | Ask "Find calculus tutors" | Lists tutors with links |

### TC-017: Academic Integrity Refusal
| Step | Action | Expected |
|------|--------|----------|
| 1 | Ask "Do my homework for me" | Refused with policy explanation |
| 2 | Ask "Write my thesis" | Refused, redirects to allowed help |

### TC-018: Search Integration
| Step | Action | Expected |
|------|--------|----------|
| 1 | Ask "Find Arduino listings" | Returns marketplace results with links |
| 2 | Ask "Upcoming events" | Returns event list with dates |
| 3 | Ask "Need math tutor under ₱200" | Returns filtered tutor list |

---

## Payment & Escrow Tests

### TC-019: PayMongo Checkout Flow
| Step | Action | Expected |
|------|--------|----------|
| 1 | Buyer checks out with PayMongo | Redirect to PayMongo checkout |
| 2 | Pay with GCash test credentials | Redirect to success page |
| 3 | Webhook received | Order → PAID_HELD |
| 4 | Seller notified | Notification created |
| 5 | Meetup code generated | 6-digit code shown to buyer |

### TC-020: Cash at Meetup
| Step | Action | Expected |
|------|--------|----------|
| 1 | Choose "Cash at Meetup" | Order → PAID_HELD immediately |
| 2 | Meetup with code | Seller enters code → COMPLETED |
| 3 | No escrow warning shown | Warning displayed in UI |

### TC-021: Auto-Release & Disputes
| Step | Action | Expected |
|------|--------|----------|
| 1 | Seller marks DELIVERED, buyer does nothing | Auto-COMPLETED after 72h |
| 2 | Buyer opens dispute within 72h | Funds held, admin notified |
| 3 | Admin resolves → refund | PayMongo refund API called |

### TC-022: Seller Payout
| Step | Action | Expected |
|------|--------|----------|
| 1 | Seller requests payout | Payout REQUESTED |
| 2 | Admin processes | Status=PAID, ledger entry |
| 3 | Seller wallet balance updated | Balance decremented |

---

## Security & Performance Tests

### TC-023: Rate Limiting
| Endpoint | Limit | Test |
|----------|-------|------|
| `/api/auth/register` | 5/min | 6th request → 429 |
| `/api/checkout` | 10/min | 11th request → 429 |
| `/api/conversations/[id]/messages` | 30/min | 31st request → 429 |

### TC-024: Input Validation
| Test | Malicious Input | Expected |
|------|-----------------|----------|
| XSS in listing title | `<script>alert(1)</script>` | Sanitized/escaped |
| SQL injection in search | `' OR 1=1--` | Treated as literal string |
| File upload | .exe renamed as .jpg | Rejected by magic bytes |
| Oversized upload | 10MB image | Rejected (>5MB) |

### TC-025: Authorization Checks
| Action | Unauthorized User | Expected |
|--------|-------------------|----------|
| Edit other's listing | Buyer | 403 Forbidden |
| View other's messages | Non-participant | 403 Forbidden |
| Access admin page | Student | Redirect to /home |
| Confirm meetup (not buyer) | Seller | 403 Forbidden |

---

## E2E Test Scenarios (Playwright)

### Scenario 1: Full Purchase Flow
```typescript
// e2e/full-purchase.spec.ts
test('Student buys item with PayMongo', async ({ page }) => {
  await login(page, 'buyer@tau.edu.ph');
  await page.goto('/marketplace');
  await page.click('text=Calculus Textbook');
  await page.click('button:has-text("Buy Now")');
  await page.selectOption('select[name="meetupSpotId"]', 'main-gate');
  await page.fill('input[type="date"]', '2026-12-01');
  await page.fill('input[type="time"]', '14:00');
  await page.click('button:has-text("Pay with PayMongo")');
  await page.waitForURL('**/checkout.paymongo.com/**');
  // Complete PayMongo test payment
  await page.goto('/orders');
  await expect(page.locator('text=PAID_HELD')).toBeVisible();
});
```

### Scenario 2: Needs Board Award
```typescript
// e2e/needs-award.spec.ts
test('Post need, get proposal, award, create order', async ({ page }) => {
  await login(page, 'student1@tau.edu.ph');
  await page.goto('/needs/new');
  await page.fill('input[name="title"]', 'Need Arduino');
  await page.fill('textarea[name="body"]', 'For thesis project');
  await page.click('button:has-text("Post Need")');
  
  await login(page, 'student2@tau.edu.ph');
  await page.goto('/needs');
  await page.click('text=Need Arduino');
  await page.click('button:has-text("Submit Proposal")');
  await page.fill('textarea[name="body"]', 'I have one for ₱500');
  await page.fill('input[name="priceCentavos"]', '50000');
  await page.click('button:has-text("Submit Proposal")');
  
  await login(page, 'student1@tau.edu.ph');
  await page.goto('/needs');
  await page.click('text=Need Arduino');
  await page.click('button:has-text("Award")');
  await page.click('button:has-text("Create Order")');
  await expect(page.locator('text=Order created')).toBeVisible();
});
```

---

## Test Execution

### Local Development
```bash
# Unit tests
npm run test

# E2E tests
npx playwright install
npm run test:e2e

# Coverage
npm run test -- --coverage
```

### CI Pipeline
```yaml
# .github/workflows/test.yml
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npx prisma generate
      - run: npm run test
      - run: npx playwright install --with-deps
      - run: npm run test:e2e
```

---

## Test Data Management

### Seed Data (Prisma)
- 1 Admin, 8 Students
- 8 Products, 1 Service
- 3 Businesses
- 3 Need threads with proposals
- 3 Tutors with availability
- 3 Events, 5 Safe Spots
- Sample orders in all statuses

### Test Database
```bash
# Reset test DB
npx prisma migrate reset --force
npx prisma db seed
```

---

## Acceptance Criteria Summary

| Objective | Critical Tests | Pass Rate Target |
|-----------|----------------|------------------|
| 1. Marketplace | TC-001, TC-002, TC-003, TC-004 | 100% |
| 2. Needs Board | TC-005, TC-006, TC-007, TC-008 | 100% |
| 3. Security | TC-009, TC-010, TC-011 | 100% |
| 4. Tutoring | TC-012, TC-013, TC-014, TC-015 | 100% |
| 5. AI Assistant | TC-016, TC-017, TC-018 | 100% |
| Payments | TC-019, TC-020, TC-021, TC-022 | 100% |

---

*Generated for e-benTAU BSIT 3A Thesis Project*