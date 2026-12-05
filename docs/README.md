# e-benTAU — Smart Campus Digital Marketplace

> **BSIT 3A Thesis Project** — Tarlac Agricultural University (TAU)
> **Developers:** Kentlee Tomas, Abish Bete, James Lamorena

A campus-only e-commerce and services platform for verified TAU students and employees. Replaces messy Facebook/Messenger selling with one safe, organized, accountable place.

## 🚀 Quick Start (Under 10 Minutes)

### Prerequisites
- Node.js 20 LTS+
- PostgreSQL 16 (required — the schema uses Postgres enums, JSONB and quoted identifiers, so SQLite is **not** supported)
- PayMongo account (test mode) — optional for local development

### Installation

```bash
# 1. Clone and install dependencies (postinstall runs `prisma generate`)
git clone <repository-url>
cd ebentau
npm install

# 2. Set up environment variables
cp .env.example .env
# Edit .env with your configuration

# 3. Set up database
npm run db:deploy      # apply migrations

# Optional: local demo data only (wipes the database)
$env:ALLOW_DEMO_SEED="true"; npm run db:seed

# 4. Start development server
npm run dev
```

Visit `http://localhost:3000` — you should see the landing page.

### Accounts

Real deployments start with no accounts. Users register, verify their email,
and an admin approves them from the verification queue. The demo seed refuses
to run unless `ALLOW_DEMO_SEED=true` is set, so it cannot recreate demo accounts
on a real database by accident.

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      Next.js 15 (App Router)                │
├─────────────────────────────────────────────────────────────┤
│  Pages (Server Components)  │  API Routes (Route Handlers)  │
│  - Landing, Marketplace     │  - /api/auth/*                │
│  - Needs Board, Tutoring    │  - /api/listings/*            │
│  - Events, Promotions       │  - /api/orders/*              │
│  - Admin Dashboard          │  - /api/paymongo/*            │
│  - Messages, Notifications  │  - /api/assistant             │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
            ┌──────────────┐    ┌──────────────┐
            │  PostgreSQL  │    │   PayMongo   │
            │   (Prisma)   │    │  (Payments)  │
            └──────────────┘    └──────────────┘
```

### Tech Stack
- **Framework:** Next.js 14.2 (App Router) + TypeScript 5.7
- **Styling:** Tailwind CSS 3.4 + custom components in `src/components/ui` + lucide-react
- **Database:** PostgreSQL 16 + Prisma ORM 5.22
- **Auth:** NextAuth v5 (Credentials + admin approval)
- **Payments:** PayMongo Checkout Sessions + Webhooks
- **Realtime:** Server-Sent Events (SSE)
- **AI:** Anthropic Claude API (server-side only)
- **Testing:** Vitest (unit); Playwright is installed but no e2e specs exist yet
- **Deploy:** Vercel + Neon/Supabase Postgres

---

## 🔧 Configuration

### Environment Variables (`.env`)

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `AUTH_SECRET` | 32+ char secret for NextAuth | Yes |
| `NEXTAUTH_URL` | App URL (e.g., http://localhost:3000) | Yes |
| `APP_URL` | Same as NEXTAUTH_URL | Yes |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated domains (empty = all) | No |
| `STORAGE_DRIVER` | `local` or `s3` | Yes |
| `S3_ENDPOINT` | S3-compatible endpoint (Cloudflare R2, etc.) | If S3 |
| `S3_BUCKET` | Bucket name | If S3 |
| `S3_ACCESS_KEY` | S3 access key | If S3 |
| `S3_SECRET_KEY` | S3 secret key | If S3 |
| `EMAIL_FROM` | Sender email address | Yes |
| `RESEND_API_KEY` | Resend API key (or use SMTP) | Yes |
| `ANTHROPIC_API_KEY` | Claude API key for AI Assistant | Yes |
| `PAYMONGO_MODE` | `test` or `live` | Yes |
| `PAYMONGO_SECRET_KEY` | PayMongo secret key (sk_test_...) | Yes |
| `NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY` | PayMongo public key (pk_test_...) | Yes |
| `PAYMONGO_WEBHOOK_SECRET` | Webhook signing secret (whsec_...) | Yes |
| `PAYMONGO_PAYMENT_METHODS` | Comma-separated: gcash,paymaya,grab_pay,card,qrph | Yes |
| `PLATFORM_FEE_BPS` | Platform fee in basis points (0 = 0%) | Yes |
| `ORDER_EXPIRY_MINUTES` | Order expiry (default 30) | Yes |
| `AUTO_RELEASE_HOURS` | Auto-release escrow (default 72) | Yes |
| `DISPUTE_WINDOW_HOURS` | Dispute window (default 72) | Yes |
| `ENCRYPTION_KEY` | 32-char key for payout encryption | Yes |

### Database Setup

#### Local Development (PostgreSQL)
```bash
# .env — the Prisma schema uses PostgreSQL enums and JSON columns
docker compose up -d          # or use an installed PostgreSQL 16 instance
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/ebentau?schema=public"
```

#### Production (PostgreSQL)
```bash
# .env
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public"
```

Run migrations:
```bash
npm run db:deploy     # prisma migrate deploy
npm run db:seed       # prisma/seed.ts
```

---

## 💳 PayMongo Integration

### Test Mode Setup
1. Create PayMongo account at https://dashboard.paymongo.com
2. Get test keys: `sk_test_...` and `pk_test_...`
3. Add to `.env`
4. Configure webhook URL: `https://your-domain.com/api/webhooks/paymongo`
5. Subscribe to events: `checkout_session.payment.paid`, `payment.paid`, `payment.failed`, `refund.succeeded`

### Local Webhook Testing
```bash
# Using ngrok
ngrok http 3000
# Copy https://xxx.ngrok.io/api/webhooks/paymongo to PayMongo webhook settings
```

### Test Cards/Wallets
- GCash: Use test credentials from PayMongo docs
- Cards: 4242 4242 4242 4242 (success), 4000 0000 0000 0002 (decline)
- See: https://developers.paymongo.com/docs/test-mode

---

## 🧪 Testing

### Unit Tests (Vitest)
```bash
npm run test        # Run once
npm run test:watch  # Watch mode
npm run typecheck   # TypeScript, no emit
```

Test files: `src/__tests__/*.test.ts`

### E2E Tests (Playwright) — not wired up yet
`@playwright/test` is installed and `playwright.config.ts` exists, but there are no specs and no
`test:e2e` script. Run manually once you add specs:
```bash
npx playwright install
npx playwright test
```

### Test Coverage
- PayMongo webhook signature verification
- Order state machine transitions
- Trust score calculation
- Academic integrity detection
- Meetup code hashing/verification

---

## 📚 Documentation

| File | Description |
|------|-------------|
| `architecture.md` | System architecture with Mermaid diagrams |
| `erd.md` | Entity Relationship Diagram |
| `api.md` | API endpoint documentation |
| `payments.md` | PayMongo flow, webhooks, test cards |
| `user-manual.md` | Student, Employee, Admin guides |
| `test-plan.md` | Test cases mapped to 5 objectives |
| `evaluation.md` | ISO/IEC 25010 questionnaire template |
| `privacy-and-compliance.md` | RA 10173 mapping |

---

## 🎯 Thesis Defense Demo Script

See `demo-script.md` for step-by-step demo covering:
1. Register → Admin approve → Verified
2. Create listing (product + service)
3. Browse marketplace, add to cart
4. Checkout with PayMongo test payment
5. Meetup with 6-digit code
6. Leave review → Trust score updates
7. Report listing → Admin action
8. Needs Board: post → proposal → award → create order
9. Tutoring: book session → meetup → review
10. AI Assistant: ask questions, search listings

---

## 🔒 Security Checklist

Current state (verified against the code, not aspirational):

- [x] Password hashing (bcrypt, cost 12)
- [x] HTTP-only, Secure, SameSite cookies (Auth.js defaults)
- [x] Zod validation on API inputs
- [x] File upload validation (size + real magic bytes, not the claimed MIME type)
- [x] Private storage for ID photos (`private/uploads/id-photos`, served via authorized route)
- [x] Audit log for admin / money actions (`AuditLog`)
- [x] PayMongo webhook signature verification (HMAC-SHA256, timing-safe compare)
- [x] Webhook idempotency (`WebhookEvent`)
- [x] Admin-only access to sensitive pages and APIs
- [x] Baseline security headers (`nosniff`, `X-Frame-Options`, referrer policy, permissions policy)
- [ ] Rate limits on auth, orders, messages, uploads — **not implemented**
- [ ] Content-Security-Policy — **not implemented** (only baseline headers)
- [ ] Signed URLs with expiry for private objects — **not implemented** (ID photos use a session check)
- [ ] Email verification delivery — tokens are generated and logged, no provider is wired

---

## 📦 Deployment

### Vercel (Recommended)
1. Connect GitHub repo to Vercel
2. Add environment variables
3. Set build command: `npm run build`
4. Set output directory: `.next`
5. Deploy

### Database
- Use Neon, Supabase, or Railway for managed PostgreSQL
- Run `npx prisma migrate deploy` on first deploy

### PayMongo Production
1. Switch to live keys
2. Update webhook URL to production domain
3. Complete PayMongo business verification
4. Review BSP requirements for escrow

---

## 🐛 Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Prisma client not generated | `npx prisma generate` |
| Database connection failed | Check `DATABASE_URL`, ensure DB running |
| PayMongo webhook fails | Check signature verification, raw body parsing |
| NextAuth session lost | Check `AUTH_SECRET`, `NEXTAUTH_URL` |
| File upload fails | Check `STORAGE_DRIVER`, S3 credentials |
| AI Assistant errors | Check `ANTHROPIC_API_KEY`, rate limits |

### Logs
```bash
# Development
npm run dev

# Production build
npm run build && npm run start
```

---

## 📄 License

MIT License — Built for TAU BSIT 3A Thesis Project

---

## 🙏 Acknowledgments

- **TAU Administration** for platform approval
- **PayMongo** for payment infrastructure
- **Anthropic** for Claude API
- **Open Source**: Next.js, Prisma, Tailwind, shadcn/ui, and many more

---

## 📞 Support

For thesis-related questions: Contact the developers
For technical issues: Check GitHub Issues or documentation
For PayMongo issues: https://developers.paymongo.com/docs