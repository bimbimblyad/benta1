# e-benTAU Payments Documentation

## PayMongo Integration Overview

This document covers the complete PayMongo payment flow implementation for e-benTAU, including checkout sessions, webhooks, escrow handling, refunds, and testing.

## Payment Flow

```mermaid
sequenceDiagram
    participant Buyer
    participant Frontend
    participant Backend
    participant PayMongo
    participant Seller

    Buyer->>Frontend: Add to cart → Checkout
    Frontend->>Backend: POST /api/checkout
    Backend->>Backend: Create Order (PENDING_PAYMENT)
    Backend->>Backend: Reserve stock/slots
    Backend->>Frontend: Order created, needsPayment: true
    Frontend->>Backend: POST /api/paymongo/checkout
    Backend->>PayMongo: Create Checkout Session
    PayMongo-->>Backend: checkout_url
    Backend-->>Frontend: checkoutUrl
    Frontend->>Buyer: Redirect to checkout_url
    Buyer->>PayMongo: Pays (GCash/Maya/Card/QR Ph)
    PayMongo->>Buyer: Redirect to /orders/[id]/success
    PayMongo->>Backend: Webhook: payment.paid
    Backend->>Backend: Verify signature
    Backend->>Backend: Update Order → PAID_HELD
    Backend->>Backend: Notify Seller & Buyer
    Seller->>Frontend: Prepares item
    Buyer->>Seller: Meet at Safe Spot
    Buyer->>Seller: Shows 6-digit code
    Seller->>Frontend: Enters code
    Frontend->>Backend: PUT /api/orders/[id] {status: DELIVERED, code}
    Backend->>Backend: Verify code hash
    Backend->>Backend: Order → COMPLETED
    Backend->>Backend: Release funds to Seller wallet
    Backend->>Backend: Notify for review
```

## Order State Machine

```
PENDING_PAYMENT
    ├── PAID_HELD (payment successful)
    ├── CANCELLED (buyer/seller cancels)
    └── EXPIRED (30 min no payment)

PAID_HELD
    ├── READY_FOR_MEETUP (seller confirms ready)
    ├── IN_PROGRESS (meetup started)
    ├── CANCELLED (refund)
    └── DISPUTED

READY_FOR_MEETUP
    ├── IN_PROGRESS (meetup started)
    ├── CANCELLED
    └── DISPUTED

IN_PROGRESS
    ├── DELIVERED (buyer confirms / code entered)
    ├── CANCELLED
    └── DISPUTED

DELIVERED
    ├── COMPLETED (auto after 72h or buyer confirms)
    └── DISPUTED

DISPUTED
    ├── RESOLVED_REFUND (admin refunds)
    ├── RESOLVED_RELEASE (admin releases to seller)
    └── DISMISSED

COMPLETED → (terminal)
CANCELLED → (terminal)
EXPIRED → (terminal)
REFUNDED → (terminal)
```

## PayMongo Checkout Session

### Create Checkout Session
```typescript
// POST /api/paymongo/checkout
{
  "orderId": "clx..."
}
```

**Server-side creation:**
```typescript
const payload = {
  data: {
    attributes: {
      line_items: [{
        currency: 'PHP',
        amount: order.totalCentavos, // in centavos
        name: `Order ${order.orderNumber}`,
        quantity: 1
      }],
      payment_method_types: ['gcash', 'paymaya', 'grab_pay', 'card', 'qrph'],
      description: `e-benTAU Order ${order.orderNumber}`,
      cancel_url: `${APP_URL}/orders?cancelled=true`,
      success_url: `${APP_URL}/orders/${orderId}/success?success=true`,
      metadata: { order_id: order.id },
      send_email_receipt: true,
      show_description: true,
      show_line_items: true
    }
  }
};

const response = await fetch(`${PAYMONGO_BASE_URL}/checkout_sessions`, {
  method: 'POST',
  headers: {
    'Authorization': 'Basic ' + Buffer.from(PAYMONGO_SECRET_KEY + ':').toString('base64'),
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  },
  body: JSON.stringify(payload)
});
```

### Success Redirect
PayMongo redirects to: `/orders/[id]/success?success=true`
Page polls `/api/orders/[id]` until status becomes `PAID_HELD`.

### Cancel Redirect
PayMongo redirects to: `/orders?cancelled=true`
Page shows cancellation message, order remains `PENDING_PAYMENT`.

## Webhook Handling

### Endpoint
`POST /api/webhooks/paymongo`

### Signature Verification
```typescript
// PayMongo signature: t=timestamp,v1=signature
const parts = signatureHeader.split(',');
const timestamp = parts.find(p => p.startsWith('t='))?.slice(2);
const signature = parts.find(p => p.startsWith('v1='))?.slice(3);

// Verify timestamp (5 min tolerance)
const eventTime = parseInt(timestamp) * 1000;
if (Math.abs(Date.now() - eventTime) > 5 * 60 * 1000) return false;

// Compute HMAC-SHA256
const signedPayload = `${timestamp}.${rawBody}`;
const expected = crypto
  .createHmac('sha256', PAYMONGO_WEBHOOK_SECRET)
  .update(signedPayload)
  .digest('hex');

// Constant-time compare
return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
```

