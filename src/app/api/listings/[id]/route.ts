import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const optionalCuid = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().cuid().optional()
);

const optionalNullableCuid = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().cuid().nullable().optional()
);

const CONTENT_FIELDS = [
  'title',
  'description',
  'categoryId',
  'condition',
  'priceCentavos',
  'stock',
  'slots',
  'turnaroundDays',
  'meetupSpotIds',
  'businessId',
] as const;

/**
 * Compare an incoming value with the stored one. Arrays (meetup spots) are
 * compared independent of order because the form rebuilds them each time.
 */
function valuesMatch(current: unknown, next: unknown) {
  if (Array.isArray(current) || Array.isArray(next)) {
    const asKey = (value: unknown) =>
      Array.isArray(value) ? [...value].map(String).sort().join('|') : '';
    return asKey(current) === asKey(next);
  }
  return (current ?? null) === (next ?? null);
}

const updateListingSchema = z.object({
  title: z.string().min(3).max(100).optional(),
  description: z.string().min(10).max(5000).optional(),
  categoryId: optionalCuid,
  condition: z.enum(['NEW', 'USED_GOOD', 'USED_FAIR', 'UPCYCLED', 'DIGITAL']).optional(),
  priceCentavos: z.number().int().positive().optional(),
  stock: z.number().int().min(1).optional(),
  slots: z.number().int().min(0).optional(),
  turnaroundDays: z.number().int().min(1).optional(),
  meetupSpotIds: z.array(z.string()).optional(),
  status: z.enum(['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'SOLD_OUT', 'HIDDEN', 'REMOVED']).optional(),
  businessId: optionalNullableCuid,
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();

    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true, bio: true, socialHandle: true, createdAt: true } },
        category: { select: { id: true, name: true, slug: true } },
        media: { select: { id: true, url: true, kind: true, order: true }, orderBy: { order: 'asc' } },
        business: { select: { id: true, name: true, slug: true, logo: true, banner: true, trustScore: true } },
        _count: { select: { favorites: true, orderItems: true } },
      },
    });

    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    // Increment view count (async, don't await)
    prisma.listing.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});

    // Check if current user favorited
    let isFavorited = false;
    if (session?.user) {
      const fav = await prisma.favorite.findUnique({
        where: { userId_listingId: { userId: (session.user as any).id, listingId: id } },
      });
      isFavorited = !!fav;
    }

    return NextResponse.json({ listing, isFavorited });
  } catch (error) {
    console.error('Listing GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch listing' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = updateListingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const userId = (session.user as any).id;
    const isAdmin = (session.user as any).role === 'ADMIN';

    // Check ownership
    if (listing.sellerId !== userId && !isAdmin) {
      return NextResponse.json({ error: 'Not authorized to edit this listing' }, { status: 403 });
    }

    // Verify category if provided
    if (body.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: body.categoryId } });
      if (!category) {
        return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
      }
    }

    // Verify meetup spots if provided
    if (body.meetupSpotIds && body.meetupSpotIds.length > 0) {
      const spots = await prisma.safeSpot.findMany({ where: { id: { in: body.meetupSpotIds }, active: true } });
      if (spots.length !== body.meetupSpotIds.length) {
        return NextResponse.json({ error: 'One or more meetup spots invalid' }, { status: 400 });
      }
    }

    // Verify business ownership if provided
    if (body.businessId) {
      const business = await prisma.business.findUnique({ where: { id: body.businessId } });
      if (!business || business.ownerId !== (session.user as any).id) {
        return NextResponse.json({ error: 'Business not found or not owned by you' }, { status: 403 });
      }
    }

    const updateData: any = { ...parsed.data };
    const changedFields = CONTENT_FIELDS.filter(
      (field) =>
        field in parsed.data &&
        !valuesMatch((listing as any)[field], (parsed.data as any)[field])
    );
    const contentChanged = changedFields.length > 0;
    // A seller can explicitly send a rejected/hidden item back for review.
    const resubmitted =
      !isAdmin &&
      parsed.data.status === 'PENDING_REVIEW' &&
      listing.status !== 'PENDING_REVIEW';

    if (!isAdmin) {
      if (contentChanged || resubmitted) {
        // Any edit to the item details must be re-reviewed before it goes live again.
        updateData.status = 'PENDING_REVIEW';
        updateData.reviewedById = null;
        updateData.reviewedAt = null;
        updateData.rejectionReason = null;
      } else if (parsed.data.status && parsed.data.status !== listing.status) {
        // Sellers may pause/hide their own listing, but cannot publish it themselves.
        if (!['DRAFT', 'HIDDEN', 'SOLD_OUT', 'PENDING_REVIEW'].includes(parsed.data.status)) {
          return NextResponse.json(
            { error: 'Only an admin can publish or review a listing.' },
            { status: 403 }
          );
        }
      }
    } else if (parsed.data.status === 'ACTIVE') {
      updateData.reviewedById = userId;
      updateData.reviewedAt = new Date();
      updateData.rejectionReason = null;
    }

    const updated = await prisma.listing.update({
      where: { id },
      data: updateData,
      include: {
        seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        category: { select: { id: true, name: true } },
        media: true,
      },
    });

    // Re-submitted edits go back into the admin review queue.
    if (!isAdmin && (contentChanged || resubmitted)) {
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
              listingId: updated.id,
              listingTitle: updated.title,
              sellerName: updated.seller.fullName,
            },
          })),
        });
      }
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'LISTING_UPDATED',
        entityType: 'Listing',
        entityId: id,
        metaJson: { changes: changedFields, requestedStatus: parsed.data.status, status: updated.status },
      },
    });

    return NextResponse.json({ listing: updated });
  } catch (error) {
    console.error('Listing PUT error:', error);
    return NextResponse.json({ error: 'Failed to update listing' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    // Check ownership or admin
    if (listing.sellerId !== (session.user as any).id && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Soft delete - mark as REMOVED
    await prisma.listing.update({
      where: { id },
      data: { status: 'REMOVED' },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'LISTING_DELETED',
        entityType: 'Listing',
        entityId: id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Listing DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete listing' }, { status: 500 });
  }
}