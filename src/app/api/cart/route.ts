import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const addToCartSchema = z.object({
  listingId: z.string().cuid('Invalid listing ID'),
  qty: z.number().int().positive().default(1),
});

const updateCartSchema = z.object({
  listingId: z.string().cuid('Invalid listing ID'),
  qty: z.number().int().min(0),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const cartItems = await prisma.cartItem.findMany({
      where: { userId: (session.user as any).id },
      include: {
        listing: {
          include: {
            seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
            category: { select: { name: true } },
            media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate totals
    const subtotalCentavos = cartItems.reduce(
      (sum, item) => sum + item.listing.priceCentavos * item.qty,
      0
    );

    return NextResponse.json({ cartItems, subtotalCentavos });
  } catch (error) {
    console.error('Cart GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch cart' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to add to cart' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = addToCartSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { listingId, qty } = parsed.data;

    // Verify listing exists and is active
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: { seller: true },
    });

    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    if (listing.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Listing is not available' }, { status: 400 });
    }

    if (listing.sellerId === (session.user as any).id) {
      return NextResponse.json({ error: 'Cannot buy your own listing' }, { status: 400 });
    }

    // Check stock for products
    if (listing.type === 'PRODUCT' && listing.stock < qty) {
      return NextResponse.json({ error: 'Not enough stock available' }, { status: 400 });
    }

    // Check slots for services
    if (listing.type === 'SERVICE' && listing.slots > 0 && listing.slots < qty) {
      return NextResponse.json({ error: 'Not enough slots available' }, { status: 400 });
    }

    // Upsert cart item
    const cartItem = await prisma.cartItem.upsert({
      where: {
        userId_listingId: {
          userId: (session.user as any).id,
          listingId,
        },
      },
      create: {
        userId: (session.user as any).id,
        listingId,
        qty,
      },
      update: {
        qty: { increment: qty },
      },
      include: {
        listing: {
          include: {
            seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
            category: { select: { name: true } },
            media: { select: { url: true }, orderBy: { order: 'asc' }, take: 1 },
          },
        },
      },
    });

    return NextResponse.json({ cartItem }, { status: 201 });
  } catch (error) {
    console.error('Cart POST error:', error);
    return NextResponse.json({ error: 'Failed to add to cart' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateCartSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { listingId, qty } = parsed.data;

    const cartItem = await prisma.cartItem.findUnique({
      where: {
        userId_listingId: {
          userId: (session.user as any).id,
          listingId,
        },
      },
      include: { listing: true },
    });

    if (!cartItem) {
      return NextResponse.json({ error: 'Cart item not found' }, { status: 404 });
    }

    // Validate stock/slots
    if (qty > 0) {
      if (cartItem.listing.type === 'PRODUCT' && cartItem.listing.stock < qty) {
        return NextResponse.json({ error: 'Not enough stock available' }, { status: 400 });
      }
      if (cartItem.listing.type === 'SERVICE' && cartItem.listing.slots > 0 && cartItem.listing.slots < qty) {
        return NextResponse.json({ error: 'Not enough slots available' }, { status: 400 });
      }
    }

    if (qty === 0) {
      await prisma.cartItem.delete({
        where: { id: cartItem.id },
      });
      return NextResponse.json({ success: true, removed: true });
    }

    const updated = await prisma.cartItem.update({
      where: { id: cartItem.id },
      data: { qty },
      include: {
        listing: {
          include: {
            seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
            category: { select: { name: true } },
            media: { select: { url: true }, orderBy: { order: 'asc' }, take: 1 },
          },
        },
      },
    });

    return NextResponse.json({ cartItem: updated });
  } catch (error) {
    console.error('Cart PUT error:', error);
    return NextResponse.json({ error: 'Failed to update cart' }, { status: 500 });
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

    await prisma.cartItem.delete({
      where: {
        userId_listingId: {
          userId: (session.user as any).id,
          listingId,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Cart DELETE error:', error);
    return NextResponse.json({ error: 'Failed to remove from cart' }, { status: 500 });
  }
}