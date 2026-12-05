import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import { z } from 'zod';
import crypto from 'crypto';

const confirmMeetupSchema = z.object({
  meetupCode: z.string().length(6, 'Meetup code must be 6 digits'),
});

const updateOrderSchema = z.object({
  status: z.enum(['READY_FOR_MEETUP', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'DISPUTED']),
  meetupCode: z.string().length(6).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        buyer: { select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true, courseOrDept: true, trustScore: true } },
        seller: { select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true, courseOrDept: true, trustScore: true } },
        items: {
          include: {
            listing: {
              select: { id: true, title: true, condition: true, type: true, priceCentavos: true, media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 } },
            },
          },
        },
        payments: { select: { id: true, provider: true, method: true, status: true, amountCentavos: true, providerPaymentId: true, paidAt: true } },
        dispute: { select: { id: true, status: true, reason: true, openedById: true } },
        meetupSpot: { select: { id: true, name: true, note: true, lat: true, lng: true, hours: true, photoUrl: true } },
        review: { select: { id: true, rating: true, text: true, mediaUrls: true, sellerReply: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Check authorization
    if (order.buyerId !== userId && order.sellerId !== userId && userRole !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Never expose the handover-code hash: a 6-digit code is trivially brute
    // forced from its hash, which would let either party confirm handover alone.
    const safeOrder: any = { ...order };
    delete safeOrder.meetupCodeHash;

    return NextResponse.json({ order: safeOrder });
  } catch (error) {
    console.error('Order GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    const body = await request.json();
    const parsed = updateOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { status, meetupCode } = parsed.data;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { buyer: true, seller: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Check authorization - seller/admin can update status; buyer or seller can confirm meetup with code
    const isSeller = order.sellerId === userId;
    const isBuyer = order.buyerId === userId;
    const isAdmin = userRole === 'ADMIN';
    const isMeetupConfirmation = status === 'DELIVERED';
    const isBuyerCompletion = status === 'COMPLETED' && isBuyer;
    // Releasing escrow is the buyer's (or an admin's) decision: a seller must
    // not be able to mark an order completed and pay themselves.
    const isSellerStatusUpdate = isSeller && status !== 'COMPLETED';

    if (!isAdmin && !isSellerStatusUpdate && !(isMeetupConfirmation && isBuyer) && !isBuyerCompletion) {
      return NextResponse.json(
        {
          error:
            status === 'COMPLETED' && isSeller
              ? 'Only the buyer can confirm receipt and release the funds'
              : 'Not authorized',
        },
        { status: 403 }
      );
    }

    if (meetupCode && status !== 'DELIVERED') {
      return NextResponse.json({ error: 'Meetup code can only be used to confirm handover' }, { status: 400 });
    }

    // Confirming handover requires the buyer's 6-digit code for everyone
    // except an admin resolving an issue. Without this a seller could mark an
    // order delivered without the buyer ever handing over the code.
    if (status === 'DELIVERED' && !isAdmin && !meetupCode) {
      return NextResponse.json(
        { error: "Enter the buyer's 6-digit handover code to confirm delivery" },
        { status: 400 }
      );
    }

    // Validate status transitions. Handover can be confirmed as soon as the
    // seller says the item is ready (READY_FOR_MEETUP) or the meetup has
    // started (IN_PROGRESS), because the handover code proves the exchange.
    const validTransitions: Record<string, string[]> = {
      PENDING_PAYMENT: ['PAID_HELD', 'CANCELLED', 'EXPIRED'],
      PAID_HELD: ['READY_FOR_MEETUP', 'IN_PROGRESS', 'CANCELLED', 'DISPUTED'],
      READY_FOR_MEETUP: ['IN_PROGRESS', 'DELIVERED', 'CANCELLED', 'DISPUTED'],
      IN_PROGRESS: ['DELIVERED', 'CANCELLED', 'DISPUTED'],
      DELIVERED: ['COMPLETED', 'DISPUTED'],
      DISPUTED: ['RESOLVED_REFUND', 'RESOLVED_RELEASE', 'DISMISSED'],
    };

    if (!validTransitions[order.status]?.includes(status)) {
      return NextResponse.json({ error: `Invalid status transition from ${order.status} to ${status}` }, { status: 400 });
    }

    // Handle meetup code verification
    if (status === 'DELIVERED' && !isAdmin) {
      if (!order.meetupCodeHash) {
        return NextResponse.json(
          { error: 'No handover code is set for this order. Ask the buyer to generate one.' },
          { status: 400 }
        );
      }
      if (!meetupCode) {
        return NextResponse.json(
          { error: "Enter the buyer's 6-digit handover code to confirm delivery" },
          { status: 400 }
        );
      }
      const codeHash = crypto.createHash('sha256').update(meetupCode).digest('hex');
      if (codeHash !== order.meetupCodeHash) {
        return NextResponse.json({ error: 'Invalid meetup code' }, { status: 400 });
      }
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id },
        data: {
          status,
          ...(status === 'DELIVERED' && { completedAt: new Date() }),
          ...(status === 'COMPLETED' && { completedAt: new Date() }),
        },
        include: {
          buyer: { select: { id: true, fullName: true, email: true } },
          seller: { select: { id: true, fullName: true, email: true } },
          meetupSpot: { select: { name: true } },
        },
      });

      // Handle status-specific actions
      if (status === 'DELIVERED') {
        // Meetup handover confirmed by buyer - prompt for star review/feedback
        await tx.notification.create({
          data: {
            userId: order.buyerId,
            type: 'REVIEW_AVAILABLE',
            payloadJson: { orderId: order.id, orderNumber: order.orderNumber, trigger: 'MEETUP_CONFIRMED' },
          },
        });
      }

      if (status === 'COMPLETED') {
        // Release funds to seller wallet
        const netAmount = order.totalCentavos - order.feeCentavos;

        // Create wallet entry for seller
        let wallet = await tx.wallet.findUnique({ where: { userId: order.sellerId } });
        if (!wallet) {
          wallet = await tx.wallet.create({ data: { userId: order.sellerId, balanceCentavos: 0 } });
        }

        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balanceCentavos: { increment: netAmount } },
        });

        await tx.ledgerEntry.create({
          data: {
            walletId: wallet.id,
            orderId: order.id,
            type: 'SALE',
            amountCentavos: netAmount,
            balanceAfter: wallet.balanceCentavos + netAmount,
            description: `Sale from order ${order.orderNumber}`,
          },
        });

        // Create platform fee entry if applicable
        if (order.feeCentavos > 0) {
          await tx.ledgerEntry.create({
            data: {
              orderId: order.id,
              type: 'PLATFORM_FEE',
              amountCentavos: order.feeCentavos,
              balanceAfter: 0,
              description: `Platform fee from order ${order.orderNumber}`,
            },
          });
        }

        // Notify buyer to leave review/feedback if not yet submitted
        const existingReview = await tx.review.findUnique({ where: { orderId: order.id } });
        if (!existingReview) {
          await tx.notification.create({
            data: {
              userId: order.buyerId,
              type: 'REVIEW_AVAILABLE',
              payloadJson: { orderId: order.id, orderNumber: order.orderNumber, trigger: 'ORDER_COMPLETED' },
            },
          });
        }
      }

      if (status === 'CANCELLED') {
        // Release reserved stock/slots
        const items = await tx.orderItem.findMany({
          where: { orderId: order.id },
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

        // Refund payment if paid
        if (order.status === 'PAID_HELD') {
          // TODO: Process refund via PayMongo
        }
      }

      // Create notifications
      if (status !== order.status) {
        // Get the first item title for context in the notification
        const orderObj = await prisma.order.findUnique({ where: { id }, select: { items: { take: 1, select: { titleSnapshot: true } } } });
        const itemTitle = orderObj?.items?.[0]?.titleSnapshot || order.orderNumber;
        const notifyUsers = [order.buyerId, order.sellerId].filter(Boolean);
        await tx.notification.createMany({
          data: notifyUsers.map(uid => ({
            userId: uid,
            type: 'ORDER_STATUS_CHANGED',
            payloadJson: { orderId: order.id, orderNumber: order.orderNumber, newStatus: status, previousStatus: order.status, itemTitle },
          })),
        });
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'ORDER_STATUS_UPDATED',
          entityType: 'Order',
          entityId: id,
          metaJson: { previousStatus: order.status, newStatus: status, updatedBy: userId },
        },
      });

      return updated;
    });

    // Order status changes the seller's completion signal, and a dispute
    // changes the opener's dispute signal.
    await Promise.all([
      syncTrustScoreSafe(order.sellerId),
      syncTrustScoreSafe(order.buyerId),
    ]);

    // Don't echo the handover-code hash back to the client.
    const safeUpdatedOrder: any = { ...updatedOrder };
    delete safeUpdatedOrder.meetupCodeHash;

    return NextResponse.json({ order: safeUpdatedOrder });
  } catch (error) {
    console.error('Order PUT error:', error);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}