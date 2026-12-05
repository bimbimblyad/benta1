import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { action, reason } = parsed.data;
    const adminId = (session.user as any).id;

    const listing = await prisma.listing.findUnique({
      where: { id },
      select: { id: true, title: true, sellerId: true, status: true },
    });

    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    if (listing.status !== 'PENDING_REVIEW') {
      return NextResponse.json(
        { error: 'This listing is not waiting for review.' },
        { status: 400 }
      );
    }

    const approved = action === 'approve';
    const rejectionReason = approved ? null : (reason?.trim() || 'Does not meet marketplace guidelines.');

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        status: approved ? 'ACTIVE' : 'REJECTED',
        reviewedById: adminId,
        reviewedAt: new Date(),
        rejectionReason,
      },
      select: { id: true, title: true, status: true, sellerId: true },
    });

    await prisma.notification.create({
      data: {
        userId: listing.sellerId,
        type: 'LISTING_REVIEW_RESULT',
        payloadJson: {
          listingId: listing.id,
          listingTitle: listing.title,
          approved,
          ...(approved ? {} : { reason: rejectionReason }),
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: approved ? 'LISTING_APPROVED' : 'LISTING_REJECTED',
        entityType: 'Listing',
        entityId: listing.id,
        metaJson: { listingTitle: listing.title, reason: rejectionReason },
      },
    });

    return NextResponse.json({
      message: approved ? 'Listing approved and published.' : 'Listing rejected. The seller can edit and resubmit it.',
      listing: updated,
    });
  } catch (error) {
    console.error('Admin listing review error:', error);
    return NextResponse.json({ error: 'Failed to review listing' }, { status: 500 });
  }
}
