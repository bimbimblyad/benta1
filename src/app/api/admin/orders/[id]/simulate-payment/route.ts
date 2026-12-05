import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Only allow in test mode
    if (process.env.PAYMONGO_MODE !== 'test') {
      return NextResponse.json(
        { error: 'Payment simulation only available in test mode' },
        { status: 403 }
      );
    }

    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        buyer: { select: { id: true, email: true, fullName: true } },
        seller: { select: { id: true, email: true, fullName: true } },
        meetupSpot: { select: { name: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { error: `Cannot simulate payment for order in ${order.status} status` },
        { status: 400 }
      );
    }

    // Simulate PayMongo webhook payment.paid event
    const paymentIntentId = `pi_test_${crypto.randomBytes(12).toString('hex')}`;
    const checkoutSessionId = `cs_test_${crypto.randomBytes(12).toString('hex')}`;

    await prisma.$transaction(async (tx) => {
      // Update order status
      await tx.order.update({
        where: { id },
        data: {
          status: 'PAID_HELD',
          paymongoCheckoutId: checkoutSessionId,
        },
      });

      // Update or create payment record
      const existingPayment = await tx.payment.findFirst({ where: { orderId: id } });
      if (existingPayment) {
        await tx.payment.update({
          where: { id: existingPayment.id },
          data: {
            provider: 'PAYMONGO',
            providerPaymentId: paymentIntentId,
            method: 'gcash',
            status: 'PAID',
            amountCentavos: order.totalCentavos,
            paidAt: new Date(),
            rawJson: {
              id: paymentIntentId,
              amount: order.totalCentavos,
              currency: 'PHP',
              payment_method_type: 'gcash',
              status: 'paid',
              metadata: { order_id: order.id },
              checkout_session_id: checkoutSessionId,
            } as any,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider: 'PAYMONGO',
            providerPaymentId: paymentIntentId,
            method: 'gcash',
            status: 'PAID',
            amountCentavos: order.totalCentavos,
            paidAt: new Date(),
            rawJson: {
              id: paymentIntentId,
              amount: order.totalCentavos,
              currency: 'PHP',
              payment_method_type: 'gcash',
              status: 'paid',
              metadata: { order_id: order.id },
              checkout_session_id: checkoutSessionId,
            } as any,
          },
        });
      }

      // Create webhook event record for idempotency
      await tx.webhookEvent.create({
        data: {
          eventId: `evt_test_${crypto.randomBytes(12).toString('hex')}`,
          type: 'payment.paid',
          payloadJson: {
            id: paymentIntentId,
            amount: order.totalCentavos,
            metadata: { order_id: order.id },
            checkout_session_id: checkoutSessionId,
          } as any,
        },
      });

      // Create notifications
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

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: (session.user as any).id,
          action: 'PAYMENT_SIMULATED',
          entityType: 'Order',
          entityId: order.id,
          metaJson: { paymentIntentId, checkoutSessionId, simulatedBy: (session.user as any).id },
        },
      });
    });

    return NextResponse.json({
      message: 'Test payment simulated successfully',
      orderId: order.id,
      paymentIntentId,
      checkoutSessionId,
    });
  } catch (error) {
    console.error('Simulate payment error:', error);
    return NextResponse.json({ error: 'Failed to simulate payment' }, { status: 500 });
  }
}