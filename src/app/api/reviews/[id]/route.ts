import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const sellerReplySchema = z.object({
  sellerReply: z.string().min(1, 'Reply cannot be empty').max(1000, 'Reply too long'),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;

    const body = await request.json();
    const parsed = sellerReplySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { sellerReply } = parsed.data;

    const review = await prisma.review.findUnique({
      where: { id },
      include: { order: { select: { sellerId: true, buyerId: true } } },
    });

    if (!review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    // Only the seller (reviewee) can reply
    if (review.revieweeId !== userId) {
      return NextResponse.json({ error: 'Only the seller can reply to this review' }, { status: 403 });
    }

    // Check if seller already replied
    if (review.sellerReply) {
      return NextResponse.json({ error: 'Seller has already replied to this review' }, { status: 400 });
    }

    const updatedReview = await prisma.review.update({
      where: { id },
      data: { sellerReply },
    });

    // Create notification for buyer
    await prisma.notification.create({
      data: {
        userId: review.reviewerId,
        type: 'REVIEW_REPLY',
        payloadJson: { reviewId: review.id, orderId: review.orderId, sellerReply },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'REVIEW_REPLY_CREATED',
        entityType: 'Review',
        entityId: id,
        metaJson: { orderId: review.orderId },
      },
    });

    return NextResponse.json({ review: updatedReview });
  } catch (error) {
    console.error('Review PUT error:', error);
    return NextResponse.json({ error: 'Failed to update review' }, { status: 500 });
  }
}