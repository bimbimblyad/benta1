# e-benTAU User Manual

## Table of Contents
1. [Getting Started](#getting-started)
2. [Student Guide](#student-guide)
3. [Employee Guide](#employee-guide)
4. [Admin Guide](#admin-guide)
5. [Troubleshooting](#troubleshooting)

---

## Getting Started

### Creating Your Account
1. Visit the e-benTAU homepage and click **Register**
2. Fill in your details:
   - **Role**: Student or Employee
   - **Full Name**: As it appears on your school ID
   - **Email**: Any active email address (Gmail, Yahoo, or your school email)
   - **School ID Number**: Your student/employee ID number
   - **Course/Department**: Your program or office
   - **Phone Number**: Philippine format (e.g., 09171234567)
   - **Password**: At least 8 characters
3. Upload a clear photo of your **valid school ID**
4. Agree to all policies:
   - Terms of Service
   - Privacy Notice (RA 10173)
   - Academic Integrity Policy
   - Safe Meetup Policy
5. Submit and wait for admin approval (usually within 24 hours)

### Account Status
- **PENDING**: Awaiting admin verification
- **VERIFIED**: Full access to all features
- **REJECTED**: Check email for reason, can reapply
- **SUSPENDED**: Contact admin for appeal

### First Login
Once verified, you'll receive an email notification. Log in at `/login` with your TAU email and password.

---

## Student Guide

### Dashboard (`/home`)
Your personalized feed showing:
- Featured marketplace listings
- Active Needs Board requests
- Upcoming campus events
- Available tutors
- Promotions from followed businesses

### Marketplace (`/marketplace`)
#### Buying Items
1. Browse or search for items
2. Filter by: Category, Condition, Price range, Type (Product/Service)
3. Click a listing to view details
4. **Add to Cart** for multiple items, or **Buy Now** for single item
5. Proceed to Checkout

#### Checkout Process
1. Review cart items
2. Select **Meetup Spot** (verified campus locations)
3. Choose **Date & Time** for meetup
4. **Payment Method**:
   - **PayMongo** (Recommended): GCash, Maya, Cards, QR Ph — funds held in escrow
   - **Cash at Meetup**: Less protection, no escrow
5. Confirm and pay

#### After Payment
- **PayMongo**: Funds held in escrow. Seller notified to prepare item.
- **Cash**: Order confirmed. Meet at Safe Spot.
- **Meetup**: Show 6-digit code to seller. Seller enters it to confirm handover.
- **Funds Released**: After confirmation (or auto after 72 hours)

#### Selling Items
1. Go to `/sell/new`
2. Choose **Product** or **Service**
3. Fill details:
   - Title, Description, Category
   - Condition (New / Used-Good / Used-Fair / Upcycled / Digital)
   - Price (in centavos: 15000 = ₱150.00)
   - Stock (products) or Slots (services)
   - Turnaround time (services)
4. Upload photos (1-6 images, optional 1 video for services)
5. Select preferred Safe Meetup spots
6. Optionally link to your Business Profile
6. Publish

#### Managing Listings
- `/dashboard/seller` — View all your listings
- Edit, mark sold, hide, or delete
- Track views and sales

### Needs Board (`/needs`)
#### Posting a Need
1. Click **Post a Need**
2. Fill: Title, Description, Category
3. Optional: Budget range, Deadline, Photos
3. Post → Sellers reply with proposals

#### Responding to Needs
- Browse open needs
- Click **Submit Proposal** on any thread
- Include: Your offer, price, timeline, link to your listing
- Thread author can **Award** your proposal

#### Awarding a Proposal
1. As thread author, click **Award** on a proposal
2. Thread marked **AWARDED**
3. Create order directly from awarded proposal

### Tutoring (`/tutoring`)
#### Finding a Tutor
1. Browse tutors by subject
2. Filter by rate, rating, availability
2. View tutor profile: bio, subjects, schedule, trust score

#### Booking a Session
1. Click **Book Session** on tutor profile
2. Choose available time slot
3. Select **Safe Spot** or **Online** (video link)
3. Confirm booking (free = instant; paid = PayMongo)

#### Academic Integrity
**Allowed:**
- Concept explanations
- Review sessions
- Study support
- Practice guidance

**Prohibited:**
- Doing assignments/homework
- Answering exams/quizzes
- Writing papers/projects
- Any academic submission for others

Violations → Account suspension + TAU reporting

#### Becoming a Tutor
1. `/tutoring/apply`
2. Add subjects, rate (or free), bio
3. Set weekly availability
3. Agree to Academic Integrity Policy
4. Submit for admin approval

#### Study Materials
- `/tutoring/materials` — Upload/download notes, reviewers
- All files auto-watermarked with uploader name + "e-benTAU"
- Downloads logged, reportable

### Events (`/events`)
- Browse campus events: selling fairs, pop-ups, launches
- RSVP to get reminders
- Organize your own event (auto-approved for thesis demo)

### Messages (`/messages`)
- Chat with sellers, buyers, tutors
- Start conversation from listing, profile, or proposal
- Image sharing, order cards, offer cards
- Report/block users
- Scam link detection warns you

### Notifications (`/notifications`)
- New messages, proposals, orders, payments
- Meetup reminders, review requests
- Report outcomes, payout notifications
- Mark as read, filter unread

### Wallet & Payouts (`/wallet`)
- View balance (escrow releases)
- Transaction history
- Request payout: GCash, Maya, Bank
- Admin processes payouts

### Profile & Settings (`/profile/[username]`, `/settings`)
- View your listings, reviews, businesses
- Trust Score displayed (0-5.0)
- Edit profile, bio, social links
- Notification preferences
- Privacy: Export data, request deletion (RA 10173)

---

## Employee Guide

Employees have similar access to students with these differences:
- Can list items/services (same as students)
- Can offer tutoring/consulting services
- Can support student businesses
- Cannot create student business profiles
- Verified via employee ID + office/department

---

## Admin Guide

### Accessing Admin Dashboard
Login with admin account → `/admin` (or click **Admin** in navbar)

### Dashboard Overview
- **Stats Cards**: Users, verifications, listings, orders, revenue, disputes, reports, tutors, events, safe spots
- **Quick Actions**: Links to all admin sections
- **Recent Activity**: Latest orders, reports

### User Verification (`/admin/verification`)
- **Pending Queue**: New registrations awaiting review
- View ID photo, details, approve/reject with reason
- Auto-notifies user via email + in-app

### User Management (`/admin/users`)
- Search/filter by status, role
- View details: listings, orders, trust score, activity
- Suspend/unsuspend users
- Export user data

### Reports & Moderation (`/admin/reports`)
- **Tabs**: Open, Reviewing, Upheld, Dismissed
- View evidence, user history, order context
- Actions: Warning, Trust Penalty, Listing Removal, Restriction, Suspension
- Appeals: Review user appeals

### Listings Management (`/admin/listings`)
- View all listings with filters
- Remove/hide violating listings
- Trust score overview

### Orders & Payments (`/admin/orders`, `/admin/payments`)
- **Orders**: Filter by status, payment method, search
- **Payments**: Reconcile with PayMongo, export CSV
- Dispute resolution: Full/partial refund or release to seller

### Tutors (`/admin/tutors`)
- Approve/reject tutor applications
- View tutor profiles, subjects, availability
- Manage study materials

### Events & Promotions (`/admin/events`)
- Approve/reject events
- View RSVP counts
- Manage promotions (auto-approved for demo)

### Safe Spots (`/admin/safe-spots`)
- Add/edit/remove campus meetup spots
- Set hours, notes, photos
- Toggle active/inactive

### Settings (`/admin/settings`)
- Platform fee (basis points)
- Order expiry (minutes)
- Auto-release hours
- Dispute window hours
- Allowed email domains
- Category management

### Audit Log (`/admin/audit`)
- Filter by action, entity, actor
- Full audit trail for compliance
- Export for audit

### Data Export (`/admin/export`)
- **Users**: Demographics, verification, trust scores
- **Orders**: Transaction volume, revenue, completion rates
- **Payments**: Method adoption, success/failure rates
- **Reviews**: Rating distributions
- **Reports**: Safety metrics
- **Audit Logs**: System traceability

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Can't register | Check email format, ID photo upload, all checkboxes ticked |
| Account stuck PENDING | Wait 24h, check email for rejection reason |
| Can't login | Verify email/password, check Caps Lock, try password reset |
| Payment failed | Ensure sufficient balance, try different method, contact support |
| Order stuck | Check meetup code, contact seller, open dispute if needed |
| Can't see messages | Refresh page, check notifications, ensure verified |
| Can't upload photos | Check file size (<5MB images, <25MB video), format (JPG/PNG/WebP/MP4) |
| Trust score low | Complete orders, respond to messages, get reviews |
| Payout delayed | Contact admin, verify payout details |
| Academic integrity warning | Read policy, only request allowed help |

### Getting Help
- **FAQ**: Check `/faq` page
- **Contact**: Use Contact form on landing page
- **Admin**: Message admin via Messages (if verified)
- **Technical**: Check browser console, try different browser

### Reporting Issues
- **Scam/Fraud**: Click **Report** on listing/profile/message
- **Bug**: Contact admin with steps to reproduce, screenshots
- **Policy Violation**: Use Report feature with evidence

---

## Quick Reference

### Keyboard Shortcuts
- `Esc` — Close modals/dropdowns
- `Enter` — Submit forms
- `Tab` — Navigate form fields

### Important Limits
- Listing images: 6 max (5MB each)
- Listing video: 1 max (30s, 25MB)
- Need media: 4 images + 1 video
- Review photos: 3 max
- Material upload: 25MB
- Cart items: 50 max
- Message length: 5000 chars

### Payment Methods
- GCash, Maya, GrabPay, Cards, QR Ph, Online Banking (via PayMongo)
- Cash at Meetup (less protection)

### Safe Meetup Spots
All spots are open **Tuesday–Friday, 7:00 AM – 6:00 PM**:
1. Administration Building
2. Main Gate Guard Post
3. University Library
4. University Lagoon
5. GOT Gym
6. 7/11 TAU
7. TAU Agribusiness

### Academic Integrity Quick Check
✅ **Ask:** "Can you explain how recursion works?"
✅ **Ask:** "Review my code for logic errors"
✅ **Ask:** "Help me study for Calculus exam"
❌ **Don't:** "Do my assignment for me"
❌ **Don't:** "Answer this quiz for me"
❌ **Don't:** "Write my thesis chapter"

---

*e-benTAU — Your Campus. Your Hustle.*
*TAU BSIT 3A Thesis Project*