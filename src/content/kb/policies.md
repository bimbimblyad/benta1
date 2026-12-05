# e-benTAU Platform Policies

## Academic Integrity Policy

**Last Updated:** 2026-07-28

### Purpose
e-benTAU is committed to maintaining academic integrity within the TAU community. This policy defines acceptable and prohibited tutoring activities.

### Permitted Activities
- Concept explanations and clarifications
- Review sessions for upcoming exams
- Study techniques and time management guidance
- Practice problem walkthroughs (without providing answers)
- Research methodology guidance
- Citation and formatting assistance (APA, MLA, etc.)

### Prohibited Activities
- Completing homework, assignments, or projects for students
- Answering exam, quiz, or test questions
- Writing essays, papers, theses, or dissertations
- Creating any academic submission on behalf of a student
- Providing answers to graded assessments
- Facilitating plagiarism or academic dishonesty

### Enforcement
- Automated keyword detection on tutoring listings, Needs posts, proposals, and messages
- AI-assisted content classification
- User reports and admin review
- Immediate content flagging and removal

### Consequences
- First offense: Warning + content removal
- Second offense: Temporary tutor suspension (30 days)
- Third offense: Permanent tutor removal + account restrictions
- Severe cases: Reporting to TAU Office of Student Affairs

### For Tutors
By becoming a tutor, you agree to:
1. Only provide permitted academic support
2. Refuse requests for prohibited activities
3. Report students requesting prohibited help
4. Complete the Academic Integrity training

### For Students
- Use tutoring for learning support only
- Do not request prohibited assistance
- Report tutors offering prohibited services

---

## Safe Meetup Policy

**Last Updated:** 2026-07-28

### Purpose
Ensure safe, secure in-person transactions for all e-benTAU users.

### Verified Safe Spots
All transactions must occur at admin-approved locations:

All approved spots are open **Tuesday–Friday, 7:00 AM – 6:00 PM** only:

1. **Administration Building** - front desk and CCTV
2. **Main Gate Guard Post** - CCTV monitored, guarded
3. **University Library** - quiet, well-lit entrance
4. **University Lagoon** - open area beside the lagoon
5. **GOT Gym** - covered and high traffic
6. **7/11 TAU** - CCTV monitored, near the campus gate
7. **TAU Agribusiness** - suitable for bulky items

### Meetup Requirements
- Both parties must be verified TAU members
- Use only verified Safe Spots
- Meet during spot operating hours
- Bring valid school ID for verification

### 6-Digit Handover Code
1. Generated when order is created
2. Shown to buyer after payment
3. Buyer presents code to seller at meetup
4. Seller enters code in app to confirm handover
5. System verifies → releases escrow funds

### Safety Guidelines
- Never share handover code before meetup
- Never meet at unverified locations
- Report suspicious behavior immediately
- Campus security can assist if needed
- Trust your instincts - cancel if uncomfortable

### Prohibited Meetup Practices
- Meeting at dormitories, residences, or private locations
- Meeting outside campus grounds
- Sharing handover code via chat before meetup
- Pressuring the other party to skip verification

---

## Payment & Escrow Policy

**Last Updated:** 2026-07-28

### PayMongo Integration
All online payments processed via PayMongo:
- GCash, Maya, GrabPay
- Credit/Debit Cards (Visa, Mastercard)
- QR Ph
- Online Banking (BDO, BPI, Metrobank, etc.)

### Escrow Process
1. **Payment Created**: Buyer pays via PayMongo
2. **Funds Held**: Money held in e-benTAU escrow (not released to seller)
3. **Order Status**: PAID_HELD → READY_FOR_MEETUP
4. **Meetup**: Seller prepares, buyer meets at Safe Spot
5. **Confirmation**: 6-digit code entered by seller
6. **Release**: Funds transferred to seller wallet
7. **Completion**: Order marked COMPLETED

### Auto-Release
- 72 hours after seller marks "Delivered" if buyer takes no action
- 24 hours for digital study packs after download
- Configurable by admins

### Payment Methods
- GCash
- Maya (formerly PayMaya)
- GrabPay
- Credit/Debit Cards
- QR Ph
- Online Banking (BDO, BPI, Metrobank, Landbank, etc.)

### Fees
- Platform fee: 0% (thesis demo, configurable)
- PayMongo transaction fees: Standard rates apply
- No hidden fees

### Cash at Meetup
Available but discouraged:
- No escrow protection
- Harder to resolve disputes
- Still requires 6-digit handover code
- Use at own risk

---

## Refund & Dispute Policy

**Last Updated:** 2026-07-28

### Cancellation
- **Before seller starts**: Full automatic refund via PayMongo
- **After seller starts**: Requires mutual agreement or admin intervention

### Dispute Window
- 72 hours after meetup/delivery confirmation
- Evidence required: photos, chat logs, descriptions
- Funds remain in escrow during investigation

### Admin Resolution
Admins can:
- Full refund to buyer
- Partial refund (split)
- Release funds to seller
- Dismiss dispute

