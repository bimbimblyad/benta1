import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const optionalCuid = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().cuid().optional()
);

const listingSchema = z.object({
  type: z.enum(['PRODUCT', 'SERVICE']),
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().min(10, 'Description must be at least 10 characters').max(5000),
  categoryId: z.string().cuid('Invalid category'),
  condition: z.enum(['NEW', 'USED_GOOD', 'USED_FAIR', 'UPCYCLED', 'DIGITAL']).default('USED_GOOD'),
  priceCentavos: z.number().int().positive('Price must be positive'),
  stock: z.number().int().min(1).default(1),
  slots: z.number().int().min(0).default(0),
  turnaroundDays: z.number().int().min(1).default(1),
  meetupSpotIds: z.array(z.string()).optional(),
  businessId: optionalCuid,
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    // Allow unauthenticated for public browsing (OtherListings component)
    const userId = session?.user ? (session.user as any).id : null;

    const { searchParams } = new URL(request.url);
    const myListings = searchParams.get('my') === 'true';
    const sellerId = searchParams.get('sellerId');
    const excludeId = searchParams.get('excludeId');
    const status = searchParams.get('status');
    const type = searchParams.get('type');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const isAdmin = (session?.user as any)?.role === 'ADMIN';
    const where: any = {};

    if (myListings) {
      if (!userId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      where.sellerId = userId;
    } else if (sellerId) {
      where.sellerId = sellerId;
      // A seller can see their own drafts/pending items; everyone else only sees live ones.
      const isSelf = userId === sellerId;
      if (!isSelf && !isAdmin) where.status = 'ACTIVE';
    } else {
      where.status = isAdmin && status ? status : 'ACTIVE';
    }

    if (excludeId) {
      where.id = { not: excludeId };
    }

    if (type) {
      where.type = type;
    }

    const [listings, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        include: {
          seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
          category: { select: { id: true, name: true, slug: true } },
          media: { select: { id: true, url: true, kind: true, order: true }, orderBy: { order: 'asc' } },
          _count: { select: { favorites: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.listing.count({ where }),
    ]);

    return NextResponse.json({
      listings,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Listings GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to create listings' }, { status: 403 });
    }

    const seller = await prisma.user.findUnique({
      where: { id: (session.user as any).id },
      select: { featuresRestrictedUntil: true },
    });
    if (seller?.featuresRestrictedUntil && seller.featuresRestrictedUntil > new Date()) {
      return NextResponse.json(
        { error: 'Your account is restricted from posting listings until ' + seller.featuresRestrictedUntil.toLocaleDateString('en-PH') },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = listingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { type, title, description, categoryId, condition, priceCentavos, stock, slots, turnaroundDays, meetupSpotIds, businessId } = parsed.data;

    // Verify category exists
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    // If businessId provided, verify ownership
    if (businessId) {
      const business = await prisma.business.findUnique({ where: { id: businessId } });
      if (!business || business.ownerId !== (session.user as any).id) {
        return NextResponse.json({ error: 'Business not found or not owned by you' }, { status: 403 });
      }
    }

    // Verify meetup spots exist
    if (meetupSpotIds && meetupSpotIds.length > 0) {
      const spots = await prisma.safeSpot.findMany({ where: { id: { in: meetupSpotIds }, active: true } });
      if (spots.length !== meetupSpotIds.length) {
        return NextResponse.json({ error: 'One or more meetup spots invalid' }, { status: 400 });
      }
    }

    const sellerId = (session.user as any).id;
    const isAdmin = (session.user as any).role === 'ADMIN';

    const listing = await prisma.listing.create({
      data: {
        sellerId,
        type,
        title,
        description,
        categoryId,
        condition,
        priceCentavos,
        stock: type === 'PRODUCT' ? stock : 1,
        slots: type === 'SERVICE' ? slots : 0,
        turnaroundDays: type === 'SERVICE' ? turnaroundDays : 1,
        meetupSpotIds: meetupSpotIds || [],
        businessId,
        // New listings are hidden from the marketplace until an admin approves them.
        status: isAdmin ? 'ACTIVE' : 'PENDING_REVIEW',
        ...(isAdmin ? { reviewedById: sellerId, reviewedAt: new Date() } : {}),
      },
      include: {
        seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        category: { select: { id: true, name: true } },
        media: true,
      },
    });

    // Tell every admin there is a listing waiting for review.
    if (!isAdmin) {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN', status: 'VERIFIED' },
        select: { id: true },
      });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            type: 'LISTING_PENDING_REVIEW',
            payloadJson: {
              listingId: listing.id,
              listingTitle: listing.title,
              sellerName: listing.seller.fullName,
            },
          })),
        });
      }
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: sellerId,
        action: 'LISTING_CREATED',
        entityType: 'Listing',
        entityId: listing.id,
        metaJson: { type, title, categoryId, priceCentavos, status: listing.status },
      },
    });

    return NextResponse.json({ listing, trustScore: listing.seller.trustScore }, { status: 201 });
  } catch (error) {
    console.error('Listings POST error:', error);
    return NextResponse.json({ error: 'Failed to create listing' }, { status: 500 });
  }
}