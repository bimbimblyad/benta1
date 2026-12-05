import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType, detectVideoType } from '@/lib/fileSignatures';
import { storeUpload } from '@/lib/storage';

const createPromotionSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  type: z.enum(['PRODUCT', 'POSTER', 'VIDEO', 'ANNOUNCEMENT']),
  targetType: z.enum(['LISTING', 'BUSINESS', 'EVENT']).optional(),
  targetId: z.string().cuid('Invalid target ID').optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
});

function generateFileName(prefix: string, ext: string): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  return `${prefix}-${timestamp}-${random}${ext}`;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user ? (session.user as any).id : null;

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const myPromos = searchParams.get('my') === 'true';
    const status = searchParams.get('status') || (myPromos ? undefined : 'ACTIVE');

    const where: any = {};

    if (type && type !== 'All') {
      where.type = type;
    }

    if (status) {
      where.status = status;
    }

    if (myPromos && userId) {
      where.ownerId = userId;
    } else {
      where.startsAt = { lte: new Date() };
      where.endsAt = { gte: new Date() };
    }

    const [promotions, total] = await Promise.all([
      prisma.promotion.findMany({
        where,
        include: {
          owner: { select: { fullName: true, courseOrDept: true, trustScore: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.promotion.count({ where }),
    ]);

    return NextResponse.json({
      promotions,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Promotions GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch promotions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to create promotions' }, { status: 403 });
    }

    const isAdmin = (session.user as any).role === 'ADMIN';
    const formData = await request.formData();

    const field = (name: string) => {
      const value = formData.get(name);
      return typeof value === 'string' && value.length > 0 ? value : undefined;
    };

    const body = {
      title: field('title'),
      type: field('type'),
      targetType: field('targetType'),
      targetId: field('targetId'),
      startsAt: field('startsAt'),
      endsAt: field('endsAt'),
    };

    const parsed = createPromotionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { title, type, targetType, targetId, startsAt, endsAt } = parsed.data;
    const userId = (session.user as any).id;

    // Validate the target only when one was supplied (general promos are allowed).
    // Admins may publish on behalf of any business, listing, or event.
    if (targetType && targetId) {
      if (targetType === 'LISTING') {
        const listing = await prisma.listing.findUnique({ where: { id: targetId } });
        if (!listing || (!isAdmin && listing.sellerId !== userId)) {
          return NextResponse.json({ error: 'Listing not found or not owned by you' }, { status: 403 });
        }
      } else if (targetType === 'BUSINESS') {
        const business = await prisma.business.findUnique({ where: { id: targetId } });
        if (!business || (!isAdmin && business.ownerId !== userId)) {
          return NextResponse.json({ error: 'Business not found or not owned by you' }, { status: 403 });
        }
      } else if (targetType === 'EVENT') {
        const event = await prisma.event.findUnique({
          where: { id: targetId },
          include: { business: { select: { ownerId: true } } },
        });
        if (!event || (!isAdmin && event.organizerUserId !== userId && event.business?.ownerId !== userId)) {
          return NextResponse.json({ error: 'Event not found or not organized by you' }, { status: 403 });
        }
      }
    }

    // Upload media file. Student submissions must include a poster/video;
    // admin-created posts may use the branded placeholder.
    const mediaEntry = formData.get('media');
    const media = mediaEntry instanceof File && mediaEntry.size > 0 ? mediaEntry : null;

    if (!media && !isAdmin) {
      return NextResponse.json({ error: 'Media file is required' }, { status: 400 });
    }

    let mediaKey = '/images/promotion-default.svg';

    if (media) {
      if (media.size > 50 * 1024 * 1024) {
        return NextResponse.json({ error: 'Media must be 50MB or less' }, { status: 400 });
      }

      const mediaBuffer = Buffer.from(await media.arrayBuffer());
      const videoType = detectVideoType(mediaBuffer);
      const imageType = videoType ? null : detectImageType(mediaBuffer);

      if (!videoType && !imageType) {
        return NextResponse.json(
          { error: 'Media must be a valid JPEG, PNG, WebP, MP4, or WebM file' },
          { status: 400 }
        );
      }

      if (videoType) {
        // For video, just store as-is
        const ext = videoType === 'video/webm' ? '.webm' : videoType === 'video/quicktime' ? '.mov' : '.mp4';
        const mediaFileName = generateFileName('promo', ext);
        mediaKey = await storeUpload('promotions', mediaFileName, mediaBuffer, videoType);
      } else {
        // For image, resize
        const mediaFileName = generateFileName('promo', '.jpg');
        const resizedMedia = await sharp(mediaBuffer)
          .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();

        mediaKey = await storeUpload('promotions', mediaFileName, resizedMedia, 'image/jpeg');
      }
    }

    // Admin-created posts publish immediately. Student submissions still go
    // through the review queue on the admin events page.
    const status = isAdmin ? 'ACTIVE' : 'PENDING_REVIEW';

    const promotion = await prisma.promotion.create({
      data: {
        ownerId: userId,
        type,
        title,
        mediaKey,
        targetType,
        targetId,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        status,
      },
      include: {
        owner: { select: { fullName: true, courseOrDept: true, trustScore: true } },
      },
    });

    if (!isAdmin) {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true },
      });
      if (admins.length) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            type: 'PROMOTION_PENDING',
            payloadJson: { promotionId: promotion.id, title, ownerName: promotion.owner.fullName },
          })),
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: isAdmin ? 'PROMOTION_CREATED' : 'PROMOTION_SUBMITTED',
        entityType: 'Promotion',
        entityId: promotion.id,
        metaJson: { title, type, targetType, targetId, status },
      },
    });

    return NextResponse.json({ promotion }, { status: 201 });
  } catch (error) {
    console.error('Promotions POST error:', error);
    return NextResponse.json({ error: 'Failed to create promotion' }, { status: 500 });
  }
}