### Idempotency
```typescript
// Check if already processed
const existing = await prisma.webhookEvent.findUnique({ where: { eventId } });
if (existing) return { processed: false, reason: 'duplicate' };

await prisma.webhookEvent.create({
  data: { eventId, type, payloadJson: data }
});
```

### Handled Event Types

| Event | Action |
|-------|--------|
| `checkout_session.payment.paid` | Order → PAID_HELD, notify seller/buyer |
| `payment.paid` | Same as above (fallback) |
| `payment.failed` | Order → CANCELLED, release stock, notify buyer |
| `refund.succeeded` | Create Refund record, update Order status |

### Amount Verification
```typescript
// Defense in depth: verify amount matches
const expectedAmount = order.totalCentavos;
const actualAmount = payment.amount;
if (expectedAmount !== actualAmount) {
  // Flag for admin review
  await prisma.payment.updateMany({
    where: { orderId },
    data: { rawJson: { ...payment, amountMismatch: true } }
  });
}
```

### Retrieval Verification
```typescript
// Defense in depth: retrieve from PayMongo before marking paid
const retrieved = await fetch(`${PAYMONGO_BASE_URL}/checkout_sessions/${checkoutSessionId}`, {
  headers: { 'Authorization': 'Basic ' + Buffer.from(SECRET + ':').toString('base64') }
});
const session = await retrieved.json();
if (session.data.attributes.status !== 'paid') {
  throw new Error('Session not actually paid');
}
```

## Escrow Ledger

### Wallet & Ledger Schema
```prisma
model Wallet {
  id              String        @id @default(cuid())
  userId          String        @unique
  balanceCentavos Int           @default(0)
  ledgerEntries   LedgerEntry[]
}

model LedgerEntry {
  id            String  @id @default(cuid())
  walletId      String?
  orderId       String?
  type          String  // SALE, PLATFORM_FEE, REFUND, PAYOUT, ADJUSTMENT
  amountCentavos Int
  balanceAfter  Int
  description   String?
}
```

### Fund Release on COMPLETED
```typescript
// In Order PUT when status → COMPLETED
const netAmount = order.totalCentavos - order.feeCentavos;

let wallet = await prisma.wallet.findUnique({ where: { userId: order.sellerId } });
if (!wallet) {
  wallet = await prisma.wallet.create({ data: { userId: order.sellerId, balanceCentavos: 0 } });
}

await prisma.$transaction([
  prisma.wallet.update({
    where: { id: wallet.id },
    data: { balanceCentavos: { increment: netAmount } }
  }),
  prisma.ledgerEntry.create({
    data: {
      walletId: wallet.id,
      orderId: order.id,
      type: 'SALE',
      amountCentavos: netAmount,
      balanceAfter: wallet.balanceCentavos + netAmount,
      description: `Sale from order ${order.orderNumber}`
    }
  }),
  // Platform fee entry
  prisma.ledgerEntry.create({
    data: {
      orderId: order.id,
      type: 'PLATFORM_FEE',
      amountCentavos: order.feeCentavos,
      balanceAfter: 0,
      description: `Platform fee from order ${order.orderNumber}`
    }
  })
]);
```

### Payout Request
```typescript
// Seller requests payout
const payout = await prisma.payout.create({
  data: {
    sellerId: userId,
    amountCentavos: requestedAmount,
    method: 'GCASH', // or MAYA, BANK
    accountRef: '09xxxxxxxxx',
    status: 'REQUESTED'
  }
});

// Admin processes
await prisma.payout.update({
  where: { id: payoutId },
  data: { status: 'PAID', processedById: adminId, processedAt: new Date() }
});

// Ledger entry
await prisma.ledgerEntry.create({
  data: {
    walletId: wallet.id,
    type: 'PAYOUT',
    amountCentavos: -payout.amountCentavos,
    balanceAfter: wallet.balanceCentavos - payout.amountCentavos,
    description: `Payout to ${payout.method}`
  }
});
```

## Refunds

### Automatic (Buyer cancels before seller starts)
```typescript
// Order CANCELLED from PENDING_PAYMENT
await prisma.payment.updateMany({
  where: { orderId },
  data: { status: 'REFUNDED' }
);
// PayMongo Refund API called automatically
```

### Dispute Resolution (Admin)
```typescript
// Admin resolves dispute → RESOLVED_REFUND
const refund = await paymongo.refunds.create({
  payment_id: payment.providerPaymentId,
  amount: refundAmountCentavos,
  reason: 'requested_by_customer'
});

// Record in DB
await prisma.refund.create({
  data: {
    paymentId: payment.id,
    amountCentavos: refundAmountCentavos,
    reason: 'Admin dispute resolution',
    providerRefundId: refund.id,
    status: 'PROCESSED'
  }
});

// Update order
await prisma.order.update({
  where: { id: orderId },
  data: { status: refundAmount === payment.amountCentavos ? 'REFUNDED' : 'PARTIALLY_REFUNDED' }
});
```

## Testing

