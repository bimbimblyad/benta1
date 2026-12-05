import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

const PAYMONGO_SECRET_KEY = process.env.PAYMONGO_SECRET_KEY!;
const PAYMONGO_BASE_URL = process.env.PAYMONGO_MODE === 'live'
  ? 'https://api.paymongo.com/v1'
  : 'https://api.paymongo.com/v1';

interface PayMongoCheckoutSession {
  id: string;
  attributes: {
    checkout_url: string;
    status: string;
    payment_method_types: string[];
    line_items: Array<{
      currency: string;
      amount: number;
      name: string;
      quantity: number;
    }>;
  };
}

async function createPayMongoCheckoutSession(
  orderId: string,
  amountCentavos: number,
  orderNumber: string,
  buyerEmail: string,
  buyerName: string
): Promise<PayMongoCheckoutSession> {
  const lineItems = [{
    currency: 'PHP',
    amount: amountCentavos,
    name: `Order ${orderNumber}`,
    quantity: 1,
  }];

  const paymentMethods = (process.env.PAYMONGO_PAYMENT_METHODS || 'gcash,paymaya,grab_pay,card,qrph')
    .split(',')
    .map(m => m.trim())
    .filter(Boolean);

  const payload = {
    data: {
      attributes: {
        line_items: lineItems,
        payment_method_types: paymentMethods,
        description: `e-benTAU Order ${orderNumber}`,
        cancel_url: `${process.env.APP_URL}/orders?cancelled=true`,
        success_url: `${process.env.APP_URL}/orders/${orderId}/success?success=true`,
        metadata: {
          order_id: orderId,
        },
        send_email_receipt: true,
        show_description: true,
        show_line_items: true,
      },
    },
  };

  const response = await fetch(`${PAYMONGO_BASE_URL}/checkout_sessions`, {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + Buffer.from(PAYMONGO_SECRET_KEY + ':').toString('base64'),
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json();
    console.error('PayMongo error:', error);
    throw new Error('Failed to create PayMongo checkout session');
  }

  return response.json();
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { orderId } = await request.json();

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID required' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: { select: { id: true, email: true, fullName: true } },
        items: { include: { listing: { select: { title: true } } } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.buyerId !== (session.user as any).id) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    if (order.status !== 'PENDING_PAYMENT') {
      return NextResponse.json({ error: 'Order is not pending payment' }, { status: 400 });
    }

    // Test mode: simulate the payment locally so no real money is charged.
    const isTestMode =
      process.env.PAYMONGO_MODE === 'test' ||
      (process.env.PAYMONGO_SECRET_KEY || '').includes('placeholder');

    if (isTestMode) {
      const checkoutSessionId = `cs_test_${crypto.randomBytes(12).toString('hex')}`;
      const paymentIntentId = `pi_test_${crypto.randomBytes(12).toString('hex')}`;

      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: orderId },
          data: { status: 'PAID_HELD', paymongoCheckoutId: checkoutSessionId },
        });

        const existing = await tx.payment.findFirst({ where: { orderId } });
        const paymentData = {
          provider: 'PAYMONGO',
          providerPaymentId: paymentIntentId,
          method: 'gcash',
          status: 'PAID' as const,
          amountCentavos: order.totalCentavos,
          paidAt: new Date(),
          rawJson: {
            id: paymentIntentId,
            amount: order.totalCentavos,
            currency: 'PHP',
            status: 'paid',
            metadata: { order_id: order.id },
            checkout_session_id: checkoutSessionId,
          } as any,
        };
        if (existing) {
          await tx.payment.update({ where: { id: existing.id }, data: paymentData });
        } else {
          await tx.payment.create({ data: { orderId, ...paymentData } });
        }

        await tx.notification.createMany({
          data: [
            {
              userId: order.buyerId,
              type: 'ORDER_PAID',
              payloadJson: { orderId: order.id, orderNumber: order.orderNumber, amount: order.totalCentavos },
            },
            {
              userId: order.sellerId,
              type: 'ORDER_RECEIVED',
              payloadJson: { orderId: order.id, orderNumber: order.orderNumber, amount: order.totalCentavos },
            },
          ],
        });

        await tx.auditLog.create({
          data: {
            actorId: (session.user as any).id,
            action: 'PAYMENT_SIMULATED',
            entityType: 'Order',
            entityId: order.id,
            metaJson: { checkoutSessionId, paymentIntentId, simulatedFrom: 'checkout' },
          },
        });
      });

      return NextResponse.json({
        checkoutUrl: `/orders/${order.id}/success?success=true&demo=1`,
        checkoutSessionId,
        simulated: true,
      });
    }

    // Create PayMongo checkout session
    const checkoutSession = await createPayMongoCheckoutSession(
      order.id,
      order.totalCentavos,
      order.orderNumber,
      order.buyer.email,
      order.buyer.fullName
    );

    // Update order with checkout session ID
    await prisma.order.update({
      where: { id: orderId },
      data: { paymongoCheckoutId: checkoutSession.id },
    });

    // Update payment record (find by orderId first, then update by id)
    const payment = await prisma.payment.findFirst({ where: { orderId } });
    if (payment) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          provider: 'PAYMONGO',
          providerPaymentId: checkoutSession.id,
          method: 'checkout_session',
          rawJson: checkoutSession as any,
        },
      });
    }

    return NextResponse.json({
      checkoutUrl: checkoutSession.attributes.checkout_url,
      checkoutSessionId: checkoutSession.id,
    });
  } catch (error) {
    console.error('PayMongo checkout error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}