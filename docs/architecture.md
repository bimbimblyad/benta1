# e-benTAU Architecture Documentation

## System Overview

e-benTAU is a campus-only digital marketplace built with Next.js 15 (App Router), PostgreSQL, and PayMongo payments. The architecture follows a modular, server-first approach with clear separation between UI components, business logic, and data access.

## High-Level Architecture

```mermaid
graph TB
    subgraph Client["Client (Browser)"]
        UI[React Components]
        SSE[SSE Connection]
    end

    subgraph Server["Next.js Server"]
        Pages[Server Components / Pages]
        API[API Routes / Route Handlers]
        Auth[NextAuth v5]
        SSE_Server[SSE Endpoint]
    end

    subgraph Services["External Services"]
        DB[(PostgreSQL + Prisma)]
        PayMongo[PayMongo API]
        Anthropic[Anthropic Claude API]
        Email[Resend/SMTP]
        Storage[Local/S3 Storage]
    end

    UI --> Pages
    UI --> API
    UI --> SSE
    SSE --> SSE_Server
    Pages --> API
    Pages --> Auth
    API --> DB
    API --> PayMongo
    API --> Anthropic
    API --> Email
    API --> Storage
    Auth --> DB
    PayMongo --> API
```

## Module Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Auth pages (login, register, etc.)
│   ├── (dashboard)/       # Protected dashboard pages
│   ├── admin/             # Admin-only pages
│   ├── api/               # API Route Handlers
│   │   ├── auth/          # NextAuth endpoints
│   │   ├── listings/      # Marketplace CRUD
│   │   ├── orders/        # Order management
│   │   ├── paymongo/      # Payment integration
│   │   ├── webhooks/      # PayMongo webhooks
│   │   ├── conversations/ # Messages
│   │   ├── needs/         # Needs Board
│   │   ├── tutoring/      # Tutoring system
│   │   ├── assistant/     # AI Assistant
│   │   └── ...
│   ├── marketplace/       # Marketplace pages
│   ├── needs/             # Needs Board pages
│   ├── tutoring/          # Tutoring pages
│   ├── events/            # Events pages
│   └── ...
├── components/            # React Components
│   ├── layout/            # Navbar, Footer
│   ├── marketplace/       # Marketplace-specific
│   ├── reviews/           # Review system
│   └── providers/         # Context providers
├── lib/                   # Core Libraries
│   ├── prisma.ts          # Prisma client singleton
│   ├── utils.ts           # Utility functions
│   └── trust/             # Trust score calculation
├── auth.ts                # NextAuth configuration
├── middleware.ts          # Route protection
└── types/                 # TypeScript types
```

## Data Flow Patterns

### 1. Server Component → Database (Read)
```typescript
// Page fetches data directly at build/request time
async function Page() {
  const listings = await prisma.listing.findMany({...});
  return <ListingsGrid listings={listings} />;
}
```

### 2. Client Component → API Route (Mutations)
```typescript
// Client calls API route for writes
const response = await fetch('/api/listings', {
  method: 'POST',
  body: JSON.stringify(data),
});
```

### 3. Server Actions (Alternative)
```typescript
// Form actions for mutations
export async function createListing(formData: FormData) {
  const session = await auth();
  // ... validation & DB write
}
```

### 4. Webhook Processing (Async)
```typescript
// PayMongo webhook - verify signature, process event
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get('paymongo-signature');
  // Verify, process, respond 2xx fast
}
```

## Key Architectural Decisions

### 1. Server-First Rendering
- Most pages are Server Components by default
- Data fetching happens at request time (no client-side fetching for initial load)
- Reduces client bundle size, improves SEO, simplifies auth

### 2. Prisma Singleton Pattern
```typescript
// lib/prisma.ts
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };
export const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```
Prevents multiple Prisma clients in development hot-reload.

### 3. NextAuth v5 with Credentials
- Email/password with bcrypt
- JWT sessions (30-day expiry)
- Role-based access (STUDENT, EMPLOYEE, ADMIN, MODERATOR)
- Status-based gating (PENDING, VERIFIED, REJECTED, SUSPENDED)

### 4. Middleware-Based Route Protection
```typescript
// middleware.ts
export default auth((req) => {
  // Check verified status for protected routes
  // Redirect unverified to /pending-approval
  // Admin-only routes check role
});
```

### 5. PayMongo Integration (Server-Only)
- Secret key never exposed to client
- Checkout Sessions created server-side
- Webhooks verified with HMAC-SHA256
- Idempotent processing via WebhookEvent table

### 6. Trust Score Calculation
- Recalculated on key events (review, order completion, dispute)
- Bayesian average for ratings
- Configurable weights via Settings table

### 7. Academic Integrity Enforcement
- Keyword-based detection on input
- Async AI classification (Claude) for context
- Auto-flag for moderator review
- UI-level agreement checkboxes

### 8. Real-time with SSE
- Single EventSource connection per user
- Server pushes: new messages, notifications, order updates
- Fallback to polling if SSE fails

## Database Schema Highlights

### Core Entities
- **User**: Authentication, profile, verification status, trust score
- **Listing**: Products/Services with media, categories, pricing
- **Order**: State machine (PENDING_PAYMENT → PAID_HELD → COMPLETED)
- **Payment**: PayMongo records, webhook tracking
- **Wallet/Ledger**: Escrow accounting for sellers
- **NeedThread/NeedComment**: Forum-style needs with proposals
- **TutorProfile**: Subjects, rates, availability, approval
- **Business**: Student business profiles, supporters
- **Report/Sanction/Appeal**: Moderation system
- **AuditLog**: Immutable action trail

### Key Relationships
```
User 1──∞ Listing (seller)
User 1──∞ Order (buyer/seller)
User 1──1 Wallet
User 1──1 TutorProfile
User ∞──∞ Business (owner/supporter)
Listing ∞──∞ Order (via OrderItem)
NeedThread 1──∞ NeedComment (proposals)
Order 1──1 Payment
Order 1──1 Review
```

## Security Architecture

### Authentication & Authorization
- bcrypt(password, 12) for password hashing
- JWT in httpOnly, Secure, SameSite=lax cookies
- Role + Status checks on every protected route
- Ownership verification on all mutations

### Data Protection
- ID photos: Private storage, signed URLs, admin-only
- Payout accounts: AES-256 encryption at rest
- PayMongo secrets: Server-only, never in client bundle
- Personal data: Minimal collection, RA 10173 compliant

### Payment Security
- PayMongo Checkout Sessions (PCI DSS handled by PayMongo)
- Webhook HMAC-SHA256 verification
- Amount verification on webhook
- Idempotent event processing
- No card data ever touches our servers

### Rate Limiting
- Auth endpoints: 5 req/min
- Order creation: 10 req/min
- Message sending: 30 req/min
- File uploads: 5 req/min
- AI Assistant: 20 req/min

## Scalability Considerations

### Current (Thesis Demo)
- Single Next.js instance
- Local/managed PostgreSQL
- In-memory SSE connections
- Local file storage

### Production Enhancements
- **SSE**: Move to Redis Pub/Sub or Pusher/Ably
- **Storage**: S3-compatible (Cloudflare R2, Supabase Storage)
- **Database**: Connection pooling (PgBouncer), read replicas
- **Caching**: Redis for sessions, frequent queries
- **Background Jobs**: BullMQ for emails, webhooks, trust score recalc
- **Monitoring**: Sentry, Datadog, or Vercel Analytics

## Deployment Architecture

```
┌─────────────────┐
│   Vercel Edge   │  ← Next.js App Router
└────────┬────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌─────────┐ ┌──────────────┐
│ Neon/   │ │   PayMongo   │
│ Supabase│ │   (Live)     │
│ Postgres│ └──────────────┘
└─────────┘
    │
    ▼
┌──────────────┐
│ Cloudflare R2│  ← File Storage
└──────────────┘
```

## Environment-Specific Config

| Setting | Development | Production |
|---------|-------------|------------|
| Database | SQLite (file) / Local PG | Neon/Supabase PG |
| Storage | Local filesystem | Cloudflare R2 / S3 |
| PayMongo | Test keys (sk_test_) | Live keys (sk_live_) |
| Webhooks | ngrok tunnel | Production domain |
| Email | Console log / Ethereal | Resend / SMTP |
| AI Assistant | Optional / Mock | Full Claude API |
| SSE | In-memory | Redis Pub/Sub |

---

*Generated for e-benTAU BSIT 3A Thesis Project — TAU*