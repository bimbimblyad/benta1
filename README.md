# e-benTAU — Smart Campus Digital Marketplace

Campus-only marketplace and services platform for verified Tarlac Agricultural University (TAU)
students and employees. Built as a BSIT 3A thesis project.

Replaces informal Facebook/Messenger selling with one accountable place: verified members,
escrow-backed PayMongo payments, verified safe meetup spots, a needs board, peer tutoring,
and an AI campus assistant.

---

## Tech stack

| Layer | What is used |
|---|---|
| Framework | Next.js 14.2 (App Router) + React 18 + TypeScript 5.7 |
| Styling | Tailwind CSS 3.4 (+ forms, typography), lucide-react icons, clsx + tailwind-merge |
| Database | PostgreSQL 16 + Prisma 5.22 (41 models, 19 enums) |
| Auth | Auth.js / NextAuth v5 (Credentials provider, JWT sessions, Prisma adapter) |
| Validation | Zod |
| Payments | PayMongo checkout sessions + signed webhooks (escrow flow) |
| AI | Anthropic Claude API (server-side only) |
| Images | sharp (resize/compress), local disk or S3-compatible storage |
| Testing | Vitest 1.6 |
| Deploy | Vercel or any Node host + managed Postgres |

---

## Requirements

- **Node.js 20 LTS** (works on newer, but 20 is the tested target)
- **PostgreSQL 16** running locally, or Docker
- Optional for full functionality: PayMongo test keys, an Anthropic API key

---

## Quick start

```bash
# 1. Install dependencies (runs `prisma generate` automatically)
npm install

# 2. Configure environment
cp .env.example .env        # Windows: Copy-Item .env.example .env

# 3. Start PostgreSQL (or use an existing server)
docker compose up -d

# 4. Create the schema and load demo data
npm run db:deploy           # apply migrations
npm run db:seed             # seed demo users, listings, needs, tutors

# 5. Run it
npm run dev                 # http://localhost:3000
```

### Deploying to Vercel

Vercel runs each request in a short-lived serverless function, so two local-only
features had to be made serverless-safe:

1. **Storage** — uploads cannot be written to `public/` on Vercel (read-only
   filesystem). Enable **Vercel Blob** in the Vercel dashboard and set
   `BLOB_READ_WRITE_TOKEN` in your project's environment variables. The app
   detects Vercel automatically and stores all uploads in Blob. Keep
   `STORAGE_DRIVER=local` only for local development.
2. **Realtime** — in-memory SSE streams do not survive serverless invocations.
   On Vercel the app automatically switches to polling (`/api/user/me`,
   `/api/conversations`, `/api/notifications`), so messages, avatars and
   notifications still update without a manual refresh. Set
   `NEXT_PUBLIC_REALTIME_MODE=poll` explicitly if auto-detection is unavailable.

Also set these in Vercel:

- `DATABASE_URL` — use a **pooled** connection string (PgBouncer / your provider's
  pooler) with `?pgbouncer=true` appended. Postgres free-tier plans typically
  allow only ~100 direct connections, which serverless functions can exhaust.
- `AUTH_SECRET`, `NEXTAUTH_URL` / `APP_URL` (your deployed URL)
- `ENCRYPTION_KEY` (exactly 32 characters)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` for emails
- `CRON_SECRET` — protects `/api/cron/trust`. `vercel.json` schedules a daily
  refresh of every stored trust score; Vercel sends this secret automatically.
  Admins can also run a full refresh from **Admin → User Management → Sync
  trust scores**. Scores are additionally recalculated whenever a review,
  order, verification or reply changes the underlying signals.

Deploy command: `npm run build` (Vercel runs this automatically). Run
`npm run db:deploy` once against the production database to create the schema,
then `npm run db:seed` only for demo data.

> Existing files uploaded on a local disk before deployment will not be present
> on Vercel. Re-upload them after switching to Blob.

For abuse protection at this scale, enable **Vercel WAF rate limiting** (or an
Upstash Redis rate limiter) on `/api/auth/*`, `/api/conversations/*/messages`
and `/api/upload` before opening access to the whole campus. In-memory rate
limits do not work across serverless invocations.

### Demo data (local development only)

The seed script resets the database and recreates demo accounts, so it refuses
to run unless `ALLOW_DEMO_SEED=true` is set. Never run it against a production
or real-user database.

Real deployments start empty: users register, verify their email, and an admin
approves the account from the verification queue.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next config) |
| `npm test` | Vitest unit tests |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply committed migrations (production) |
| `npm run db:seed` | Load `prisma/seed.ts` |
| `npm run db:studio` | Prisma Studio UI on port 5555 |
| `npm run trust:sync` | Recompute and store every user's trust score |

---

## Environment variables

Copy `.env.example` to `.env`. Everything has a working default for local development except
the integrations listed as optional.

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | `postgresql://postgres:postgres@127.0.0.1:5432/ebentau?schema=public` |
| `AUTH_SECRET` | Yes | 32+ random characters |
| `NEXTAUTH_URL` / `APP_URL` | Yes | `http://localhost:3000` |
| `ALLOWED_EMAIL_DOMAINS` | No | Comma-separated; empty allows any domain |
| `STORAGE_DRIVER` | Yes | `local` (dev) or `s3` |
| `S3_*` | If `s3` | Endpoint, bucket, access key, secret |
| `EMAIL_FROM`, `RESEND_API_KEY` | No | No email provider is wired yet; verification tokens are logged to the server console in development |
| `ANTHROPIC_API_KEY` | No | Required for the AI assistant |
| `PAYMONGO_*` | No | Placeholder keys let the app boot; checkout needs real test keys |
| `PLATFORM_FEE_BPS`, `ORDER_EXPIRY_MINUTES`, `AUTO_RELEASE_HOURS`, `DISPUTE_WINDOW_HOURS` | Yes | Platform rules (seeded defaults live in `Setting`) |
| `ENCRYPTION_KEY` | Yes | 32 chars, used to encrypt payout account details |

