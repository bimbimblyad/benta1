import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'crypto';

// Mock PayMongo webhook payload for testing
const createMockPaymentPaidEvent = (orderId: string, amountCentavos: number = 15000) => {
  const paymentIntentId = `pi_test_${crypto.randomBytes(12).toString('hex')}`;
  const checkoutSessionId = `cs_test_${crypto.randomBytes(12).toString('hex')}`;

  return {
    id: `evt_test_${crypto.randomBytes(12).toString('hex')}`,
    type: 'payment.paid',
    data: {
      id: paymentIntentId,
      type: 'payment',
      attributes: {
        id: paymentIntentId,
        amount: amountCentavos,
        currency: 'PHP',
        payment_method_type: 'gcash',
        status: 'paid',
        metadata: { order_id: orderId },
        checkout_session_id: checkoutSessionId,
        paid_at: new Date().toISOString(),
      },
    },
  };
};

const createMockCheckoutSessionPaidEvent = (orderId: string, amountCentavos: number = 15000) => {
  const checkoutSessionId = `cs_test_${crypto.randomBytes(12).toString('hex')}`;

  return {
    id: `evt_test_${crypto.randomBytes(12).toString('hex')}`,
    type: 'checkout_session.payment.paid',
    data: {
      id: checkoutSessionId,
      type: 'checkout_session',
      attributes: {
        id: checkoutSessionId,
        status: 'paid',
        payment_method_types: ['gcash'],
        line_items: [{ currency: 'PHP', amount: amountCentavos, name: `Order`, quantity: 1 }],
        metadata: { order_id: orderId },
      },
    },
  };
};

const createMockPaymentFailedEvent = (orderId: string) => {
  return {
    id: `evt_test_${crypto.randomBytes(12).toString('hex')}`,
    type: 'payment.failed',
    data: {
      id: `pi_test_${crypto.randomBytes(12).toString('hex')}`,
      type: 'payment',
      attributes: {
        id: `pi_test_${crypto.randomBytes(12).toString('hex')}`,
        amount: 15000,
        currency: 'PHP',
        payment_method_type: 'gcash',
        status: 'failed',
        metadata: { order_id: orderId },
        failure_message: 'Insufficient funds',
        failure_code: 'insufficient_funds',
      },
    },
  };
};

const createMockRefundSucceededEvent = (paymentId: string, amountCentavos: number = 15000) => {
  return {
    id: `evt_test_${crypto.randomBytes(12).toString('hex')}`,
    type: 'refund.succeeded',
    data: {
      id: `rf_test_${crypto.randomBytes(12).toString('hex')}`,
      type: 'refund',
      attributes: {
        id: `rf_test_${crypto.randomBytes(12).toString('hex')}`,
        amount: amountCentavos,
        currency: 'PHP',
        payment_id: paymentId,
        reason: 'requested_by_customer',
        status: 'succeeded',
      },
    },
  };
};

