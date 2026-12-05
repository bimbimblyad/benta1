# e-benTAU Privacy & Compliance Documentation
## RA 10173 (Data Privacy Act of 2012) Compliance Mapping

## Overview

This document maps e-benTAU's data processing activities to the requirements of **Republic Act No. 10173 (Data Privacy Act of 2012)** and its Implementing Rules and Regulations (IRR). The platform is designed with **Privacy by Design** and **Privacy by Default** principles.

---

## Legal Basis

| Law/Regulation | Relevance |
|----------------|-----------|
| **RA 10173 (Data Privacy Act of 2012)** | Primary Philippine data protection law |
| **NPC Circular 16-01** | Security of Personal Data in Government |
| **NPC Circular 17-04** | Data Sharing Agreements |
| **NPC Advisory 2021-01** | Processing of Personal Data in Educational Institutions |
| **PCI DSS** | Payment card data (handled by PayMongo) |
| **BSP Circular 1108** | Electronic Money (e-money) regulations |

---

## Data Controller & Processor

| Role | Entity | Contact |
|------|--------|---------|
| **Data Controller** | Tarlac Agricultural University (TAU) | dpo@tau.edu.ph |
| **Data Processor** | e-benTAU Platform (student developers) | privacy@ebentau.ph |
| **Sub-processors** | PayMongo (payments), Resend (email), Vercel (hosting), Cloudflare R2 (storage) | — |

---

## Data Inventory

### Personal Data Collected

| Category | Data Fields | Lawful Basis | Retention |
|----------|-------------|--------------|-----------|
| **Identity** | Full name, email, student/employee ID, school ID photo | Consent (Art. 12), Contract (Art. 13b) | Account lifetime + 30 days post-deletion |
| **Contact** | Phone number, course/department, office | Contract (Art. 13b) | Account lifetime |
| **Transaction** | Orders, payments, listings, messages, reviews | Contract (Art. 13b), Legitimate Interest (Art. 13f) | 7 years (financial records) |
| **Location** | Meetup spot preferences, Safe Spot coordinates | Contract (Art. 13b) | Order duration |
| **Biometric** | None collected | — | — |
| **Special Category** | None (health, religion, politics, etc.) | — | — |

### Automated Decision-Making

| Process | Logic | Human Review |
|---------|-------|--------------|
| Trust Score | Weighted formula (configurable) | Admin can override |
| Academic Integrity Flagging | Keyword + AI classification | Moderator review required |
| Fraud Detection | Rate limits, pattern matching | Admin review |

---

## Data Subject Rights (RA 10173 Sec. 16-18)

| Right | Implementation | Endpoint |
|-------|----------------|----------|
| **Right to be Informed** | Privacy Notice at registration, in Settings | `/policies/privacy` |
| **Right to Access** | Data export (CSV/JSON) | `/settings` → Export Data |
| **Right to Rectification** | Edit profile in Settings | `/settings` |
| **Right to Erasure** | Account deletion request | `/settings` → Delete Account |
| **Right to Restrict Processing** | Account suspension option | `/settings` → Suspend |
| **Right to Data Portability** | Export all data (JSON/CSV) | `/settings` → Export |
| **Right to Object** | Opt-out of analytics, marketing | Settings → Notifications |
| **Right Against Automated Decisions** | Human review for flags, disputes | Admin moderation |

### Implementation Details

**Data Export** (`/api/user/export`):
```json
{
  "profile": { "id", "email", "fullName", "role", "status", ... },
  "listings": [...],
  "orders": [...],
  "messages": [...],
  "reviews": [...],
  "trustScoreHistory": [...]
}
```

**Account Deletion**:
1. User requests → 30-day grace period
2. Anonymize personal data (retain transaction records for 7 years per BSP)
3. Delete ID photo, messages, reviews
4. Send confirmation email

---

## Lawful Basis Mapping (RA 10173 Sec. 12-13)

| Processing Activity | Lawful Basis | Article |
|---------------------|--------------|---------|
| Account registration | Consent | Sec. 12(a) |
| Identity verification | Contract performance | Sec. 13(b) |
| Order processing | Contract performance | Sec. 13(b) |
| Payment processing | Contract + Legal obligation (BSP) | Sec. 13(b), (c) |
| Trust Score calculation | Legitimate interest | Sec. 13(f) |
| Fraud prevention | Legal obligation | Sec. 13(c) |
| Email notifications | Legitimate interest | Sec. 13(f) |
| Academic integrity enforcement | Legal obligation (CHED/TAU policy) | Sec. 13(c) |
| Analytics (anonymized) | Legitimate interest | Sec. 13(f) |

---

## Privacy by Design Implementation

### Data Minimization
- Only required fields collected at registration
- Optional fields clearly marked
- No tracking cookies or analytics pixels
- No third-party advertising SDKs

### Purpose Limitation
- Each data field mapped to specific feature
- No secondary use without consent
- Data not sold or shared for advertising

### Storage Limitation
| Data Type | Retention | Disposal |
|-----------|-----------|----------|
| Account data | Account lifetime + 30 days | Secure deletion |
| Transaction records | 7 years | Archive → Secure deletion |
| Messages | 2 years | Secure deletion |
| ID photos | Account lifetime + 30 days | Secure deletion |
| Audit logs | 5 years | Secure deletion |
| Webhook events | 1 year | Secure deletion |

### Accuracy
- Users can update profile anytime
- Order data immutable after completion
- Dispute mechanism for incorrect data

---

## Security Measures (NPC Circular 16-01)

### Organizational
- [ ] Data Protection Officer appointed (TAU DPO)
- [ ] Privacy Impact Assessment conducted
- [ ] Data breach response plan documented
- [ ] Staff trained on data privacy
- [ ] Sub-processor agreements with DPAs