---

## Project layout

```
src/
├── app/                 # App Router: pages + API route handlers
│   ├── api/             # 42 route handlers (listings, orders, payments, admin, ...)
│   ├── admin/           # Admin: verification, users, orders, payments, reports, audit
│   ├── marketplace/     # Listings and product pages
│   ├── needs/           # Needs board
│   ├── tutoring/        # Tutor directory, applications, scheduling, materials
│   ├── policies/        # Policy pages rendered from src/content/kb/policies.md
│   └── ...              # cart, checkout, orders, messages, events, dashboard, ...
├── components/          # UI components (layout, marketplace, reviews, admin)
├── content/kb/          # Policy + FAQ text also used by the AI assistant
├── lib/                 # prisma client, auth helpers, trust score, file signatures
└── middleware.ts        # Route protection (verified / admin gates)
prisma/
├── schema.prisma        # 41 models, 19 enums
├── migrations/          # SQL migrations
└── seed.ts              # Demo data
docs/                    # Architecture, ERD, API, payments, test plan, monitoring
private/                 # Runtime uploads that must never be public (ID photos)
public/uploads/          # Public listing media
```

---

## Security notes

- Route protection lives in `src/middleware.ts`; every API handler also re-checks the session
  and role server-side.
- School ID photos are stored outside `public/` in `private/uploads/id-photos` and streamed only
  through `GET /api/id-photo/[userId]`, which allows the owner and admins/moderators.
- Uploads are validated by **magic bytes**, not the browser-supplied MIME type.
- PayMongo webhooks verify the `Paymongo-Signature` HMAC before processing.
- Rate limiting is **not** implemented yet — see `docs/README.md` for the gap list.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `prisma: command not found` / client missing | `npm run db:generate` |
| `P1001: Can't reach database server` | Start PostgreSQL; check `DATABASE_URL` port |
| Login works in dev but 500s in production | Ensure `AUTH_SECRET` is set; the app sets `trustHost: true` for self-hosting |
| Checkout fails immediately | `PAYMONGO_SECRET_KEY` is still a placeholder |
| AI assistant errors | `ANTHROPIC_API_KEY` is empty |
| Tables empty in pgAdmin | Only some tables are seeded; `User`, `Listing`, `Category` have data |

---

## Documentation

| File | Contents |
|---|---|
| `docs/architecture.md` | System architecture and module map |
| `docs/erd.md` | Entity relationship diagram |
| `docs/api.md` | API endpoint reference |
| `docs/payments.md` | PayMongo flow, webhooks, test cards |
| `docs/user-manual.md` | Student, employee, and admin guides |
| `docs/test-plan.md` | Test cases mapped to thesis objectives |
| `docs/evaluation.md` | ISO/IEC 25010 evaluation template |
| `docs/privacy-and-compliance.md` | RA 10173 mapping |
| `docs/demo-script.md` | Step-by-step defense demo |
| `docs/monitor.sql` | Database monitoring queries (`psql -f`) |
| `reference/` | Original build prompt and HTML prototype |

---

## License

MIT — Tarlac Agricultural University, BSIT 3A thesis project.
"# benta" 