### Seller No-Show
- Automatic full refund
- Trust Score penalty for seller
- Potential account restrictions

### Buyer False Claims
- Trust Score penalty
- Temporary restriction
- Potential suspension for repeat offenses

### Digital Goods
- Refund only if not downloaded
- 24-hour window after purchase
- Auto-release after download

---

## Trust Score Policy

**Last Updated:** 2026-07-28

### Calculation (0-5.0)
```
Trust = clamp(0, 5,
    0.55 × BayesianAverageRating
  + 0.20 × CompletionRate × 5
  + 0.10 × ResponseRate × 5
  + 0.10 × VerificationBonus
  + 0.05 × TenureBonus
  - ReportPenalty
)
```

### Components
- **Bayesian Average Rating** (55%): `(5×4.0 + n×avg) / (5 + n)`
- **Completion Rate** (20%): Completed orders / Total orders
- **Response Rate** (10%): Messages replied within 24h
- **Verification Bonus** (10%): Verified = 5, else 0
- **Tenure Bonus** (5%): Account age scaling
- **Report Penalty**: Upheld reports deduct points (decays 90 days)

### Badges
- **Verified**: Green shield (admin-approved)
- **Top Seller**: Trust ≥ 4.8, 50+ sales
- **Reliable Tutor**: Trust ≥ 4.5, 20+ sessions
- **Fast Responder**: Response rate ≥ 90%

### New Users
- Show "New seller" until 3 completed interactions
- Default trust: 4.0

---

## Verification Policy

**Last Updated:** 2026-07-28

### Requirements
1. A valid email address
2. Student/Employee ID number
3. Photo of valid school ID
4. Course/Department or Office
5. Philippine phone number
6. Consent to all policies

### Process
1. User submits registration
2. Admin reviews ID photo and info
3. Approve → VERIFIED status
4. Reject → REJECTED with reason
5. User notified via email

### Statuses
- **PENDING**: Awaiting admin review
- **VERIFIED**: Full platform access
- **REJECTED**: Can reapply after fixes
- **SUSPENDED**: Policy violations

### ID Photo Protection
- Stored in private storage
- Admin-only access via signed URLs
- Not visible to other users
- Deleted on account deletion

---

## Data Privacy Policy (RA 10173 Compliance)

**Last Updated:** 2026-07-28

### Data Collected
- Name, email, student/employee ID
- Course/Department, phone number
- School ID photo (admin-only access)
- Transaction history, messages
- Location data (for meetups)

### Lawful Basis
- Consent (registration)
- Contract performance (orders)
- Legal obligation (RA 10173)
- Legitimate interests (fraud prevention)

### User Rights
- Access personal data
- Rectify inaccurate data
- Erasure (right to be forgotten)
- Restrict processing
- Data portability
- Object to processing

### Data Retention
- Active accounts: Duration of account
- Transaction records: 7 years (financial regulations)
- Messages: 2 years
- ID photos: Until account deletion + 30 days
- Audit logs: 5 years

### Security Measures
- Encryption at rest and in transit
- Private storage for sensitive docs
- Signed URLs with expiry
- Role-based access control
- Regular security audits

### Contact
Data Protection Officer: dpo@tau.edu.ph
Privacy complaints: privacy@ebentau.ph

---

## Seller Rules

**Last Updated:** 2026-07-28

### Listing Standards
- Accurate titles and descriptions
- Real photos of actual items
- Correct category and condition
- Honest pricing (no bait-and-switch)

### Communication
- Respond within 24 hours
- Professional and courteous
- No external payment requests
- No sharing personal contact info before sale

### Fulfillment
- Honor listed prices
- Meet at agreed Safe Spot and time
- Item matches description
- Provide handover code promptly

### Prohibited Items
- Counterfeit goods
- Weapons, drugs, illegal items
- Stolen property
- Academic submissions (assignments, exams)
- Personal data of others
- Adult content

### Consequences
- Listing removal
- Trust Score penalty
- Temporary selling restriction
- Account suspension for repeat violations

---

## Terms of Service Summary

**Last Updated:** 2026-07-28

### Acceptance
By using e-benTAU, you agree to all policies.

### Eligibility
- Current TAU student or employee
- 18+ years old (or parental consent)
- Valid school ID

### Account Responsibility
- Keep credentials secure
- Report unauthorized access
- One account per person

### Platform Use
- Personal, non-commercial use (students)
- Student businesses allowed with business profile
- No scraping, bots, or automation
- Respect intellectual property

### Limitation of Liability
e-benTAU provides platform only. Not liable for:
- User-to-user transactions
- Item quality or authenticity
- Meetup safety (beyond providing Safe Spots)
- Third-party payment processor issues

### Termination
We may suspend/terminate for:
- Policy violations
- Fraud or illegal activity
- Harm to other users
- Extended inactivity (1 year)

### Governing Law
Philippines law. Disputes in Tarlac courts.

---

*All policies subject to change. Users notified of material changes via email and platform notification.*