### Technical
| Control | Implementation |
|---------|----------------|
| **Encryption at Rest** | AES-256 for payout accounts, database encryption (managed PG) |
| **Encryption in Transit** | TLS 1.2+ (Vercel/Cloudflare), HTTPS enforced |
| **Access Control** | Role-based (RBAC), ownership checks, signed URLs |
| **Authentication** | bcrypt (cost 12), JWT in httpOnly Secure cookies |
| **File Storage** | Private buckets, signed URLs (1hr expiry), admin-only ID photos |
| **Audit Logging** | All admin/money actions, immutable |
| **Vulnerability Management** | Dependabot, npm audit, Sentry monitoring |

### Network & Infrastructure
- Vercel Edge Network (DDoS protection)
- Cloudflare R2 (encrypted storage)
- PostgreSQL managed (Neon/Supabase) with encryption
- PayMongo PCI DSS Level 1 (card data never touches our servers)

---

## Data Breach Response Plan

### Detection
- Sentry alerts for unusual access patterns
- Database audit log anomalies
- User reports of unauthorized access

### Response Timeline
| Phase | Timeline | Actions |
|-------|----------|---------|
| **Containment** | 0-1 hour | Isolate affected systems, revoke sessions |
| **Assessment** | 1-4 hours | Determine scope, data types affected |
| **Notification (NPC)** | 24 hours | Notify NPC per Circular 16-01 Sec. 8 |
| **Notification (Subjects)** | 72 hours | Notify affected users per RA 10173 Sec. 20 |
| **Remediation** | 7 days | Patch vulnerability, restore integrity |
| **Report** | 30 days | Submit breach report to NPC |

### Notification Template (Data Subjects)
> **Subject:** Important: e-benTAU Data Security Incident
>
> We detected unauthorized access to [data types] on [date]. The following information may have been accessed: [specific fields]. We have [contained/patched] the issue. We recommend: [change password, monitor accounts]. Contact: privacy@ebentau.ph

---

## Data Sharing Agreements (NPC Circular 17-04)

| Sub-processor | Purpose | DPA Signed | Data Shared |
|---------------|---------|------------|-------------|
| **PayMongo** | Payment processing | Yes | Order amount, buyer email, metadata |
| **Resend** | Transactional emails | Yes | Email, name, notification content |
| **Vercel** | Hosting, edge functions | Yes | None (infrastructure) |
| **Cloudflare R2** | File storage | Yes | Encrypted files (no PII in metadata) |
| **Neon/Supabase** | Managed PostgreSQL | Yes | All application data |

### International Transfers
All sub-processors have Philippine presence or adequate safeguards (Standard Contractual Clauses equivalent).

---

## Special Categories (Not Applicable)

e-benTAU does **not** process:
- Racial/ethnic origin
- Political opinions
- Religious/philosophical beliefs
- Trade union membership
- Genetic/biometric data
- Health data
- Sex life/sexual orientation

---

## Records of Processing Activities (ROPA)

Per RA 10173 Sec. 21, TAU maintains ROPA documenting:
1. Controller details
2. Purposes of processing
3. Categories of data subjects & personal data
4. Categories of recipients
5. International transfers
6. Retention schedules
7. Security measures

*Maintained by TAU Data Protection Officer, updated quarterly.*

---

## Privacy Impact Assessment (PIA) Summary

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| ID photo leak | Low | High | Private storage, signed URLs, admin-only |
| Payment data breach | Low | Critical | PayMongo PCI DSS, no card data stored |
| Message interception | Medium | Medium | TLS, SSE over HTTPS |
| Trust Score manipulation | Low | Medium | Server-side calc, audit trail |
| Academic integrity bypass | Medium | High | Keyword + AI + human review |
| Unauthorized account access | Low | High | 2FA-ready, session management |

**Overall Risk Rating: MEDIUM** — Acceptable with controls in place.

---

## Compliance Checklist

### RA 10173 Core Requirements
- [x] **Sec. 12**: Lawful criteria for processing
- [x] **Sec. 13**: Criteria for sensitive personal information (N/A)
- [x] **Sec. 14**: Privileged information (N/A)
- [x] **Sec. 15**: Criteria for lawful processing
- [x] **Sec. 16**: Right to be informed
- [x] **Sec. 17**: Right to access
- [x] **Sec. 18**: Right to suspend, rectify, erase
- [x] **Sec. 19**: Right to damages
- [x] **Sec. 20**: Notification of breach
- [x] **Sec. 21**: Records of processing
- [x] **Sec. 22**: Security of personal data
- [x] **Sec. 23**: Accountability

### NPC Circulars
- [x] **16-01**: Security measures
- [x] **17-04**: Data sharing agreements
- [ ] **2021-01**: Educational institution advisory (pending review)

---

## Contact Information

**Data Protection Officer (TAU)**
- Email: dpo@tau.edu.ph
- Phone: +63 (45) 982-XXXX

**Platform Privacy Contact**
- Email: privacy@ebentau.ph
- Form: `/contact` on platform

**NPC Contact**
- Website: privacy.gov.ph
- Email: complaints@privacy.gov.ph
- Hotline: (02) 8234-2228

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0 | 2026-07-28 | Initial release for thesis defense | Kentlee Tomas |
| 1.1 | 2026-11-14 | Updated for thesis submission | Abish Bete, James Lamorena |

---

*This document is part of the e-benTAU BSIT 3A Thesis Project for Tarlac Agricultural University.*
*Researchers: Kentlee Tomas, Abish Bete, James Lamorena*