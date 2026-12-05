import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

function generateMeetupCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * Returns a fresh 6-digit handover code for the buyer.
 * The plain code is not stored, so if the buyer lost it we generate a new one
 * and replace the stored hash (the previous code stops working).
 */
export async function POST(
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
      select: {
        id: true,
        buyerId: true,
        sellerId: true,
        status: true,
        meetupCodeHash: true,
        orderNumber: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // The handover code is the buyer's proof-of-handover secret. Only the buyer
    // (or an admin assisting them) may view/regenerate it; the seller must
    // receive it from the buyer in person and enter it to confirm delivery.
    const isBuyer = order.buyerId === userId;
    if (!isBuyer && userRole !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only the buyer can view or generate the handover code. Ask the buyer to show it to you at the meetup.' },
        { status: 403 }
      );
    }

    const allowedStatuses = ['PAID_HELD', 'READY_FOR_MEETUP', 'IN_PROGRESS'];
    if (!allowedStatuses.includes(order.status)) {
      return NextResponse.json(
        { error: 'Handover code is only available for orders awaiting meetup handover' },
        { status: 400 }
      );
    }

    const meetupCode = generateMeetupCode();
    const meetupCodeHash = crypto.createHash('sha256').update(meetupCode).digest('hex');

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { meetupCodeHash },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'MEETUP_CODE_REGENERATED',
          entityType: 'Order',
          entityId: order.id,
          metaJson: { orderNumber: order.orderNumber },
        },
      });
    });

    return NextResponse.json({ meetupCode });
  } catch (error) {
    console.error('Meetup code POST error:', error);
    return NextResponse.json({ error: 'Failed to generate handover code' }, { status: 500 });
  }
}
