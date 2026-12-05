import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

const PAYMONGO_WEBHOOK_SECRET = process.env.PAYMONGO_WEBHOOK_SECRET!;

interface PayMongoEvent {
  id: string;
  type: string;
  data: {
    id: string;
    type: string;
    attributes: any;
  };
}

async function verifySignature(
  rawBody: string,
  signatureHeader: string | null
): Promise<boolean> {
  if (!signatureHeader) return false;

  // PayMongo uses: t=<timestamp>,v1=<signature>
  const parts = signatureHeader.split(',');
  let timestamp = '';
  let signature = '';

  for (const part of parts) {
    if (part.startsWith('t=')) timestamp = part.slice(2);
    if (part.startsWith('v1=')) signature = part.slice(3);
  }

  if (!timestamp || !signature) return false;

  // Check timestamp (prevent replay attacks - 5 min tolerance)
  const eventTime = parseInt(timestamp, 10) * 1000;
  const now = Date.now();
  if (Math.abs(now - eventTime) > 5 * 60 * 1000) {
    console.warn('PayMongo webhook timestamp too old');
    return false;
  }

  // Compute expected signature
  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedSignature = crypto
    .createHmac('sha256', PAYMONGO_WEBHOOK_SECRET)
    .update(signedPayload)
    .digest('hex');

  // Constant-time comparison
  return crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSignature, 'hex')
  );
}

async function processEvent(event: PayMongoEvent) {
  const { id: eventId, type, data } = event;

  // Idempotency check
  const existing = await prisma.webhookEvent.findUnique({
    where: { eventId },
  });
  if (existing) {
    console.log(`Webhook event ${eventId} already processed`);
    return { processed: false, reason: 'duplicate' };
  }

  await prisma.webhookEvent.create({
    data: {
      eventId,
      type,
      payloadJson: data as any,
    },
  });

  switch (type) {
    case 'checkout_session.payment.paid':
    case 'payment.paid': {
      const payment = data.attributes;
      const metadata = payment.metadata || {};
      const orderId = metadata.order_id;
      const paymentIntentId = payment.id;
      const paymentMethod = payment.payment_method_type || 'unknown';

      if (!orderId) {
        console.warn('No order_id in payment metadata');
        return { processed: true };
      }

      // Retrieve order
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true, buyer: true, seller: true, meetupSpot: true },
      });

      if (!order) {
        console.error(`Order ${orderId} not found`);
        return { processed: true };
      }

      // Verify amount matches
      const expectedAmount = order.totalCentavos;
      const actualAmount = payment.amount;
      if (expectedAmount !== actualAmount) {
        console.error(`Amount mismatch for order ${orderId}: expected ${expectedAmount}, got ${actualAmount}`);
        // Flag for admin review
        await prisma.payment.updateMany({
          where: { orderId },
          data: { rawJson: { ...payment, amountMismatch: true } as any },
        });
      }

      // Update order status
      await prisma.$transaction(async (tx) => {
        // Update order
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'PAID_HELD',
            paymongoCheckoutId: payment.checkout_session_id || null,
          },
        });

        // Update payment
        await tx.payment.updateMany({
          where: { orderId },
          data: {
            providerPaymentId: paymentIntentId,
            method: paymentMethod,
            status: 'PAID',
            amountCentavos: actualAmount,
            paidAt: new Date(),
            rawJson: payment as any,
          },
        });

        // Create notifications
        await tx.notification.createMany({
          data: [
            {
              userId: order.buyerId,
              type: 'ORDER_PAID',
              payloadJson: { orderId, orderNumber: order.orderNumber, amount: actualAmount },
            },
            {
              userId: order.sellerId,
              type: 'ORDER_RECEIVED',
              payloadJson: { orderId, orderNumber: order.orderNumber, amount: actualAmount },
            },
          ],
        });

        // Audit log
        await tx.auditLog.create({
          data: {
            actorId: 'system',
            action: 'ORDER_PAID',
            entityType: 'Order',
            entityId: orderId,
            metaJson: { paymentIntentId, paymentMethod, amount: actualAmount },
          },
        });
      });

      console.log(`Order ${orderId} marked as PAID_HELD`);
      break;
    }

    case 'payment.failed': {
      const payment = data.attributes;
      const metadata = payment.metadata || {};
      const orderId = metadata.order_id;

      if (orderId) {
        await prisma.$transaction(async (tx) => {
          await tx.order.update({
            where: { id: orderId },
            data: { status: 'CANCELLED' },
          });

          await tx.payment.updateMany({
            where: { orderId },
            data: { status: 'FAILED', rawJson: payment as any },
          });

          // Release reserved stock
          const items = await tx.orderItem.findMany({
            where: { orderId },
            include: { listing: true },
          });

          for (const item of items) {
            if (!item.listing) continue;
            const listingId = item.listingId ?? undefined;
            if (item.listing.type === 'PRODUCT') {
              await tx.listing.update({
                where: { id: listingId },
                data: { stock: { increment: item.qty } },
              });
            } else if (item.listing.type === 'SERVICE' && ((item.listing.slots ?? 0) > 0)) {
              await tx.listing.update({
                where: { id: listingId },
                data: { slots: { increment: item.qty } },
              });
            }
          }

          const order = await tx.order.findUnique({ where: { id: orderId }, select: { buyerId: true } });
          if (order?.buyerId) {
            await tx.notification.create({
              data: {
                userId: order.buyerId,
                type: 'PAYMENT_FAILED',
                payloadJson: { orderId, reason: payment.failure_message },
              },
            });
          }
        });
      }
      break;
    }

    case 'refund.succeeded': {
      const refund = data.attributes;
      const paymentId = refund.payment_id;

      // Find our payment record
      const payment = await prisma.payment.findFirst({
        where: { providerPaymentId: paymentId },
      });

      if (payment) {
        await prisma.refund.create({
          data: {
            paymentId: payment.id,
            amountCentavos: refund.amount,
            reason: refund.reason || 'Refund processed via PayMongo',
            providerRefundId: refund.id,
            status: 'PROCESSED',
          },
        });

        // Update order if fully refunded
        const totalRefunded = await prisma.refund.aggregate({
          where: { paymentId: payment.id },
          _sum: { amountCentavos: true },
        });

        if (totalRefunded._sum.amountCentavos === payment.amountCentavos) {
          await prisma.order.update({
            where: { id: payment.orderId },
            data: { status: 'REFUNDED' },
          });
        } else if (totalRefunded._sum.amountCentavos && totalRefunded._sum.amountCentavos > 0) {
          await prisma.order.update({
            where: { id: payment.orderId },
            data: { status: 'PARTIALLY_REFUNDED' },
          });
        }
      }
      break;
    }
  }

  return { processed: true };
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signatureHeader = request.headers.get('paymongo-signature');

    // Verify signature
    const isValid = await verifySignature(rawBody, signatureHeader);
    if (!isValid) {
      console.warn('Invalid PayMongo webhook signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const event: PayMongoEvent = JSON.parse(rawBody);
    await processEvent(event);

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('PayMongo webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}