### Test Mode Configuration
```env
PAYMONGO_MODE=test
PAYMONGO_SECRET_KEY=sk_test_...
NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY=pk_test_...
PAYMONGO_WEBHOOK_SECRET=whsec_...
```

### Local Webhook Testing (ngrok)
```bash
# Terminal 1
ngrok http 3000
# → https://abc123.ngrok.io

# Terminal 2
# In PayMongo Dashboard → Webhooks
# Add: https://abc123.ngrok.io/api/webhooks/paymongo
# Subscribe to: checkout_session.payment.paid, payment.paid, payment.failed, refund.succeeded
```

### Test Cards & Wallets
| Method | Test Credentials |
|--------|------------------|
| Card (Success) | 4242 4242 4242 4242, any future date, any CVC |
| Card (Decline) | 4000 0000 0000 0002 |
| GCash | Use PayMongo test credentials |
| Maya | Use PayMongo test credentials |
| GrabPay | Use PayMongo test credentials |

See: https://developers.paymongo.com/docs/test-mode

### Integration Test (Vitest)
```typescript
// src/__tests__/paymongo.test.ts
import { describe, it, expect } from 'vitest';
import crypto from 'crypto';

const createMockPaymentPaidEvent = (orderId: string, amount = 15000) => ({
  id: `evt_test_${crypto.randomBytes(12).toString('hex')}`,
  type: 'payment.paid',
  data: {
    id: `pi_test_${crypto.randomBytes(12).toString('hex')}`,
    type: 'payment',
    attributes: {
      amount,
      currency: 'PHP',
      payment_method_type: 'gcash',
      status: 'paid',
      metadata: { order_id: orderId }
    }
  }
});

it('generates valid payment.paid event structure', () => {
  const event = createMockPaymentPaidEvent('order-123', 25000);
  expect(event.type).toBe('payment.paid');
  expect(event.data.attributes.amount).toBe(25000);
  expect(event.data.attributes.metadata.order_id).toBe('order-123');
});
```

### Admin Payment Simulator (Test Mode Only)
```typescript
// POST /api/admin/orders/[id]/simulate-payment
// Only works when PAYMONGO_MODE=test

// Creates mock payment.paid webhook event
// Updates order to PAID_HELD
// Triggers all notifications and ledger entries
```

## Admin Payment Reconciliation

### GET `/api/admin/payments`
Filter by status, method, date range. Export CSV.

### Reconciliation Fields
| Field | Source | Purpose |
|-------|--------|---------|
| `payment.providerPaymentId` | PayMongo | Match to PayMongo dashboard |
| `payment.amountCentavos` | Our DB | Verify amount |
| `payment.paidAt` | Our DB | Timestamp |
| `payment.rawJson` | PayMongo | Full payload for audit |
| `order.orderNumber` | Our DB | Human-readable reference |

### Monthly Reconciliation Checklist
- [ ] Total paid matches PayMongo payout report
- [ ] Refunds match PayMongo refund report
- [ ] Platform fees calculated correctly
- [ ] Seller wallet balances sum to expected
- [ ] No orphaned payments (no order link)

## Going Live Checklist

### PayMongo Account
- [ ] Business verification completed
- [ ] Live keys generated (`sk_live_`, `pk_live_`)
- [ ] Webhook URL updated to production domain
- [ ] Webhook events subscribed (live)
- [ ] Test transactions with real GCash/Maya

### Environment
- [ ] `PAYMONGO_MODE=live`
- [ ] Live keys in `.env`
- [ ] Webhook secret from live dashboard
- [ ] `APP_URL` = production domain
- [ ] HTTPS enforced (Vercel handles)

### Legal/Compliance
- [ ] BSP registration for e-money/e-wallet (if required)
- [ ] PayMongo merchant agreement signed
- [ ] Terms of Service include payment terms
- [ ] Privacy policy covers payment data
- [ ] Refund policy published

### Monitoring
- [ ] PayMongo dashboard alerts configured
- [ ] Webhook failure alerts
- [ ] Daily reconciliation job scheduled
- [ ] Sentry/error tracking for payment errors

---

## Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Webhook 400 | Invalid signature | Check `PAYMONGO_WEBHOOK_SECRET`, raw body parsing |
| Webhook timeout | Slow processing | Return 2xx fast, process async |
| Amount mismatch | Client sent wrong amount | Always compute server-side |
| Payment not releasing | Order stuck in PAID_HELD | Check meetup code flow, auto-release cron |
| Duplicate webhook | Retry from PayMongo | Idempotency via `WebhookEvent` table |
| Refund failed | Insufficient PayMongo balance | Top up PayMongo account |

### Debug Commands
```bash
# Check webhook events
npx prisma studio
# Browse WebhookEvent table

# Check order states
npx prisma studio
# Browse Order, Payment, LedgerEntry

# Test webhook locally
curl -X POST http://localhost:3000/api/webhooks/paymongo \
  -H "Content-Type: application/json" \
  -H "paymongo-signature: t=1234567890,v1=..." \
  -d '{"type":"payment.paid","data":{...}}'
```

---

*For thesis project e-benTAU — TAU BSIT 3A*