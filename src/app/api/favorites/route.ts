import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const favoriteSchema = z.object({
  listingId: z.string().cuid('Invalid listing ID'),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const { searchParams } = new URL(request.url);
    const listingId = searchParams.get('listingId');

    if (!session?.user) {
      if (listingId) return NextResponse.json({ favorited: false });
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (listingId) {
      const fav = await prisma.favorite.findUnique({
        where: { userId_listingId: { userId: (session.user as any).id, listingId } },
        select: { id: true },
      });
      return NextResponse.json({ favorited: !!fav });
    }

    const favorites = await prisma.favorite.findMany({
      where: { userId: (session.user as any).id },
      include: {
        listing: {
          include: {
            seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
            category: { select: { name: true } },
            media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ favorites });
  } catch (error) {
    console.error('Favorites GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch favorites' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to save favorites' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = favoriteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { listingId } = parsed.data;

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
    });

    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    if (listing.sellerId === (session.user as any).id) {
      return NextResponse.json({ error: 'Cannot favorite your own listing' }, { status: 400 });
    }

    // Toggle favorite
    const existing = await prisma.favorite.findUnique({
      where: { userId_listingId: { userId: (session.user as any).id, listingId } },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ favorited: false });
    } else {
      await prisma.favorite.create({
        data: { userId: (session.user as any).id, listingId },
      });
      return NextResponse.json({ favorited: true });
    }
  } catch (error) {
    console.error('Favorites POST error:', error);
    return NextResponse.json({ error: 'Failed to toggle favorite' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const listingId = searchParams.get('listingId');

    if (!listingId) {
      return NextResponse.json({ error: 'Listing ID required' }, { status: 400 });
    }

    await prisma.favorite.delete({
      where: {
        userId_listingId: {
          userId: (session.user as any).id,
          listingId,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Favorites DELETE error:', error);
    return NextResponse.json({ error: 'Failed to remove favorite' }, { status: 500 });
  }
}