import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import { z } from 'zod';
import crypto from 'crypto';

const createOrderFromProposalSchema = z.object({
  commentId: z.string().cuid('Invalid proposal ID'),
  meetupSpotId: z.string().cuid().optional(),
  meetupAt: z.string().datetime().optional(),
  paymentMethod: z.enum(['PAYMONGO', 'CASH_MEETUP']).default('PAYMONGO'),
});

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `EBT-${timestamp}-${random}`;
}

function generateMeetupCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to create order' }, { status: 403 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;

    const body = await request.json();
    const parsed = createOrderFromProposalSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { commentId, meetupSpotId, meetupAt, paymentMethod } = parsed.data;

    // Get the need and proposal
    const need = await prisma.needThread.findUnique({
      where: { id },
      include: {
        comments: {
          where: { id: commentId, isProposal: true },
          include: { author: { select: { id: true, fullName: true, email: true, trustScore: true } } },
        },
      },
    });

    if (!need) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    if (need.status !== 'AWARDED' || need.awardedProposalId !== commentId) {
      return NextResponse.json({ error: 'This proposal has not been awarded' }, { status: 400 });
    }

    const proposal = need.comments[0];
    if (!proposal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    if (proposal.authorId === userId) {
      return NextResponse.json({ error: 'Cannot create order from your own proposal' }, { status: 400 });
    }

    if (!proposal.priceCentavos || proposal.priceCentavos <= 0) {
      return NextResponse.json({ error: 'Proposal does not have a valid price' }, { status: 400 });
    }

    // Validate meetup spot if provided
    if (meetupSpotId) {
      const spot = await prisma.safeSpot.findUnique({ where: { id: meetupSpotId } });
      if (!spot || !spot.active) {
        return NextResponse.json({ error: 'Invalid meetup spot' }, { status: 400 });
      }
    }

    const buyerId = userId;
    const sellerId = proposal.authorId;
    const priceCentavos = proposal.priceCentavos;

    // Platform fee (0% for thesis demo)
    const platformFeeBps = parseInt(process.env.PLATFORM_FEE_BPS || '0');
    const feeCentavos = Math.round(priceCentavos * platformFeeBps / 10000);
    const totalCentavos = priceCentavos + feeCentavos;

    // Generate meetup code
    const meetupCode = generateMeetupCode();
    const meetupCodeHash = crypto.createHash('sha256').update(meetupCode).digest('hex');
    const orderExpiryMinutes = parseInt(process.env.ORDER_EXPIRY_MINUTES || '30');
    const expiresAt = new Date(Date.now() + orderExpiryMinutes * 60 * 1000);

    const orderNumber = generateOrderNumber();

    const order = await prisma.$transaction(async (tx) => {
      // Create order
      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId,
          sellerId,
          source: 'PROPOSAL',
          status: paymentMethod === 'PAYMONGO' ? 'PENDING_PAYMENT' : 'PAID_HELD',
          subtotalCentavos: priceCentavos,
          feeCentavos,
          totalCentavos,
          paymentMethod,
          meetupSpotId,
          meetupAt: meetupAt ? new Date(meetupAt) : null,
          meetupCodeHash,
          expiresAt,
          items: {
            create: {
              titleSnapshot: `Proposal: ${need.title}`,
              unitPriceCentavos: priceCentavos,
              qty: 1,
            },
          },
        },
        include: {
          items: true,
          buyer: { select: { id: true, email: true, fullName: true } },
          seller: { select: { id: true, email: true, fullName: true } },
          meetupSpot: true,
        },
      });

      // Create payment record
      await tx.payment.create({
        data: {
          orderId: order.id,
          provider: 'PAYMONGO',
          method: paymentMethod === 'PAYMONGO' ? 'pending' : 'cash',
          status: paymentMethod === 'PAYMONGO' ? 'CREATED' : 'PAID',
          amountCentavos: totalCentavos,
        },
      });

      // Notify seller
      await tx.notification.create({
        data: {
          userId: sellerId,
          type: 'ORDER_RECEIVED',
          payloadJson: { orderId: order.id, orderNumber: order.orderNumber, amount: totalCentavos, fromProposal: true, needId: need.id },
        },
      });

      // Notify buyer
      await tx.notification.create({
        data: {
          userId: buyerId,
          type: 'ORDER_CREATED',
          payloadJson: { orderId: order.id, orderNumber: order.orderNumber, amount: totalCentavos },
        },
      });

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: buyerId,
          action: 'ORDER_CREATED_FROM_PROPOSAL',
          entityType: 'Order',
          entityId: order.id,
          metaJson: { orderNumber, needId: need.id, proposalId: commentId, paymentMethod, totalCentavos },
        },
      });

      return { order, meetupCode };
    });

    // A new order changes the seller's completion-rate denominator.
    await syncTrustScoreSafe(sellerId, { broadcast: false });

    return NextResponse.json({
      order: {
        id: order.order.id,
        orderNumber: order.order.orderNumber,
        totalCentavos: order.order.totalCentavos,
        meetupCode: order.meetupCode, // Only returned once
        status: order.order.status,
        needsPayment: paymentMethod === 'PAYMONGO',
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Create order from proposal error:', error);
    return NextResponse.json({ error: 'Failed to create order from proposal' }, { status: 500 });
  }
}