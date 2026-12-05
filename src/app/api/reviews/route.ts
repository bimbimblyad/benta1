import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType } from '@/lib/fileSignatures';
import { storeUpload } from '@/lib/storage';
import { calculateTrustScore } from '@/lib/trust/calculateTrustScore';
import { syncAllTrustScoresSafe } from '@/lib/trust/sync';

const reviewSchema = z.object({
  orderId: z.string().cuid(),
  rating: z.number().int().min(1).max(5),
  text: z.string().min(10).max(2000),
});

function generateFileName(): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  return `review-${timestamp}-${random}.jpg`;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to submit reviews' }, { status: 403 });
    }

    const formData = await request.formData();

    const body = {
      orderId: String(formData.get('orderId') || ''),
      rating: parseInt(String(formData.get('rating') || '0'), 10),
      text: String(formData.get('text') || ''),
    };

    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { orderId, rating, text } = parsed.data;
    const userId = (session.user as any).id;

    // Verify order exists and belongs to user
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: true,
        seller: true,
        review: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Check authorization - only buyer can review
    if (order.buyerId !== userId) {
      return NextResponse.json({ error: 'Only the buyer can review this order' }, { status: 403 });
    }

    // Check order is completed
    if (order.status !== 'COMPLETED' && order.status !== 'DELIVERED') {
      return NextResponse.json({ error: 'Can only review completed orders' }, { status: 400 });
    }

    // Check if review already exists
    if (order.review) {
      return NextResponse.json({ error: 'Review already submitted for this order' }, { status: 400 });
    }

    // Upload media files
    const mediaArray = formData
      .getAll('media')
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    const mediaUrls: string[] = [];

    for (const file of mediaArray.slice(0, 3)) {
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'Each photo must be 5MB or less' }, { status: 400 });
      }

      const fileBuffer = Buffer.from(await file.arrayBuffer());

      // Trust the bytes, not the claimed MIME type.
      if (!detectImageType(fileBuffer)) {
        return NextResponse.json(
          { error: 'Review photos must be valid JPEG, PNG, or WebP images' },
          { status: 400 }
        );
      }

      const fileName = generateFileName();

      // Resize image using sharp
      const resizedBuffer = await sharp(fileBuffer)
        .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();

      mediaUrls.push(await storeUpload('reviews', fileName, resizedBuffer, 'image/jpeg'));
    }

    // Capture seller trust score before recalculation for transparency
    const previousTrust = await calculateTrustScore(order.sellerId);

    // Create review
    const review = await prisma.review.create({
      data: {
        orderId,
        reviewerId: userId,
        revieweeId: order.sellerId,
        rating,
        text,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
      },
    });

    // A new review changes the platform-wide average, so every user who has a
    // rating needs a refresh (users without reviews are unaffected). A scoring
    // failure must not lose the review that was just saved.
    const reviewedUsers = await prisma.review.findMany({
      select: { revieweeId: true },
      distinct: ['revieweeId'],
    });
    await syncAllTrustScoresSafe({ userIds: reviewedUsers.map((r) => r.revieweeId) });
    const currentTrust = await calculateTrustScore(order.sellerId);

    // Create notification for seller
    await prisma.notification.create({
      data: {
        userId: order.sellerId,
        type: 'REVIEW_RECEIVED',
        payloadJson: {
          orderId,
          orderNumber: order.orderNumber,
          rating,
          reviewerName: order.buyer.fullName,
          newTrustScore: currentTrust.trustScore,
        },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'REVIEW_CREATED',
        entityType: 'Review',
        entityId: review.id,
        metaJson: {
          orderId,
          rating,
          sellerId: order.sellerId,
          previousTrustScore: previousTrust.trustScore,
          newTrustScore: currentTrust.trustScore,
        },
      },
    });

    return NextResponse.json({
      review,
      trust: {
        previous: previousTrust,
        current: currentTrust,
        delta: Math.round((currentTrust.trustScore - previousTrust.trustScore) * 10) / 10,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Review POST error:', error);
    return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
  }
}