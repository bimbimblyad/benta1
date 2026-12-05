import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType } from '@/lib/fileSignatures';
import { storeUpload } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const createEventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().min(10, 'Description must be at least 10 characters').max(5000),
  type: z.enum(['PRODUCT_LAUNCH', 'CAMPUS_PROMO']),
  startsAt: z.string().min(1, 'Start date/time is required'),
  endsAt: z.string().min(1, 'End date/time is required'),
  locationTag: z.string().min(1, 'Location is required').max(200),
  spotId: z.string().cuid().optional(),
  businessId: z.string().cuid().optional(),
}).refine((data) => new Date(data.startsAt) < new Date(data.endsAt), {
  message: 'End time must be after start time',
  path: ['endsAt'],
});

function isAdminUser(user: any): boolean {
  return user?.role === 'ADMIN';
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user ? (session.user as any).id : null;

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const status = searchParams.get('status') || 'APPROVED';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const myEvents = searchParams.get('my') === 'true';

    const where: any = {};

    if (type && type !== 'All') {
      where.type = type;
    }

    if (status) {
      where.status = status;
    }

    if (myEvents && userId) {
      // "My events" must include drafts/pending/rejected submissions. Only
      // apply the explicit status filter when the caller asked for one.
      if (!searchParams.get('status')) delete where.status;
      where.OR = [
        { organizerUserId: userId },
        { business: { ownerId: userId } },
      ];
    } else {
      // Keep published events visible while they are running, not only before
      // their start time.
      where.endsAt = { gte: new Date() };
    }

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        include: {
          organizer: { select: { fullName: true, courseOrDept: true, trustScore: true } },
          business: { select: { name: true, slug: true, logo: true } },
          spot: { select: { name: true } },
          _count: { select: { rsvps: true } },
        },
        orderBy: { startsAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.event.count({ where }),
    ]);

    return NextResponse.json({
      events,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Events GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch events' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as any;
    // Verified members can submit events. Admin posts go live immediately;
    // member submissions wait in the admin review queue until approved.
    if (!user || user.status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Only verified members can create events' }, { status: 403 });
    }

    // Parse with the Web FormData API — formidable cannot consume a Next.js
    // App Router Request stream directly, which broke event creation.
    const formData = await request.formData();

    const spotIdRaw = String(formData.get('spotId') || '').trim();
    const businessIdRaw = String(formData.get('businessId') || '').trim();

    const body = {
      title: String(formData.get('title') || ''),
      description: String(formData.get('description') || ''),
      type: String(formData.get('type') || ''),
      startsAt: String(formData.get('startsAt') || ''),
      endsAt: String(formData.get('endsAt') || ''),
      locationTag: String(formData.get('locationTag') || ''),
      spotId: spotIdRaw || undefined,
      businessId: businessIdRaw || undefined,
    };

    const parsed = createEventSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { title, description, type, startsAt, endsAt, locationTag, spotId, businessId } = parsed.data;
    const userId = user.id;

    // Validate spot if provided
    if (spotId) {
      const spot = await prisma.safeSpot.findUnique({ where: { id: spotId } });
      if (!spot || !spot.active) {
        return NextResponse.json({ error: 'Invalid safe spot' }, { status: 400 });
      }
    }

    // Validate business if provided. Members may only link their own business;
    // admins may associate any existing business.
    if (businessId) {
      const business = await prisma.business.findUnique({ where: { id: businessId } });
      if (!business) {
        return NextResponse.json({ error: 'Business not found' }, { status: 400 });
      }
      if (!isAdminUser(user) && business.ownerId !== userId) {
        return NextResponse.json({ error: 'You can only link your own business' }, { status: 403 });
      }
    }

    // Upload banner image (optional)
    let bannerKey: string | null = null;
    const bannerEntry = formData.get('banner');
    const banner = bannerEntry instanceof File && bannerEntry.size > 0 ? bannerEntry : null;

    if (banner) {
      if (banner.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'Banner must be 5MB or less' }, { status: 400 });
      }

      const buffer = Buffer.from(await banner.arrayBuffer());
      const detected = detectImageType(buffer);
      if (!detected) {
        return NextResponse.json({ error: 'Banner must be a valid JPEG, PNG, or WebP image' }, { status: 400 });
      }

      const bannerFileName = `event-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.jpg`;

      const resizedBanner = await sharp(buffer)
        .resize(1200, 400, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 85 })
        .toBuffer();

      bannerKey = await storeUpload('events', bannerFileName, resizedBanner, 'image/jpeg');
    }

    // Admin posts publish right away. Member submissions stay hidden from the
    // public calendar/slideshow until an admin approves them.
    const status = isAdminUser(user) ? 'APPROVED' : 'PENDING_REVIEW';
    const event = await prisma.event.create({
      data: {
        organizerUserId: businessId ? null : userId,
        businessId,
        title,
        description,
        type,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        locationTag,
        spotId,
        bannerUrl: bannerKey,
        status,
      },
      include: {
        organizer: { select: { fullName: true, courseOrDept: true, trustScore: true } },
        business: { select: { name: true, slug: true } },
        spot: { select: { name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'EVENT_CREATED',
        entityType: 'Event',
        entityId: event.id,
        metaJson: { title, type, startsAt, status },
      },
    });

    if (status === 'PENDING_REVIEW') {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true },
      });
      if (admins.length) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            type: 'EVENT_PENDING',
            payloadJson: {
              eventId: event.id,
              title,
              ownerName: user.fullName ?? user.name ?? 'A member',
            },
          })),
        });
      }
    }

    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    console.error('Events POST error:', error);
    return NextResponse.json({ error: 'Failed to create event' }, { status: 500 });
  }
}