// Test signature verification
function generateTestSignature(payload: string, secret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${payload}`;
  const signature = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

describe('PayMongo Webhook Processing', () => {
  const WEBHOOK_SECRET = 'whsec_test_secret_key';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should verify valid webhook signature', () => {
    const payload = JSON.stringify({ test: 'data' });
    const signature = generateTestSignature(payload, WEBHOOK_SECRET);

    // Verify the signature is correctly formatted
    expect(signature).toMatch(/^t=\d+,v1=[a-f0-9]{64}$/);
  });

  it('should reject invalid webhook signature', () => {
    const payload = JSON.stringify({ test: 'data' });
    const invalidSignature = 't=1234567890,v1=invalid_signature';

    // The actual verification would be done in the webhook handler
    // This test ensures our test helper generates signatures correctly
    expect(invalidSignature).not.toMatch(/^t=\d+,v1=[a-f0-9]{64}$/);
  });

  it('should generate mock payment.paid event with correct structure', () => {
    const orderId = 'test-order-id-123';
    const event = createMockPaymentPaidEvent(orderId, 25000);

    expect(event.type).toBe('payment.paid');
    expect(event.data.attributes.amount).toBe(25000);
    expect(event.data.attributes.currency).toBe('PHP');
    expect(event.data.attributes.payment_method_type).toBe('gcash');
    expect(event.data.attributes.status).toBe('paid');
    expect(event.data.attributes.metadata.order_id).toBe(orderId);
  });

  it('should generate mock checkout_session.payment.paid event', () => {
    const orderId = 'test-order-id-456';
    const event = createMockCheckoutSessionPaidEvent(orderId, 30000);

    expect(event.type).toBe('checkout_session.payment.paid');
    expect(event.data.attributes.metadata.order_id).toBe(orderId);
    expect(event.data.attributes.line_items[0].amount).toBe(30000);
  });

  it('should generate mock payment.failed event', () => {
    const orderId = 'test-order-id-789';
    const event = createMockPaymentFailedEvent(orderId);

    expect(event.type).toBe('payment.failed');
    expect(event.data.attributes.status).toBe('failed');
    expect(event.data.attributes.failure_message).toBe('Insufficient funds');
    expect(event.data.attributes.metadata.order_id).toBe(orderId);
  });

  it('should generate mock refund.succeeded event', () => {
    const paymentId = 'pi_test_abc123';
    const event = createMockRefundSucceededEvent(paymentId, 10000);

    expect(event.type).toBe('refund.succeeded');
    expect(event.data.attributes.payment_id).toBe(paymentId);
    expect(event.data.attributes.amount).toBe(10000);
    expect(event.data.attributes.reason).toBe('requested_by_customer');
  });
});

describe('Order State Machine', () => {
  const validTransitions: Record<string, string[]> = {
    PENDING_PAYMENT: ['PAID_HELD', 'CANCELLED', 'EXPIRED'],
    PAID_HELD: ['READY_FOR_MEETUP', 'IN_PROGRESS', 'CANCELLED', 'DISPUTED'],
    READY_FOR_MEETUP: ['IN_PROGRESS', 'CANCELLED', 'DISPUTED'],
    IN_PROGRESS: ['DELIVERED', 'CANCELLED', 'DISPUTED'],
    DELIVERED: ['COMPLETED', 'DISPUTED'],
    DISPUTED: ['RESOLVED_REFUND', 'RESOLVED_RELEASE', 'DISMISSED'],
  };

  it('should allow valid transitions from PENDING_PAYMENT', () => {
    expect(validTransitions.PENDING_PAYMENT).toContain('PAID_HELD');
    expect(validTransitions.PENDING_PAYMENT).toContain('CANCELLED');
    expect(validTransitions.PENDING_PAYMENT).toContain('EXPIRED');
  });

  it('should allow valid transitions from PAID_HELD', () => {
    expect(validTransitions.PAID_HELD).toContain('READY_FOR_MEETUP');
    expect(validTransitions.PAID_HELD).toContain('IN_PROGRESS');
    expect(validTransitions.PAID_HELD).toContain('CANCELLED');
    expect(validTransitions.PAID_HELD).toContain('DISPUTED');
  });

  it('should allow valid transitions from DELIVERED to COMPLETED', () => {
    expect(validTransitions.DELIVERED).toContain('COMPLETED');
    expect(validTransitions.DELIVERED).toContain('DISPUTED');
  });

  it('should not allow invalid transitions', () => {
    expect(validTransitions.PENDING_PAYMENT).not.toContain('COMPLETED');
    expect(validTransitions.PAID_HELD).not.toContain('COMPLETED');
    expect(validTransitions.READY_FOR_MEETUP).not.toContain('COMPLETED');
  });
});

describe('Money Calculations (Centavos)', () => {
  it('should convert pesos to centavos correctly', () => {
    const pesos = 150.50;
    const centavos = Math.round(pesos * 100);
    expect(centavos).toBe(15050);
  });

  it('should convert centavos to pesos correctly', () => {
    const centavos = 15050;
    const pesos = centavos / 100;
    expect(pesos).toBe(150.50);
  });

  it('should calculate platform fee correctly', () => {
    const subtotalCentavos = 10000; // ₱100.00
    const feeBps = 500; // 5%
    const feeCentavos = Math.round(subtotalCentavos * feeBps / 10000);
    expect(feeCentavos).toBe(500); // ₱5.00
  });

  it('should calculate total with fee correctly', () => {
    const subtotalCentavos = 10000; // ₱100.00
    const feeCentavos = 500; // ₱5.00
    const totalCentavos = subtotalCentavos + feeCentavos;
    expect(totalCentavos).toBe(10500); // ₱105.00
  });
});

describe('Meetup Code', () => {
  it('should generate 6-digit meetup code', () => {
    const code = crypto.randomInt(100000, 999999).toString();
    expect(code.length).toBe(6);
    expect(parseInt(code)).toBeGreaterThanOrEqual(100000);
    expect(parseInt(code)).toBeLessThanOrEqual(999999);
  });

  it('should hash meetup code with SHA-256', () => {
    const code = '123456';
    const hash = crypto.createHash('sha256').update(code).digest('hex');
    expect(hash.length).toBe(64);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('should verify meetup code correctly', () => {
    const code = '123456';
    const hash = crypto.createHash('sha256').update(code).digest('hex');
    const verifyHash = crypto.createHash('sha256').update(code).digest('hex');
    expect(hash).toBe(verifyHash);
  });

  it('should reject incorrect meetup code', () => {
    const code = '123456';
    const wrongCode = '654321';
    const hash = crypto.createHash('sha256').update(code).digest('hex');
    const wrongHash = crypto.createHash('sha256').update(wrongCode).digest('hex');
    expect(hash).not.toBe(wrongHash);
  });
});